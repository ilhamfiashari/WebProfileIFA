import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { flagLoginAnomalies } from '../common/login-anomaly';
import { UserAccountMailer } from '../user-account/user-account-mailer';
import { isAdminEmail } from '../user-account/mfa-state';
import {
  type AlertContext,
  buildSecurityAlert,
  hasSecurityAlertHeading,
} from './security-alert-copy';

export type AlertOwner =
  { kind: 'admin'; adminId: string } | { kind: 'user'; email: string };

export type AlertEvent = {
  id: string;
  type: string;
  detail: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: Date;
};

export type NotificationPreferences = {
  enabled: boolean;
  newLogin: boolean;
  failedAttempts: boolean;
  securityChanges: boolean;
};

const SHARED_CHANGE_TYPES = [
  'mfa_method_changed',
  'passkey_added',
  'passkey_removed',
  'totp_enabled',
  'totp_reset',
  'sessions_revoked',
  'session_revoked',
  'recovery_code_used',
  'recovery_codes_generated',
];
const CHANGE_TYPES = {
  admin: new Set([
    ...SHARED_CHANGE_TYPES,
    'password_changed',
    'password_reset',
  ]),
  user: new Set([
    ...SHARED_CHANGE_TYPES,
    'passphrase_set',
    'passphrase_changed',
    'passphrase_reset',
    'deletion_requested',
    'deletion_cancelled',
  ]),
};
/** Which switches went from on to off between two preference snapshots. */
export function turnedOffToggles(
  before: NotificationPreferences,
  after: NotificationPreferences,
): (keyof NotificationPreferences)[] {
  return (
    ['enabled', 'newLogin', 'failedAttempts', 'securityChanges'] as const
  ).filter((key) => before[key] && !after[key]);
}

const FAILURE_TYPES = ['login_failed', 'mfa_failed', 'step_up_failed'];

const FAILURE_WINDOW_MS = 15 * 60_000;
const FAILURE_THRESHOLD = 3;
const FAILURE_ALERT_COOLDOWN_MS = 60 * 60_000;

/**
 * Security alert emails. Every entry point is best-effort and never throws:
 * an alert must not break (or be awaited by) the action that caused it.
 */
@Injectable()
export class SecurityAlertService {
  private readonly logger = new Logger(SecurityAlertService.name);

  constructor(
    private prisma: PrismaService,
    private mailer: UserAccountMailer,
  ) {}

  /** Security changes and failed attempts. Logins go through `onLoginLocated`. */
  async onEvent(owner: AlertOwner, event: AlertEvent): Promise<void> {
    try {
      if (this.coveredByAdminSide(owner)) return;
      // Recovery codes minted as part of switching MFA on are announced by the
      // method change itself; the event stays in the activity list.
      if (
        event.type === 'recovery_codes_generated' &&
        event.detail === 'initial'
      ) {
        return;
      }
      const audience = owner.kind === 'admin' ? 'admin' : 'student';
      if (CHANGE_TYPES[owner.kind].has(event.type)) {
        const prefs = await this.loadPreferences(owner);
        if (!prefs?.enabled || !prefs.securityChanges) return;
        const remaining = /remaining:\s*(\d+)/.exec(event.detail ?? '')?.[1];
        await this.send(owner, {
          audience,
          kind: event.type,
          time: event.createdAt,
          userAgent: event.userAgent,
          ipAddress: event.ipAddress,
          remaining: remaining === undefined ? null : Number(remaining),
        });
      } else if (event.type === 'security_alerts_disabled') {
        // Deliberately ignores the switches that were just turned off: turning
        // alerts off must itself be visible to the owner.
        await this.send(owner, {
          audience,
          kind: event.type,
          time: event.createdAt,
          userAgent: event.userAgent,
          ipAddress: event.ipAddress,
          turnedOff: (event.detail ?? '').split(',').map((key) => key.trim()),
        });
      } else if (FAILURE_TYPES.includes(event.type)) {
        const prefs = await this.loadPreferences(owner);
        if (!prefs?.enabled || !prefs.failedAttempts) return;
        const failures = await this.countRecentFailures(owner);
        if (failures < FAILURE_THRESHOLD) return;
        if (!(await this.claimFailureAlert(owner))) return;
        await this.send(owner, {
          audience,
          kind: 'failures',
          time: event.createdAt,
          userAgent: event.userAgent,
          ipAddress: event.ipAddress,
          failures,
        });
      }
    } catch (error) {
      this.logger.warn(
        `Security alert for "${event.type}" failed: ${(error as Error).message}`,
      );
    }
  }

  /**
   * Called once the login's location is known (or won't be): looks at the
   * account's whole history and alerts only for a new device or location
   * that isn't the account's very first login.
   */
  async onLoginLocated(owner: AlertOwner, eventId: string): Promise<void> {
    try {
      if (this.coveredByAdminSide(owner)) return;
      const flagged =
        owner.kind === 'admin'
          ? flagLoginAnomalies(
              await this.prisma.adminSecurityEvent.findMany({
                where: { adminId: owner.adminId },
                orderBy: { createdAt: 'asc' },
              }),
            )
          : flagLoginAnomalies(
              await this.prisma.userSecurityEvent.findMany({
                where: { email: owner.email },
                orderBy: { createdAt: 'asc' },
              }),
            );
      const event = flagged.find((candidate) => candidate.id === eventId);
      if (
        !event ||
        event.type !== 'login_success' ||
        event.isFirstLogin ||
        !(event.newDevice || event.newLocation)
      ) {
        return;
      }
      const prefs = await this.loadPreferences(owner);
      if (!prefs?.enabled || !prefs.newLogin) return;
      await this.send(owner, {
        audience: owner.kind === 'admin' ? 'admin' : 'student',
        kind: 'login',
        time: event.createdAt,
        userAgent: event.userAgent,
        ipAddress: event.ipAddress,
        location: { city: event.city, country: event.country },
      });
    } catch (error) {
      this.logger.warn(`New-login alert failed: ${(error as Error).message}`);
    }
  }

  // ---- preferences -------------------------------------------------------

  async getAdminPreferences(adminId: string): Promise<NotificationPreferences> {
    const prefs = await this.loadPreferences({ kind: 'admin', adminId });
    return prefs ?? this.defaults();
  }

  async updateAdminPreferences(
    adminId: string,
    dto: Partial<NotificationPreferences>,
  ): Promise<NotificationPreferences> {
    const row = await this.prisma.adminUser.update({
      where: { id: adminId },
      data: {
        ...(dto.enabled !== undefined && { notifySecurityEmail: dto.enabled }),
        ...(dto.newLogin !== undefined && { notifyNewLogin: dto.newLogin }),
        ...(dto.failedAttempts !== undefined && {
          notifyFailedAttempts: dto.failedAttempts,
        }),
        ...(dto.securityChanges !== undefined && {
          notifySecurityChanges: dto.securityChanges,
        }),
      },
    });
    return this.fromRow(row);
  }

  /** A student with no UserSecuritySetting row is on the defaults (everything on). */
  async getUserPreferences(email: string): Promise<NotificationPreferences> {
    return (
      (await this.loadPreferences({ kind: 'user', email })) ?? this.defaults()
    );
  }

  // ---- internals ---------------------------------------------------------

  /**
   * The site owner's admin login also opens a public session for ADMIN_EMAIL;
   * the admin-side alert already covers that sign-in, so the student-worded
   * twin is never sent.
   */
  private coveredByAdminSide(owner: AlertOwner): boolean {
    return owner.kind === 'user' && isAdminEmail(owner.email);
  }

  private defaults(): NotificationPreferences {
    return {
      enabled: true,
      newLogin: true,
      failedAttempts: true,
      securityChanges: true,
    };
  }

  private fromRow(row: {
    notifySecurityEmail: boolean;
    notifyNewLogin: boolean;
    notifyFailedAttempts: boolean;
    notifySecurityChanges: boolean;
  }): NotificationPreferences {
    return {
      enabled: row.notifySecurityEmail,
      newLogin: row.notifyNewLogin,
      failedAttempts: row.notifyFailedAttempts,
      securityChanges: row.notifySecurityChanges,
    };
  }

  /** null: the owner doesn't exist (an admin deleted meanwhile), so there is nobody to alert. */
  private async loadPreferences(
    owner: AlertOwner,
  ): Promise<NotificationPreferences | null> {
    if (owner.kind === 'admin') {
      const row = await this.prisma.adminUser.findUnique({
        where: { id: owner.adminId },
      });
      return row ? this.fromRow(row) : null;
    }
    const row = await this.prisma.userSecuritySetting.findUnique({
      where: { email: owner.email },
    });
    return row ? this.fromRow(row) : this.defaults();
  }

  private countRecentFailures(owner: AlertOwner): Promise<number> {
    const where = {
      type: { in: FAILURE_TYPES },
      createdAt: { gte: new Date(Date.now() - FAILURE_WINDOW_MS) },
    };
    return owner.kind === 'admin'
      ? this.prisma.adminSecurityEvent.count({
          where: { ...where, adminId: owner.adminId },
        })
      : this.prisma.userSecurityEvent.count({
          where: { ...where, email: owner.email },
        });
  }

  /** Atomic: of any number of concurrent failures, exactly one wins the hour. */
  private async claimFailureAlert(owner: AlertOwner): Promise<boolean> {
    const now = Date.now();
    const free = [
      { lastFailedAlertAt: null },
      { lastFailedAlertAt: { lt: new Date(now - FAILURE_ALERT_COOLDOWN_MS) } },
    ];
    const data = { lastFailedAlertAt: new Date(now) };
    if (owner.kind === 'admin') {
      const result = await this.prisma.adminUser.updateMany({
        where: { id: owner.adminId, OR: free },
        data,
      });
      return result.count === 1;
    }
    await this.prisma.userSecuritySetting.upsert({
      where: { email: owner.email },
      create: { email: owner.email },
      update: {},
    });
    const result = await this.prisma.userSecuritySetting.updateMany({
      where: { email: owner.email, OR: free },
      data,
    });
    return result.count === 1;
  }

  private async send(owner: AlertOwner, context: AlertContext): Promise<void> {
    const to =
      owner.kind === 'admin' ? process.env.ADMIN_EMAIL?.trim() : owner.email;
    if (!to) return;
    if (!hasSecurityAlertHeading(context.kind)) return;
    await this.mailer.sendSecurityAlert(to, buildSecurityAlert(context));
  }
}
