import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import { describeUserAgent } from './user-agent';
import {
  USER_EVENT_RETENTION_MS,
  type RequestMeta,
  type UserEventType,
} from './user-account.constants';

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

  constructor(private prisma: PrismaService) {}

  /** Best-effort: an audit write must never break the action it describes. */
  async record(
    email: string,
    type: UserEventType,
    meta: RequestMeta = {},
    detail?: string,
  ): Promise<void> {
    try {
      await this.prisma.userSecurityEvent.create({
        data: {
          email,
          type,
          ipAddress: meta.ipAddress?.slice(0, 64) || null,
          userAgent: meta.userAgent?.slice(0, 300) || null,
          detail: detail?.slice(0, 200) || null,
        },
      });
    } catch (error) {
      this.logger.warn(
        `Could not record user security event "${type}" for an account: ${(error as Error).message}`,
      );
    }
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

    const seenDevices = new Set<string>();
    const described = events.map((event) => {
      const device = event.userAgent
        ? describeUserAgent(event.userAgent)
        : null;
      const deviceKey = device ? `${device.browser}|${device.os}` : null;
      const newDevice =
        event.type === 'login_success' &&
        deviceKey !== null &&
        !seenDevices.has(deviceKey);
      if (deviceKey) seenDevices.add(deviceKey);
      return {
        id: event.id,
        type: event.type,
        detail: event.detail,
        ipAddress: event.ipAddress,
        browser: device?.browser ?? null,
        os: device?.os ?? null,
        newDevice,
        createdAt: event.createdAt,
      };
    });

    return described.reverse().slice(0, Math.min(Math.max(limit, 1), 100));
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
