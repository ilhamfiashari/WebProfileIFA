import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { SkipThrottle, Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ActiveSessionGuard, SessionPolicy } from './active-session.guard';
import { AdminResetMfaDto } from './dto/admin-reset-mfa.dto';
import { CompletePassphraseResetDto } from './dto/complete-passphrase-reset.dto';
import { ConfirmTotpDto } from './dto/confirm-totp.dto';
import { CreateUserSessionDto } from './dto/create-user-session.dto';
import { PassphraseDto } from './dto/passphrase.dto';
import { RecoveryCodeDto } from './dto/recovery-code.dto';
import { RequestAccountDeletionDto } from './dto/request-account-deletion.dto';
import { SetMfaMethodDto } from './dto/set-mfa-method.dto';
import { UpdatePreferencesDto } from './dto/update-preferences.dto';
import { VerifyOtpDto } from './dto/verify-otp.dto';
import { WebAuthnResponseDto } from './dto/webauthn-response.dto';
import { requestMeta } from './request-meta';
import { UserActivityService } from './user-activity.service';
import { UserMfaService } from './user-mfa.service';
import { UserPassphraseService } from './user-passphrase.service';
import {
  CurrentServiceUser,
  UserServiceGuard,
  type ServiceUser,
} from './user-service.guard';
import { UserSessionsService } from './user-sessions.service';
import { UserSettingsService } from './user-settings.service';

// Everything below is called only by the Next.js server, with a signed
// per-request token naming the visitor (see UserServiceGuard). The email is
// never taken from a body or query string here, so there is no parameter a
// caller could swap to reach another account's settings.
@UseGuards(UserServiceGuard, ActiveSessionGuard)
@Controller('user-account')
export class UserAccountController {
  constructor(
    private readonly sessions: UserSessionsService,
    private readonly mfa: UserMfaService,
    private readonly passphrase: UserPassphraseService,
    private readonly settings: UserSettingsService,
    private readonly activity: UserActivityService,
  ) {}

  // ---- sessions ----------------------------------------------------------

  // Login itself goes through here, and students on the campus network share
  // one public IP, so this is a flood guard, not a brute-force defence.
  @Throttle({ default: { limit: 120, ttl: 60_000 } })
  @SessionPolicy('none')
  @Post('sessions')
  async createSession(
    @CurrentServiceUser() user: ServiceUser,
    @Body() dto: CreateUserSessionDto,
    @Req() request: Request,
  ) {
    const meta = { userAgent: dto.userAgent, ipAddress: request.ip };
    const result = await this.sessions.createSession(user.email, meta);
    // An MFA-enabled account only finishes logging in once mfa/otp/verify or
    // mfa/passkey/authentication-verify succeeds — that's where login_success
    // is recorded for them instead (see UserMfaService.markVerified callers).
    if (!result.mfaRequired) {
      await this.activity.record(user.email, 'login_success', meta, 'Google');
    }
    return result;
  }

  // Hit by every cache-missing server render; authenticated by the signed
  // token, and a per-IP limit would just be one shared 127.0.0.1 bucket.
  @SkipThrottle()
  @SessionPolicy('none')
  @Post('sessions/check')
  checkSession(@CurrentServiceUser() user: ServiceUser) {
    return this.sessions.check(user.sid, user.email);
  }

  @Throttle({ default: { limit: 120, ttl: 60_000 } })
  @SessionPolicy('any')
  @Post('sessions/end')
  endSession(@CurrentServiceUser() user: ServiceUser) {
    return this.sessions.end(user.email, user.sid);
  }

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Get('sessions')
  listSessions(@CurrentServiceUser() user: ServiceUser) {
    return this.sessions.list(user.email, user.sid);
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('sessions/revoke-others')
  async revokeOtherSessions(
    @CurrentServiceUser() user: ServiceUser,
    @Req() request: Request,
  ) {
    const result = await this.sessions.revokeOthers(user.email, user.sid);
    if (result.revoked > 0) {
      await this.activity.record(
        user.email,
        'sessions_revoked',
        requestMeta(request),
        `${result.revoked} other session(s) signed out`,
      );
    }
    return result;
  }

  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Delete('sessions/:id')
  async revokeSession(
    @CurrentServiceUser() user: ServiceUser,
    @Param('id') id: string,
    @Req() request: Request,
  ) {
    const result = await this.sessions.revoke(user.email, id);
    await this.activity.record(
      user.email,
      'session_revoked',
      requestMeta(request),
    );
    return result;
  }

  // ---- security activity ("Riwayat Keamanan") -----------------------------

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Get('activity')
  listActivity(
    @CurrentServiceUser() user: ServiceUser,
    @Query('limit') limit?: string,
  ) {
    const parsed = Number(limit);
    return this.activity.list(
      user.email,
      Number.isInteger(parsed) && parsed > 0 ? parsed : 20,
    );
  }

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Get('activity/suspicious')
  listSuspiciousActivity(@CurrentServiceUser() user: ServiceUser) {
    return this.activity.listRecentSuspicious(user.email);
  }

  // ---- settings & preferences -------------------------------------------

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Get('settings')
  getSettings(@CurrentServiceUser() user: ServiceUser) {
    return this.settings.getSettings(user.email, user.sid);
  }

  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Patch('preferences')
  updatePreferences(
    @CurrentServiceUser() user: ServiceUser,
    @Body() dto: UpdatePreferencesDto,
    @Req() request: Request,
  ) {
    return this.settings.updatePreferences(
      user.email,
      dto,
      requestMeta(request),
    );
  }

  // ---- MFA: email OTP ------------------------------------------------------

  // The per-IP limits on the MFA prompt endpoints are deliberately loose (NAT:
  // many students, one IP). The real limits are per session — 5 wrong guesses,
  // 5 sends, a 60-second resend cooldown — and can't be shared or dodged.
  @Throttle({ default: { limit: 40, ttl: 5 * 60_000 } })
  @SessionPolicy('any')
  @Post('mfa/otp/send')
  sendOtp(@CurrentServiceUser() user: ServiceUser) {
    return this.mfa.sendOtp(user.sid, user.email);
  }

  @Throttle({ default: { limit: 80, ttl: 5 * 60_000 } })
  @SessionPolicy('any')
  @Post('mfa/otp/verify')
  verifyOtp(
    @CurrentServiceUser() user: ServiceUser,
    @Body() dto: VerifyOtpDto,
    @Req() request: Request,
  ) {
    return this.mfa.verifyOtp(
      user.sid,
      user.email,
      dto.code,
      requestMeta(request),
    );
  }

  // ---- MFA: passkeys -------------------------------------------------------

  @Throttle({ default: { limit: 80, ttl: 5 * 60_000 } })
  @SessionPolicy('any')
  @Post('mfa/passkey/authentication-options')
  passkeyAuthenticationOptions(@CurrentServiceUser() user: ServiceUser) {
    return this.mfa.passkeyAuthenticationOptions(user.sid, user.email);
  }

  @Throttle({ default: { limit: 80, ttl: 5 * 60_000 } })
  @SessionPolicy('any')
  @Post('mfa/passkey/authentication-verify')
  passkeyAuthenticationVerify(
    @CurrentServiceUser() user: ServiceUser,
    @Body() dto: WebAuthnResponseDto,
    @Req() request: Request,
  ) {
    return this.mfa.passkeyAuthenticationVerify(
      user.sid,
      user.email,
      dto.response,
      requestMeta(request),
    );
  }

  @Throttle({ default: { limit: 10, ttl: 5 * 60_000 } })
  @Post('mfa/passkey/registration-options')
  passkeyRegistrationOptions(@CurrentServiceUser() user: ServiceUser) {
    return this.mfa.passkeyRegistrationOptions(user.sid, user.email);
  }

  @Throttle({ default: { limit: 10, ttl: 5 * 60_000 } })
  @Post('mfa/passkey/registration-verify')
  passkeyRegistrationVerify(
    @CurrentServiceUser() user: ServiceUser,
    @Body() dto: WebAuthnResponseDto,
    @Req() request: Request,
  ) {
    return this.mfa.passkeyRegistrationVerify(
      user.sid,
      user.email,
      dto.response,
      dto.deviceName,
      requestMeta(request),
    );
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Delete('mfa/passkeys/:id')
  deletePasskey(
    @CurrentServiceUser() user: ServiceUser,
    @Param('id') id: string,
    @Req() request: Request,
  ) {
    return this.mfa.deletePasskey(
      user.sid,
      user.email,
      id,
      requestMeta(request),
    );
  }

  // ---- MFA: authenticator app (TOTP) --------------------------------------

  @Throttle({ default: { limit: 10, ttl: 5 * 60_000 } })
  @Post('mfa/totp/setup')
  totpSetup(@CurrentServiceUser() user: ServiceUser) {
    return this.mfa.totpSetup(user.sid, user.email);
  }

  @Throttle({ default: { limit: 10, ttl: 5 * 60_000 } })
  @Post('mfa/totp/confirm')
  totpConfirm(
    @CurrentServiceUser() user: ServiceUser,
    @Body() dto: ConfirmTotpDto,
    @Req() request: Request,
  ) {
    return this.mfa.totpConfirm(
      user.sid,
      user.email,
      dto.secret,
      dto.code,
      requestMeta(request),
    );
  }

  @Throttle({ default: { limit: 80, ttl: 5 * 60_000 } })
  @SessionPolicy('any')
  @Post('mfa/totp/verify')
  verifyTotpCode(
    @CurrentServiceUser() user: ServiceUser,
    @Body() dto: VerifyOtpDto,
    @Req() request: Request,
  ) {
    return this.mfa.verifyTotpCode(
      user.sid,
      user.email,
      dto.code,
      requestMeta(request),
    );
  }

  // ---- MFA: recovery codes -------------------------------------------------

  // Same per-IP flood guard as mfa/totp/verify; the real limit is the
  // per-session attempt counter shared with the other code checks.
  @Throttle({ default: { limit: 80, ttl: 5 * 60_000 } })
  @SessionPolicy('any')
  @Post('mfa/recovery/verify')
  verifyRecoveryCode(
    @CurrentServiceUser() user: ServiceUser,
    @Body() dto: RecoveryCodeDto,
    @Req() request: Request,
  ) {
    return this.mfa.verifyRecoveryCode(
      user.sid,
      user.email,
      dto.code,
      requestMeta(request),
    );
  }

  // Needs a live session and the full step-up (both halves), checked inside.
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('mfa/recovery-codes/regenerate')
  regenerateRecoveryCodes(
    @CurrentServiceUser() user: ServiceUser,
    @Req() request: Request,
  ) {
    return this.mfa.regenerateRecoveryCodes(
      user.sid,
      user.email,
      requestMeta(request),
    );
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Delete('mfa/totp')
  totpReset(@CurrentServiceUser() user: ServiceUser, @Req() request: Request) {
    return this.mfa.totpReset(user.sid, user.email, requestMeta(request));
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Put('mfa/method')
  setMfaMethod(
    @CurrentServiceUser() user: ServiceUser,
    @Body() dto: SetMfaMethodDto,
    @Req() request: Request,
  ) {
    return this.mfa.setMethod(
      user.sid,
      user.email,
      dto.method,
      requestMeta(request),
    );
  }

  // ---- passphrase: the first half of every MFA change -----------------------

  // The real limit on wrong guesses is per session (5, then the session is
  // revoked); this is only a flood guard around the Argon2 work.
  @Throttle({ default: { limit: 40, ttl: 5 * 60_000 } })
  @Post('step-up/passphrase')
  verifyPassphraseStepUp(
    @CurrentServiceUser() user: ServiceUser,
    @Body() dto: PassphraseDto,
    @Req() request: Request,
  ) {
    return this.passphrase.verifyStepUp(
      user.sid,
      user.email,
      dto.passphrase,
      requestMeta(request),
    );
  }

  @Throttle({ default: { limit: 10, ttl: 5 * 60_000 } })
  @Put('passphrase')
  setPassphrase(
    @CurrentServiceUser() user: ServiceUser,
    @Body() dto: PassphraseDto,
    @Req() request: Request,
  ) {
    return this.passphrase.setPassphrase(
      user.sid,
      user.email,
      dto,
      requestMeta(request),
    );
  }

  // Sends share the session's resend cooldown and 5-send cap with the MFA
  // email code; the per-IP limit is a loose flood guard (campus NAT).
  @Throttle({ default: { limit: 40, ttl: 5 * 60_000 } })
  @Post('passphrase/reset/send')
  startPassphraseReset(@CurrentServiceUser() user: ServiceUser) {
    return this.passphrase.startReset(user.sid, user.email);
  }

  @Throttle({ default: { limit: 40, ttl: 5 * 60_000 } })
  @Post('passphrase/reset/complete')
  completePassphraseReset(
    @CurrentServiceUser() user: ServiceUser,
    @Body() dto: CompletePassphraseResetDto,
    @Req() request: Request,
  ) {
    return this.passphrase.completeReset(
      user.sid,
      user.email,
      dto,
      requestMeta(request),
    );
  }

  // ---- account deletion -------------------------------------

  @Throttle({ default: { limit: 3, ttl: 60 * 60_000 } })
  @Post('deletion-request')
  requestDeletion(
    @CurrentServiceUser() user: ServiceUser,
    @Body() dto: RequestAccountDeletionDto,
    @Req() request: Request,
  ) {
    return this.settings.requestDeletion(
      user.email,
      dto.reason,
      requestMeta(request),
    );
  }

  @Throttle({ default: { limit: 10, ttl: 60 * 60_000 } })
  @Delete('deletion-request')
  cancelDeletion(
    @CurrentServiceUser() user: ServiceUser,
    @Req() request: Request,
  ) {
    return this.settings.cancelDeletion(user.email, requestMeta(request));
  }
}

// Owner-only, behind the same JWT guard as every other admin endpoint.
@UseGuards(JwtAuthGuard)
@Controller('user-account/admin')
export class UserAccountAdminController {
  constructor(
    private readonly mfa: UserMfaService,
    private readonly settings: UserSettingsService,
  ) {}

  @Get('deletion-requests')
  listDeletionRequests(@Query('status') status?: string) {
    return this.settings.listDeletionRequests(status);
  }

  @Post('deletion-requests/:id/process')
  processDeletionRequest(@Param('id') id: string) {
    return this.settings.markDeletionProcessed(id);
  }

  // Lets the admin panel show what it's about to reset (method, passkey
  // count) before the confirm dialog, and confirm the outcome after.
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Get('mfa-state')
  getMfaState(@Query('email') email: string) {
    return this.mfa.getState((email || '').trim().toLowerCase());
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('mfa-reset')
  resetMfa(@Body() dto: AdminResetMfaDto) {
    return this.mfa.adminReset(dto.email.trim().toLowerCase());
  }
}
