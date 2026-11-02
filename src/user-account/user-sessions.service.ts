import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import type { UserSession } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { getEffectiveMfaMethod } from './mfa-state';
import { describeUserAgent } from './user-agent';
import {
  MAX_ACTIVE_SESSIONS,
  MFA_PENDING_MS,
  SESSION_ABSOLUTE_MS,
  SESSION_IDLE_MS,
  SESSION_RETENTION_MS,
  SESSION_TOUCH_INTERVAL_MS,
  type MfaMethod,
} from './user-account.constants';

export type SessionState = 'active' | 'mfa_pending' | 'invalid';

function clip(value: string | undefined | null, max: number): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed.slice(0, max) : null;
}

@Injectable()
export class UserSessionsService {
  private readonly logger = new Logger(UserSessionsService.name);

  constructor(private prisma: PrismaService) {}

  /**
   * Classifies a session row. Revoked, foreign (someone else's email), past
   * its absolute ceiling, idle too long, or stuck on the MFA prompt too long
   * are all just "invalid" — callers never learn which.
   */
  classify(session: UserSession | null, email: string): SessionState {
    if (!session || session.email !== email || session.revokedAt) {
      return 'invalid';
    }
    const now = Date.now();
    if (session.expiresAt.getTime() <= now) return 'invalid';

    if (session.mfaRequired && !session.mfaVerifiedAt) {
      return now - session.createdAt.getTime() <= MFA_PENDING_MS
        ? 'mfa_pending'
        : 'invalid';
    }
    return now - session.lastSeenAt.getTime() <= SESSION_IDLE_MS
      ? 'active'
      : 'invalid';
  }

  async findSession(sid: string | undefined, email: string) {
    if (!sid) return { session: null, state: 'invalid' as SessionState };
    const session = await this.prisma.userSession.findUnique({
      where: { id: sid },
    });
    return { session, state: this.classify(session, email) };
  }

  /**
   * Every email with at least one session that would classify() as 'active'
   * right now — i.e. actually signed in, not merely "signed in recently".
   * Used by the admin's Site Users list so "Sedang aktif" reflects a live
   * session rather than a 30-day login window.
   */
  async activeEmailSet(): Promise<Set<string>> {
    const now = Date.now();
    const sessions = await this.prisma.userSession.findMany({
      where: {
        revokedAt: null,
        expiresAt: { gt: new Date(now) },
        lastSeenAt: { gt: new Date(now - SESSION_IDLE_MS) },
        OR: [{ mfaRequired: false }, { mfaVerifiedAt: { not: null } }],
      },
      select: { email: true },
    });
    return new Set(sessions.map((session) => session.email));
  }

  async createSession(
    email: string,
    meta: { userAgent?: string; ipAddress?: string },
  ) {
    const method = await getEffectiveMfaMethod(this.prisma, email);
    const now = Date.now();

    // Cap concurrent logins so a leaked cookie (or a forgotten laptop) can't
    // pile up an unbounded number of live sessions: the oldest fall off.
    const live = await this.prisma.userSession.findMany({
      where: {
        email,
        revokedAt: null,
        expiresAt: { gt: new Date(now) },
        lastSeenAt: { gt: new Date(now - SESSION_IDLE_MS) },
      },
      orderBy: { lastSeenAt: 'asc' },
      select: { id: true },
    });
    const excess = live.length - (MAX_ACTIVE_SESSIONS - 1);
    if (excess > 0) {
      await this.prisma.userSession.updateMany({
        where: { id: { in: live.slice(0, excess).map((item) => item.id) } },
        data: { revokedAt: new Date(now) },
      });
    }

    const session = await this.prisma.userSession.create({
      data: {
        email,
        userAgent: clip(meta.userAgent, 300),
        ipAddress: clip(meta.ipAddress, 64),
        expiresAt: new Date(now + SESSION_ABSOLUTE_MS),
        mfaRequired: method !== 'none',
      },
    });
    return {
      sessionId: session.id,
      mfaRequired: method !== 'none',
      mfaMethod: method,
    };
  }

  /** Called by the frontend on server-side reads to confirm a cookie's
   * session still stands; also keeps lastSeenAt roughly current. */
  async check(sid: string | undefined, email: string) {
    const { session, state } = await this.findSession(sid, email);
    if (!session || state === 'invalid') {
      return { state: 'invalid' as SessionState, mfaMethod: null };
    }

    if (
      state === 'active' &&
      Date.now() - session.lastSeenAt.getTime() > SESSION_TOUCH_INTERVAL_MS
    ) {
      await this.prisma.userSession.update({
        where: { id: session.id },
        data: { lastSeenAt: new Date() },
      });
    }

    let mfaMethod: MfaMethod | null = null;
    if (state === 'mfa_pending') {
      mfaMethod = await getEffectiveMfaMethod(this.prisma, email);
    }
    return { state, mfaMethod };
  }

  async list(email: string, currentSid: string | undefined) {
    const now = Date.now();
    const sessions = await this.prisma.userSession.findMany({
      where: {
        email,
        revokedAt: null,
        expiresAt: { gt: new Date(now) },
        lastSeenAt: { gt: new Date(now - SESSION_IDLE_MS) },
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
        createdAt: session.createdAt,
        lastSeenAt: session.lastSeenAt,
      };
    });
  }

  async revoke(email: string, id: string) {
    const result = await this.prisma.userSession.updateMany({
      where: { id, email, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (result.count === 0) {
      throw new NotFoundException('Sesi tidak ditemukan.');
    }
    return { success: true };
  }

  async revokeOthers(email: string, currentSid: string | undefined) {
    const result = await this.prisma.userSession.updateMany({
      where: {
        email,
        revokedAt: null,
        ...(currentSid ? { id: { not: currentSid } } : {}),
      },
      data: { revokedAt: new Date() },
    });
    return { revoked: result.count };
  }

  async end(email: string, sid: string | undefined) {
    if (sid) {
      await this.prisma.userSession.updateMany({
        where: { id: sid, email, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    return { success: true };
  }

  /** Every session for an email — used when an admin resets someone's MFA. */
  async revokeAll(email: string) {
    const result = await this.prisma.userSession.updateMany({
      where: { email, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return { revoked: result.count };
  }

  /**
   * Atomically counts one passphrase guess made on a live session and returns
   * the new tally (null when the session is gone, revoked or not this
   * email's). Shared by every place a signed-in student re-enters the
   * passphrase, so they draw on one budget instead of one each.
   */
  async countStepUpAttempt(sid: string, email: string): Promise<number | null> {
    try {
      const { stepUpAttempts } = await this.prisma.userSession.update({
        where: { id: sid, email, revokedAt: null },
        data: { stepUpAttempts: { increment: 1 } },
        select: { stepUpAttempts: true },
      });
      return stepUpAttempts;
    } catch (error) {
      if ((error as { code?: string }).code === 'P2025') return null;
      throw error;
    }
  }

  @Cron(CronExpression.EVERY_DAY_AT_3AM)
  async purgeStaleSessions() {
    try {
      const cutoff = new Date(Date.now() - SESSION_RETENTION_MS);
      const result = await this.prisma.userSession.deleteMany({
        where: {
          OR: [{ revokedAt: { lt: cutoff } }, { expiresAt: { lt: cutoff } }],
        },
      });
      if (result.count > 0) {
        this.logger.log(`Purged ${result.count} stale user session(s).`);
      }
    } catch (error) {
      this.logger.error('Failed to purge stale user sessions', error as Error);
    }
  }
}
