import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { createHash, randomBytes } from 'crypto';
import { AdminActivityService } from '../admin-security/admin-activity.service';
import { AdminSessionsService } from '../admin-security/admin-sessions.service';
import {
  STEP_UP_MAX_ATTEMPTS,
  type RequestMeta,
} from '../admin-security/admin-security.constants';
import {
  hashPassword,
  isLegacyBcryptHash,
  verifyPassword,
} from '../common/password-hash';
import { getAdminMfaMethod } from '../admin-security/admin-mfa-state';
import { stepUpRequired, stepUpStatus } from '../common/step-up';
import { PrismaService } from '../prisma/prisma.service';
import { PasswordResetMailer } from './password-reset-mailer';
import { verifyGoogleIdToken } from './google-token-verifier';

// This must be a real Argon2id hash. An invalid hash returns immediately and
// leaks whether a username exists through a large response-time difference.
export const UNKNOWN_USER_HASH =
  '$argon2id$v=19$m=19456,p=1,t=2$+02y724EIrWfdmWcnEdb/g$FsNF8LqsgCHpXLRUqdkRfXXSQ5/8Tv9ZGyxP6iDAHCM';

const PASSWORD_RESET_EXPIRES_MS = 30 * 60 * 1000;
const PASSWORD_RESET_RESPONSE = {
  message:
    'Jika email terdaftar, tautan reset password akan dikirim dalam beberapa menit.',
};

export function hashPasswordResetToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private passwordResetMailer: PasswordResetMailer,
    private adminSessions: AdminSessionsService,
    private adminActivity: AdminActivityService,
  ) {}

  /**
   * Records the login as a tracked session and signs its JWT. When the admin
   * has MFA on, the session starts pending: the token is real but every
   * ordinary admin endpoint refuses it until the second factor is verified.
   */
  private async issueSession(
    admin: { id: string; username: string; tokenVersion: number },
    meta: RequestMeta,
    loginMethod: 'password' | 'google',
  ) {
    const { session, mfaRequired, mfaMethod } = await this.adminSessions.create(
      admin.id,
      { ...meta, loginMethod },
    );
    const accessToken = await this.jwtService.signAsync({
      sub: admin.id,
      username: admin.username,
      tokenVersion: admin.tokenVersion,
      sid: session.id,
    });
    if (!mfaRequired) {
      await this.adminActivity.record(
        admin.id,
        'login_success',
        meta,
        loginMethod === 'google' ? 'Google' : 'Password',
      );
    }
    return {
      accessToken,
      user: { id: admin.id, username: admin.username },
      mfaRequired,
      mfaMethod,
    };
  }

  async login(username: string, password: string, meta: RequestMeta = {}) {
    const admin = await this.prisma.adminUser.findUnique({
      where: { username },
    });

    if (!admin) {
      // Run a hash comparison anyway so login timing doesn't reveal
      // whether the username exists.
      await verifyPassword(password, UNKNOWN_USER_HASH);
      throw new UnauthorizedException('Invalid username or password');
    }

    const passwordValid = await verifyPassword(password, admin.passwordHash);
    if (!passwordValid) {
      // Only for a real account: recording attempts against arbitrary
      // usernames would let anyone fill the audit trail with junk.
      await this.adminActivity.record(
        admin.id,
        'login_failed',
        meta,
        'Invalid password',
      );
      throw new UnauthorizedException('Invalid username or password');
    }

    // Migrate accounts still on the legacy bcrypt hash to Argon2id now that
    // we have the plaintext password in hand.
    if (isLegacyBcryptHash(admin.passwordHash)) {
      const passwordHash = await hashPassword(password);
      await this.prisma.adminUser.update({
        where: { id: admin.id },
        data: { passwordHash },
      });
    }

    return this.issueSession(admin, meta, 'password');
  }

  async requestPasswordReset(email: string) {
    const configuredEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const requestedEmail = email.trim().toLowerCase();

    // Always return the same public response so the endpoint does not reveal
    // whether an email address is registered.
    if (!configuredEmail || requestedEmail !== configuredEmail) {
      return PASSWORD_RESET_RESPONSE;
    }

    const admin = await this.prisma.adminUser.findFirst({
      orderBy: { createdAt: 'asc' },
    });
    if (!admin) {
      this.logger.error('Password reset requested but no admin user exists');
      return PASSWORD_RESET_RESPONSE;
    }

    const token = randomBytes(32).toString('base64url');
    const tokenHash = hashPasswordResetToken(token);
    const expiresAt = new Date(Date.now() + PASSWORD_RESET_EXPIRES_MS);

    await this.prisma.adminUser.update({
      where: { id: admin.id },
      data: {
        passwordResetTokenHash: tokenHash,
        passwordResetExpiresAt: expiresAt,
      },
    });

    try {
      const resetUrl = this.createPasswordResetUrl(token);
      await this.passwordResetMailer.sendResetLink(configuredEmail, resetUrl);
    } catch (error) {
      // Do not leave a usable reset token behind if delivery failed.
      await this.prisma.adminUser.updateMany({
        where: { id: admin.id, passwordResetTokenHash: tokenHash },
        data: {
          passwordResetTokenHash: null,
          passwordResetExpiresAt: null,
        },
      });
      this.logger.error(
        'Could not send password reset email',
        error instanceof Error ? error.stack : undefined,
      );
    }

    return PASSWORD_RESET_RESPONSE;
  }

  async resetPassword(token: string, newPassword: string) {
    if (Buffer.byteLength(newPassword, 'utf8') > 72) {
      throw new BadRequestException('New password must not exceed 72 bytes');
    }

    const tokenHash = hashPasswordResetToken(token);
    const passwordHash = await hashPassword(newPassword);
    const target = await this.prisma.adminUser.findFirst({
      where: {
        passwordResetTokenHash: tokenHash,
        passwordResetExpiresAt: { gt: new Date() },
      },
      select: { id: true },
    });
    const result = await this.prisma.adminUser.updateMany({
      where: {
        passwordResetTokenHash: tokenHash,
        passwordResetExpiresAt: { gt: new Date() },
      },
      data: {
        passwordHash,
        passwordResetTokenHash: null,
        passwordResetExpiresAt: null,
        tokenVersion: { increment: 1 },
      },
    });

    if (result.count !== 1) {
      throw new BadRequestException(
        'Reset link is invalid, expired, or has already been used',
      );
    }

    if (target) {
      // tokenVersion already voids every JWT; ending the rows keeps the
      // sessions list honest too.
      await this.adminSessions.revokeAll(target.id);
      await this.adminActivity.record(target.id, 'password_reset');
    }

    return { success: true };
  }

  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
    options: {
      currentSid?: string;
      logoutOtherSessions?: boolean;
      meta?: RequestMeta;
    } = {},
  ) {
    const admin = await this.prisma.adminUser.findUnique({
      where: { id: userId },
    });

    if (!admin) {
      throw new UnauthorizedException();
    }

    const sid = options.currentSid;
    // With MFA on, the current password is only half of the proof: the other
    // half is a fresh MFA check on this session. Asked for before a password
    // attempt is counted or compared, so a session without it learns nothing
    // about the password and burns none of its budget.
    if ((await getAdminMfaMethod(this.prisma, userId)) !== 'none') {
      const { session, state } = await this.adminSessions.findSession(
        sid,
        userId,
      );
      if (!session || state !== 'active') {
        throw new UnauthorizedException(
          'Session is no longer valid. Sign in again.',
        );
      }
      if (!stepUpStatus(session, true).mfa) {
        throw stepUpRequired(['mfa']);
      }
    }

    // The current-password check draws on the session's step-up budget, so
    // a hijacked session can't grind the password here instead of at step-up.
    // Fail closed: the JWT strategy always supplies a live sid, so a missing
    // or just-revoked session means the cap can't be applied.
    const attempts = sid
      ? await this.adminSessions.countStepUpAttempt(sid, userId)
      : null;
    if (!sid || attempts === null) {
      throw new UnauthorizedException(
        'Session is no longer valid. Sign in again.',
      );
    }
    if (attempts > STEP_UP_MAX_ATTEMPTS) {
      await this.adminSessions.end(userId, sid);
      throw new UnauthorizedException('Too many attempts. Sign in again.');
    }

    const currentValid = await verifyPassword(
      currentPassword,
      admin.passwordHash,
    );
    if (!currentValid) {
      await this.adminActivity.record(
        userId,
        'step_up_failed',
        options.meta,
        'Current password',
      );
      if (attempts >= STEP_UP_MAX_ATTEMPTS) {
        await this.adminSessions.end(userId, sid);
        throw new UnauthorizedException('Too many attempts. Sign in again.');
      }
      throw new BadRequestException('Current password is incorrect');
    }
    await this.adminSessions.resetStepUpAttempts(sid);

    if (Buffer.byteLength(newPassword, 'utf8') > 72) {
      throw new BadRequestException('New password must not exceed 72 bytes');
    }

    const passwordHash = await hashPassword(newPassword);
    // tokenVersion is deliberately not bumped here: that would void the
    // current login too. Other logins are ended explicitly below instead.
    await this.prisma.adminUser.update({
      where: { id: userId },
      data: {
        passwordHash,
        passwordResetTokenHash: null,
        passwordResetExpiresAt: null,
      },
    });

    let signedOut = 0;
    if (options.logoutOtherSessions !== false) {
      signedOut = (
        await this.adminSessions.revokeOthers(userId, options.currentSid)
      ).revoked;
    }
    await this.adminActivity.record(
      userId,
      'password_changed',
      options.meta,
      signedOut > 0 ? `${signedOut} other session(s) signed out` : undefined,
    );

    return { success: true, signedOutSessions: signedOut };
  }

  /**
   * Alternative to password login for the single admin account: verifies a
   * Google id_token independently (never trusts the frontend's parsed
   * claims) and only issues a session if it belongs to ADMIN_EMAIL. This is
   * additive — the username/password flow above is untouched.
   */
  async loginWithGoogle(idToken: string, meta: RequestMeta = {}) {
    const configuredEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    if (!configuredEmail) {
      throw new UnauthorizedException('Invalid Google account');
    }

    let identity: { email: string; emailVerified: boolean };
    try {
      identity = await verifyGoogleIdToken(idToken);
    } catch (error) {
      this.logger.warn(
        'Google id_token verification failed',
        error instanceof Error ? error.message : undefined,
      );
      throw new UnauthorizedException('Invalid Google account');
    }

    if (
      !identity.emailVerified ||
      identity.email.trim().toLowerCase() !== configuredEmail
    ) {
      throw new UnauthorizedException('Invalid Google account');
    }

    const admin = await this.prisma.adminUser.findFirst({
      orderBy: { createdAt: 'asc' },
    });
    if (!admin) {
      throw new UnauthorizedException('Invalid Google account');
    }

    return this.issueSession(admin, meta, 'google');
  }

  private createPasswordResetUrl(token: string): string {
    const baseUrl =
      process.env.PASSWORD_RESET_URL_BASE?.trim() ||
      process.env.FRONTEND_URL?.trim();
    if (!baseUrl) {
      throw new Error(
        'PASSWORD_RESET_URL_BASE or FRONTEND_URL environment variable is not set',
      );
    }

    const resetUrl = new URL('/api/admin/reset-password/start', baseUrl);
    if (!['http:', 'https:'].includes(resetUrl.protocol)) {
      throw new Error('Password reset URL must use HTTP or HTTPS');
    }
    resetUrl.searchParams.set('token', token);
    return resetUrl.toString();
  }
}
