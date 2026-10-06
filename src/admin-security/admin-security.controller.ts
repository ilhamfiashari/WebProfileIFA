import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ConfirmTotpDto } from '../user-account/dto/confirm-totp.dto';
import { SetMfaMethodDto } from '../user-account/dto/set-mfa-method.dto';
import { VerifyOtpDto } from '../user-account/dto/verify-otp.dto';
import { WebAuthnResponseDto } from '../user-account/dto/webauthn-response.dto';
import { ActivityLogService } from '../activity-log/activity-log.service';
import { AdminActivityService } from './admin-activity.service';
import { AdminMfaService } from './admin-mfa.service';
import { AdminSessionsService } from './admin-sessions.service';
import { JwtMfaGuard } from './jwt-mfa.guard';
import { requestMeta } from './request-meta';

type AdminPrincipal = { id: string; username: string; sid?: string };

@Controller('admin-security')
export class AdminSecurityController {
  constructor(
    private readonly sessions: AdminSessionsService,
    private readonly mfa: AdminMfaService,
    private readonly activity: AdminActivityService,
    private readonly activityLog: ActivityLogService,
  ) {}

  // ---- overview, sessions, activity (fully signed-in admin only) ----------

  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Get('overview')
  async overview(@CurrentUser() admin: AdminPrincipal) {
    const { session } = await this.sessions.findSession(admin.sid, admin.id);
    const [mfa, list, previousLogin] = await Promise.all([
      this.mfa.getState(admin.id),
      this.sessions.list(admin.id, admin.sid),
      this.activity.previousLogin(admin.id, session?.createdAt),
    ]);
    return {
      username: admin.username,
      role: 'Super Admin',
      email: process.env.ADMIN_EMAIL?.trim().toLowerCase() ?? null,
      lastLoginAt: previousLogin,
      currentLoginAt: session?.createdAt ?? null,
      mfa,
      activeSessionCount: list.length,
    };
  }

  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Get('sessions')
  listSessions(@CurrentUser() admin: AdminPrincipal) {
    return this.sessions.list(admin.id, admin.sid);
  }

  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('sessions/revoke-others')
  async revokeOthers(
    @CurrentUser() admin: AdminPrincipal,
    @Req() request: Request,
  ) {
    const result = await this.sessions.revokeOthers(admin.id, admin.sid);
    if (result.revoked > 0) {
      await this.activity.record(
        admin.id,
        'sessions_revoked',
        requestMeta(request),
        `${result.revoked} other session(s) signed out`,
      );
    }
    return result;
  }

  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Delete('sessions/:id')
  async revokeSession(
    @CurrentUser() admin: AdminPrincipal,
    @Param('id') id: string,
    @Req() request: Request,
  ) {
    const result = await this.sessions.revoke(admin.id, id);
    await this.activity.record(
      admin.id,
      'session_revoked',
      requestMeta(request),
    );
    return result;
  }

  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Get('activity')
  listActivity(
    @CurrentUser() admin: AdminPrincipal,
    @Query('limit') limit?: string,
  ) {
    const parsed = Number(limit);
    return this.activity.list(
      admin.id,
      Number.isInteger(parsed) && parsed > 0 ? parsed : 20,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Get('activity/suspicious')
  listSuspiciousActivity(@CurrentUser() admin: AdminPrincipal) {
    return this.activity.listRecentSuspicious(admin.id);
  }

  // ---- MFA prompt endpoints: also usable while the login is still pending --

  @UseGuards(JwtMfaGuard)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Get('mfa/challenge')
  challenge(@CurrentUser() admin: AdminPrincipal) {
    return this.mfa.challengeInfo(admin.sid, admin.id);
  }

  @UseGuards(JwtMfaGuard)
  @Throttle({ default: { limit: 10, ttl: 5 * 60_000 } })
  @Post('mfa/otp/send')
  sendOtp(@CurrentUser() admin: AdminPrincipal) {
    return this.mfa.sendOtp(admin.sid, admin.id);
  }

  @UseGuards(JwtMfaGuard)
  @Throttle({ default: { limit: 20, ttl: 5 * 60_000 } })
  @Post('mfa/otp/verify')
  verifyOtp(
    @CurrentUser() admin: AdminPrincipal,
    @Body() dto: VerifyOtpDto,
    @Req() request: Request,
  ) {
    return this.mfa.verifyOtp(
      admin.sid,
      admin.id,
      dto.code,
      requestMeta(request),
    );
  }

  @UseGuards(JwtMfaGuard)
  @Throttle({ default: { limit: 20, ttl: 5 * 60_000 } })
  @Post('mfa/passkey/authentication-options')
  passkeyAuthenticationOptions(@CurrentUser() admin: AdminPrincipal) {
    return this.mfa.passkeyAuthenticationOptions(admin.sid, admin.id);
  }

  @UseGuards(JwtMfaGuard)
  @Throttle({ default: { limit: 20, ttl: 5 * 60_000 } })
  @Post('mfa/passkey/authentication-verify')
  passkeyAuthenticationVerify(
    @CurrentUser() admin: AdminPrincipal,
    @Body() dto: WebAuthnResponseDto,
    @Req() request: Request,
  ) {
    return this.mfa.passkeyAuthenticationVerify(
      admin.sid,
      admin.id,
      dto.response,
      requestMeta(request),
    );
  }

  @UseGuards(JwtMfaGuard)
  @Throttle({ default: { limit: 20, ttl: 5 * 60_000 } })
  @Post('mfa/totp/verify')
  verifyTotpCode(
    @CurrentUser() admin: AdminPrincipal,
    @Body() dto: VerifyOtpDto,
    @Req() request: Request,
  ) {
    return this.mfa.verifyTotpCode(
      admin.sid,
      admin.id,
      dto.code,
      requestMeta(request),
    );
  }

  /** Logout works for a pending login too, so an abandoned prompt can be ended. */
  @UseGuards(JwtMfaGuard)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Post('logout')
  async logout(@CurrentUser() admin: AdminPrincipal, @Req() request: Request) {
    const result = await this.sessions.end(admin.id, admin.sid);
    const meta = requestMeta(request);
    void this.activityLog.record({
      category: 'auth',
      action: 'auth.logout',
      actor: admin.username,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
    return result;
  }

  // ---- MFA management (fully signed-in admin only) ------------------------

  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { limit: 10, ttl: 5 * 60_000 } })
  @Post('mfa/passkey/registration-options')
  passkeyRegistrationOptions(@CurrentUser() admin: AdminPrincipal) {
    return this.mfa.passkeyRegistrationOptions(admin.sid, admin.id);
  }

  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { limit: 10, ttl: 5 * 60_000 } })
  @Post('mfa/passkey/registration-verify')
  passkeyRegistrationVerify(
    @CurrentUser() admin: AdminPrincipal,
    @Body() dto: WebAuthnResponseDto,
    @Req() request: Request,
  ) {
    return this.mfa.passkeyRegistrationVerify(
      admin.sid,
      admin.id,
      dto.response,
      dto.deviceName,
      requestMeta(request),
    );
  }

  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Delete('mfa/passkeys/:id')
  deletePasskey(
    @CurrentUser() admin: AdminPrincipal,
    @Param('id') id: string,
    @Req() request: Request,
  ) {
    return this.mfa.deletePasskey(
      admin.sid,
      admin.id,
      id,
      requestMeta(request),
    );
  }

  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { limit: 10, ttl: 5 * 60_000 } })
  @Post('mfa/totp/setup')
  totpSetup(@CurrentUser() admin: AdminPrincipal) {
    return this.mfa.totpSetup(admin.sid, admin.id);
  }

  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { limit: 10, ttl: 5 * 60_000 } })
  @Post('mfa/totp/confirm')
  totpConfirm(
    @CurrentUser() admin: AdminPrincipal,
    @Body() dto: ConfirmTotpDto,
    @Req() request: Request,
  ) {
    return this.mfa.totpConfirm(
      admin.sid,
      admin.id,
      dto.secret,
      dto.code,
      requestMeta(request),
    );
  }

  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Delete('mfa/totp')
  totpReset(@CurrentUser() admin: AdminPrincipal, @Req() request: Request) {
    return this.mfa.totpReset(admin.sid, admin.id, requestMeta(request));
  }

  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Put('mfa/method')
  setMethod(
    @CurrentUser() admin: AdminPrincipal,
    @Body() dto: SetMfaMethodDto,
    @Req() request: Request,
  ) {
    return this.mfa.setMethod(
      admin.sid,
      admin.id,
      dto.method,
      requestMeta(request),
    );
  }
}
