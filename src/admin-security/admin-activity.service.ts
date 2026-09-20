import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import { describeUserAgent } from '../user-account/user-agent';
import {
  ADMIN_EVENT_RETENTION_MS,
  type AdminEventType,
  type RequestMeta,
} from './admin-security.constants';

@Injectable()
export class AdminActivityService {
  private readonly logger = new Logger(AdminActivityService.name);

  constructor(private prisma: PrismaService) {}

  /** Best-effort: an audit write must never break the action it describes. */
  async record(
    adminId: string,
    type: AdminEventType,
    meta: RequestMeta = {},
    detail?: string,
  ): Promise<void> {
    try {
      await this.prisma.adminSecurityEvent.create({
        data: {
          adminId,
          type,
          ipAddress: meta.ipAddress?.slice(0, 64) || null,
          userAgent: meta.userAgent?.slice(0, 300) || null,
          detail: detail?.slice(0, 200) || null,
        },
      });
    } catch (error) {
      this.logger.warn(
        `Could not record admin security event "${type}": ${(error as Error).message}`,
      );
    }
  }

  async list(adminId: string, limit = 20) {
    const events = await this.prisma.adminSecurityEvent.findMany({
      where: { adminId },
      orderBy: { createdAt: 'desc' },
      take: Math.min(Math.max(limit, 1), 100),
    });
    // The raw User-Agent stays in the database; the screen gets a label.
    return events.map((event) => {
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
        createdAt: event.createdAt,
      };
    });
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
