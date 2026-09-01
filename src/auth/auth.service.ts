import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { PasswordResetMailer } from './password-reset-mailer';
import { verifyGoogleIdToken } from './google-token-verifier';

// This must be a real cost-12 hash. An invalid hash returns immediately and
// leaks whether a username exists through a large response-time difference.
export const UNKNOWN_USER_HASH =
  '$2b$12$G8jv6Rx5IoHCfOUwHGW9YeW0qxt29ivKfuF7nKpP8VZJBkhTskcdW';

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
  ) {}

  async login(username: string, password: string) {
    const admin = await this.prisma.adminUser.findUnique({
      where: { username },
    });

    if (!admin) {
      // Run a hash comparison anyway so login timing doesn't reveal
      // whether the username exists.
      await bcrypt.compare(password, UNKNOWN_USER_HASH);
      throw new UnauthorizedException('Invalid username or password');
    }

    const passwordValid = await bcrypt.compare(password, admin.passwordHash);
    if (!passwordValid) {
      throw new UnauthorizedException('Invalid username or password');
    }

    const accessToken = await this.jwtService.signAsync({
      sub: admin.id,
      username: admin.username,
      tokenVersion: admin.tokenVersion,
    });

    return {
      accessToken,
      user: { id: admin.id, username: admin.username },
    };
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
    const passwordHash = await bcrypt.hash(newPassword, 12);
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

    return { success: true };
  }

  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
  ) {
    const admin = await this.prisma.adminUser.findUnique({
      where: { id: userId },
    });

    if (!admin) {
      throw new UnauthorizedException();
    }

    const currentValid = await bcrypt.compare(
      currentPassword,
      admin.passwordHash,
    );
    if (!currentValid) {
      throw new BadRequestException('Current password is incorrect');
    }

    if (Buffer.byteLength(newPassword, 'utf8') > 72) {
      throw new BadRequestException('New password must not exceed 72 bytes');
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);
    await this.prisma.adminUser.update({
      where: { id: userId },
      data: {
        passwordHash,
        passwordResetTokenHash: null,
        passwordResetExpiresAt: null,
        tokenVersion: { increment: 1 },
      },
    });

    return { success: true };
  }

  /**
   * Alternative to password login for the single admin account: verifies a
   * Google id_token independently (never trusts the frontend's parsed
   * claims) and only issues a session if it belongs to ADMIN_EMAIL. This is
   * additive — the username/password flow above is untouched.
   */
  async loginWithGoogle(idToken: string) {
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

    const accessToken = await this.jwtService.signAsync({
      sub: admin.id,
      username: admin.username,
      tokenVersion: admin.tokenVersion,
    });

    return {
      accessToken,
      user: { id: admin.id, username: admin.username },
    };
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
