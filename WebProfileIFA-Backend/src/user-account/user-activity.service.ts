import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import {
  fetchGeoLocation,
  isPublicIp,
  normalizeIp,
} from '../common/geo-lookup';
import { flagLoginAnomalies } from '../common/login-anomaly';
import { computeLoginRiskLevel } from '../common/login-risk';
import { SecurityAlertService } from '../security-alerts/security-alert.service';
import { settleWithin } from '../security-alerts/settle-within';
import { describeUserAgent } from './user-agent';
import {
  USER_EVENT_RETENTION_MS,
  type RequestMeta,
  type UserEventType,
} from './user-account.constants';

/** How far back a login is still worth surfacing as a "suspicious login" notification. */
const SUSPICIOUS_LOGIN_WINDOW_MS = 14 * 24 * 60 * 60 * 1000;

/** How long a new-login alert waits for the geo lookup before going out without a location. */
const LOCATION_WAIT_MS = 5000;

/**
 * "Riwayat Keamanan" on the student dashboard — mirrors AdminActivityService,
 * but keyed by email (there is no public "user" row to attach to, same as
 * UserSession) and without a cross-post to the admin's own Activity Logs
 * page, which is an admin/content audit trail, not a place to mix in
 * visitors' personal security events.
 */
@Injectable()
export class UserActivityService {
  private readonly logger = new Logger(UserActivityService.name);

  constructor(
    private prisma: PrismaService,
    private alerts: SecurityAlertService,
  ) {}

  /** Best-effort: an audit write must never break the action it describes. */
  async record(
    email: string,
    type: UserEventType,
    meta: RequestMeta = {},
    detail?: string,
  ): Promise<void> {
    try {
      const event = await this.prisma.userSecurityEvent.create({
        data: {
          email,
          type,
          ipAddress: meta.ipAddress?.slice(0, 64) || null,
          userAgent: meta.userAgent?.slice(0, 300) || null,
          detail: detail?.slice(0, 200) || null,
        },
      });
      const owner = { kind: 'user' as const, email };
      // Alerts are fire-and-forget: they never delay or fail the action
      // (both alert entry points swallow their own errors).
      if (type === 'login_success') {
        this.alertAfterLocation(owner, event.id, meta.ipAddress);
      } else {
        void this.alerts.onEvent(owner, event).catch(() => undefined);
      }
    } catch (error) {
      this.logger.warn(
        `Could not record user security event "${type}" for an account: ${(error as Error).message}`,
      );
    }
  }

  /**
   * Fire-and-forget: resolves the login's rough location and patches it onto
   * the already-written row. Never awaited by `record()` — a slow or flaky
   * geo-IP lookup must never delay the login it's describing.
   */
  private enrichWithLocation(
    eventId: string,
    rawIp?: string,
  ): Promise<unknown> | null {
    const ip = normalizeIp(rawIp);
    if (!ip || !isPublicIp(ip)) return null;
    return fetchGeoLocation(ip, this.logger)
      .then((location) => {
        if (!location.city && !location.country) return;
        return this.prisma.userSecurityEvent.update({
          where: { id: eventId },
          data: {
            city: location.city,
            region: location.region,
            country: location.country,
            countryCode: location.countryCode,
          },
        });
      })
      .catch(() => {
        // Best-effort enrichment — the event row already exists without it.
      });
  }

  /**
   * Once the location has settled (found, not found, or a 5 s timeout) the
   * new-login rule can judge the login. Private addresses have no lookup, so
   * those go straight through. Never awaited by `record()`.
   */
  private alertAfterLocation(
    owner: { kind: 'user'; email: string },
    eventId: string,
    rawIp?: string,
  ): void {
    const located = this.enrichWithLocation(eventId, rawIp);
    void (located ? settleWithin(located, LOCATION_WAIT_MS) : Promise.resolve())
      .then(() => this.alerts.onLoginLocated(owner, eventId))
      .catch(() => undefined);
  }

  /**
   * Most recent first. Each `login_success` is flagged `newDevice` when its
   * browser+OS pair never appears earlier in this account's history — scanned
   * over the account's whole (retained) history, not just the returned page,
   * so an old, familiar device doesn't look "new" just because its last login
   * fell outside `limit`.
   */
  async list(email: string, limit = 20) {
    const events = await this.prisma.userSecurityEvent.findMany({
      where: { email },
      orderBy: { createdAt: 'asc' },
    });

    const flagged = flagLoginAnomalies(events);
    const described = flagged.map((event) => {
      const device = event.userAgent
        ? describeUserAgent(event.userAgent)
        : null;
      return {
        id: event.id,
        type: event.type,
        detail: event.detail,
        ipAddress: event.ipAddress,
        browser: device?.browser ?? null,
        os: device?.os ?? null,
        city: event.city,
        country: event.country,
        newDevice: event.newDevice,
        newLocation: event.newLocation,
        createdAt: event.createdAt,
      };
    });

    return described.reverse().slice(0, Math.min(Math.max(limit, 1), 100));
  }

  /**
   * Logins in the last 14 days that looked like a new device or new
   * location for this account — surfaced as a "suspicious login"
   * notification. The account's very first login ever is excluded (that's
   * onboarding, not an anomaly).
   */
  async listRecentSuspicious(email: string) {
    const events = await this.prisma.userSecurityEvent.findMany({
      where: { email },
      orderBy: { createdAt: 'asc' },
    });

    const cutoff = new Date(Date.now() - SUSPICIOUS_LOGIN_WINDOW_MS);
    return flagLoginAnomalies(events)
      .filter(
        (event) =>
          event.type === 'login_success' &&
          !event.isFirstLogin &&
          (event.newDevice || event.newLocation) &&
          event.createdAt >= cutoff,
      )
      .map((event) => {
        const device = event.userAgent
          ? describeUserAgent(event.userAgent)
          : null;
        return {
          id: event.id,
          browser: device?.browser ?? null,
          os: device?.os ?? null,
          city: event.city,
          country: event.country,
          ipAddress: event.ipAddress,
          newDevice: event.newDevice,
          newLocation: event.newLocation,
          riskLevel: computeLoginRiskLevel(event),
          createdAt: event.createdAt,
        };
      })
      .reverse();
  }

  @Cron(CronExpression.EVERY_DAY_AT_3AM)
  async purgeOldEvents() {
    try {
      const result = await this.prisma.userSecurityEvent.deleteMany({
        where: {
          createdAt: { lt: new Date(Date.now() - USER_EVENT_RETENTION_MS) },
        },
      });
      if (result.count > 0) {
        this.logger.log(`Purged ${result.count} old user security event(s).`);
      }
    } catch (error) {
      this.logger.error(
        'Failed to purge old user security events',
        error as Error,
      );
    }
  }
}
