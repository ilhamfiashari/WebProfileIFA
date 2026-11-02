import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import type { AdminSession } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { describeUserAgent } from '../user-account/user-agent';
import { MFA_PENDING_MS } from '../user-account/user-account.constants';
import { getAdminMfaMethod } from './admin-mfa-state';
import {
  ADMIN_SESSION_RETENTION_MS,
  ADMIN_SESSION_TOUCH_INTERVAL_MS,
  MAX_ACTIVE_ADMIN_SESSIONS,
  adminSessionLifetimeMs,
  type RequestMeta,
} from './admin-security.constants';

export type AdminSessionState = 'active' | 'mfa_pending' | 'invalid';

function clip(value: string | undefined | null, max: number): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed.slice(0, max) : null;
}

@Injectable()
export class AdminSessionsService {
  private readonly logger = new Logger(AdminSessionsService.name);

  constructor(private prisma: PrismaService) {}

  classify(session: AdminSession | null, adminId: string): AdminSessionState {
    if (!session || session.adminId !== adminId || session.revokedAt) {
      return 'invalid';
    }
    const now = Date.now();
    if (session.expiresAt.getTime() <= now) return 'invalid';
    if (session.mfaRequired && !session.mfaVerifiedAt) {
      return now - session.createdAt.getTime() <= MFA_PENDING_MS
        ? 'mfa_pending'
        : 'invalid';
    }
    return 'active';
  }

  async findSession(sid: string | undefined, adminId: string) {
    if (!sid) return { session: null, state: 'invalid' as AdminSessionState };
    const session = await this.prisma.adminSession.findUnique({
      where: { id: sid },
    });
    return { session, state: this.classify(session, adminId) };
  }

  async create(
    adminId: string,
    meta: RequestMeta & { loginMethod: 'password' | 'google' },
  ) {
    const method = await getAdminMfaMethod(this.prisma, adminId);
    const now = Date.now();

    const live = await this.prisma.adminSession.findMany({
      where: {
        adminId,
        revokedAt: null,
        expiresAt: { gt: new Date(now) },
      },
      orderBy: { lastSeenAt: 'asc' },
      select: { id: true },
    });
    const excess = live.length - (MAX_ACTIVE_ADMIN_SESSIONS - 1);
    if (excess > 0) {
      await this.prisma.adminSession.updateMany({
        where: { id: { in: live.slice(0, excess).map((item) => item.id) } },
        data: { revokedAt: new Date(now) },
      });
    }

    const session = await this.prisma.adminSession.create({
      data: {
        adminId,
        loginMethod: meta.loginMethod,
        userAgent: clip(meta.userAgent, 300),
        ipAddress: clip(meta.ipAddress, 64),
        expiresAt: new Date(now + adminSessionLifetimeMs()),
        mfaRequired: method !== 'none',
      },
    });
    return { session, mfaRequired: method !== 'none', mfaMethod: method };
  }

  /** Keeps lastSeenAt roughly current without a write on every request. */
  async touch(session: AdminSession) {
    if (
      Date.now() - session.lastSeenAt.getTime() >
      ADMIN_SESSION_TOUCH_INTERVAL_MS
    ) {
      await this.prisma.adminSession.update({
        where: { id: session.id },
        data: { lastSeenAt: new Date() },
      });
    }
  }

  async list(adminId: string, currentSid: string | undefined) {
    const sessions = await this.prisma.adminSession.findMany({
      where: {
        adminId,
        revokedAt: null,
        expiresAt: { gt: new Date() },
        OR: [{ mfaRequired: false }, { mfaVerifiedAt: { not: null } }],
      },
      orderBy: { lastSeenAt: 'desc' },
    });
    return sessions.map((session) => {
      const device = describeUserAgent(session.userAgent);
      return {
        id: session.id,
        current: session.id === currentSid,
        browser: device.browser,
        os: device.os,
        device: device.device,
        ipAddress: session.ipAddress,
        loginMethod: session.loginMethod,
        createdAt: session.createdAt,
        lastSeenAt: session.lastSeenAt,
      };
    });
  }

  async revoke(adminId: string, id: string) {
    const result = await this.prisma.adminSession.updateMany({
      where: { id, adminId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (result.count === 0) {
      throw new NotFoundException('Session not found.');
    }
    return { success: true };
  }

  async revokeOthers(adminId: string, currentSid: string | undefined) {
    const result = await this.prisma.adminSession.updateMany({
      where: {
        adminId,
        revokedAt: null,
        ...(currentSid ? { id: { not: currentSid } } : {}),
      },
      data: { revokedAt: new Date() },
    });
    return { revoked: result.count };
  }

  async revokeAll(adminId: string) {
    const result = await this.prisma.adminSession.updateMany({
      where: { adminId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return { revoked: result.count };
  }

  /**
   * Atomically counts one password guess made on a live session and returns
   * the new tally (null when the session is gone or revoked). Shared by every
   * place a signed-in admin re-enters the password, so they draw on one
   * budget instead of one each.
   */
  async countStepUpAttempt(
    sid: string,
    adminId: string,
  ): Promise<number | null> {
    try {
      const { stepUpAttempts } = await this.prisma.adminSession.update({
        where: { id: sid, adminId, revokedAt: null },
        data: { stepUpAttempts: { increment: 1 } },
        select: { stepUpAttempts: true },
      });
      return stepUpAttempts;
    } catch (error) {
      if ((error as { code?: string }).code === 'P2025') return null;
      throw error;
    }
  }

  async resetStepUpAttempts(sid: string) {
    await this.prisma.adminSession.updateMany({
      where: { id: sid },
      data: { stepUpAttempts: 0 },
    });
  }

  async end(adminId: string, sid: string | undefined) {
    if (sid) {
      await this.prisma.adminSession.updateMany({
        where: { id: sid, adminId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    return { success: true };
  }

  @Cron(CronExpression.EVERY_DAY_AT_3AM)
  async purgeStaleSessions() {
    try {
      const cutoff = new Date(Date.now() - ADMIN_SESSION_RETENTION_MS);
      const result = await this.prisma.adminSession.deleteMany({
        where: {
          OR: [{ revokedAt: { lt: cutoff } }, { expiresAt: { lt: cutoff } }],
        },
      });
      if (result.count > 0) {
        this.logger.log(`Purged ${result.count} stale admin session(s).`);
      }
    } catch (error) {
      this.logger.error('Failed to purge admin sessions', error as Error);
    }
  }
}
