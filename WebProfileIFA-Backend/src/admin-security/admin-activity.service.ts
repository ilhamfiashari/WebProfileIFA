import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import { ActivityLogService } from '../activity-log/activity-log.service';
import { describeSecurityEvent } from '../activity-log/activity-map';
import {
  fetchGeoLocation,
  isPublicIp,
  normalizeIp,
} from '../common/geo-lookup';
import { flagLoginAnomalies } from '../common/login-anomaly';
import { computeLoginRiskLevel } from '../common/login-risk';
import { describeUserAgent } from '../user-account/user-agent';
import { SecurityAlertService } from '../security-alerts/security-alert.service';
import { settleWithin } from '../security-alerts/settle-within';
import {
  ADMIN_EVENT_RETENTION_MS,
  type AdminEventType,
  type RequestMeta,
} from './admin-security.constants';

/** How far back a login is still worth surfacing as a "suspicious login" notification. */
const SUSPICIOUS_LOGIN_WINDOW_MS = 14 * 24 * 60 * 60 * 1000;

/** How long a new-login alert waits for the geo lookup before going out without a location. */
const LOCATION_WAIT_MS = 5000;

@Injectable()
export class AdminActivityService {
  private readonly logger = new Logger(AdminActivityService.name);

  constructor(
    private prisma: PrismaService,
    private activityLog: ActivityLogService,
    private alerts: SecurityAlertService,
  ) {}

  /** Best-effort: an audit write must never break the action it describes. */
  async record(
    adminId: string,
    type: AdminEventType,
    meta: RequestMeta = {},
    detail?: string,
  ): Promise<void> {
    try {
      const event = await this.prisma.adminSecurityEvent.create({
        data: {
          adminId,
          type,
          ipAddress: meta.ipAddress?.slice(0, 64) || null,
          userAgent: meta.userAgent?.slice(0, 300) || null,
          detail: detail?.slice(0, 200) || null,
        },
      });
      const owner = { kind: 'admin' as const, adminId };
      // Alerts are fire-and-forget: they never delay or fail the action
      // (both alert entry points swallow their own errors).
      if (type === 'login_success') {
        this.alertAfterLocation(owner, event.id, meta.ipAddress);
      } else {
        void this.alerts.onEvent(owner, event).catch(() => undefined);
      }
      // The same event also goes on the Activity Logs page.
      const admin = await this.prisma.adminUser.findUnique({
        where: { id: adminId },
        select: { username: true },
      });
      await this.activityLog.record({
        ...describeSecurityEvent(type),
        actor: admin?.username ?? 'admin',
        detail,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
    } catch (error) {
      this.logger.warn(
        `Could not record admin security event "${type}": ${(error as Error).message}`,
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
        return this.prisma.adminSecurityEvent.update({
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
    owner: { kind: 'admin'; adminId: string },
    eventId: string,
    rawIp?: string,
  ): void {
    const located = this.enrichWithLocation(eventId, rawIp);
    void (located ? settleWithin(located, LOCATION_WAIT_MS) : Promise.resolve())
      .then(() => this.alerts.onLoginLocated(owner, eventId))
      .catch(() => undefined);
  }

  /**
   * Most recent first. Scans the account's whole (retained) history — not
   * just the returned page — so an old, familiar device/location doesn't
   * look "new" just because its last login fell outside `limit`. Mirrors
   * UserActivityService.list() on the student side.
   */
  async list(adminId: string, limit = 20) {
    const events = await this.prisma.adminSecurityEvent.findMany({
      where: { adminId },
      orderBy: { createdAt: 'asc' },
    });

    const flagged = flagLoginAnomalies(events);
    // The raw User-Agent stays in the database; the screen gets a label.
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
   * location for this admin — surfaced as a "suspicious login"
   * notification. The account's very first login ever is excluded (that's
   * onboarding, not an anomaly).
   */
  async listRecentSuspicious(adminId: string) {
    const events = await this.prisma.adminSecurityEvent.findMany({
      where: { adminId },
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

  /** The most recent successful login *before* the current one, if any. */
  async previousLogin(adminId: string, currentSessionCreatedAt?: Date) {
    const event = await this.prisma.adminSecurityEvent.findFirst({
      where: {
        adminId,
        type: 'login_success',
        ...(currentSessionCreatedAt
          ? { createdAt: { lt: currentSessionCreatedAt } }
          : {}),
      },
      orderBy: { createdAt: 'desc' },
    });
    return event?.createdAt ?? null;
  }

  @Cron(CronExpression.EVERY_DAY_AT_3AM)
  async purgeOldEvents() {
    try {
      const result = await this.prisma.adminSecurityEvent.deleteMany({
        where: {
          createdAt: { lt: new Date(Date.now() - ADMIN_EVENT_RETENTION_MS) },
        },
      });
      if (result.count > 0) {
        this.logger.log(`Purged ${result.count} old admin security event(s).`);
      }
    } catch (error) {
      this.logger.error('Failed to purge admin events', error as Error);
    }
  }
}
