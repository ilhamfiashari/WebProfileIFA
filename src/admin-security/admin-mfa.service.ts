import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { AdminSession } from '@prisma/client';
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from '@simplewebauthn/server';
import type {
  AuthenticationResponseJSON,
  RegistrationResponseJSON,
} from '@simplewebauthn/server';
import { createHash, createHmac, randomInt, timingSafeEqual } from 'crypto';
import QRCode from 'qrcode';
import { decryptSecret, encryptSecret } from '../common/secret-crypto';
import { generateTotpSecret, totpUri, verifyTotp } from '../common/totp';
import { PrismaService } from '../prisma/prisma.service';
import { UserAccountMailer } from '../user-account/user-account-mailer';
import {
  MAX_PASSKEYS_PER_ACCOUNT,
  OTP_LENGTH,
  OTP_MAX_ATTEMPTS,
  OTP_MAX_SENDS_PER_SESSION,
  OTP_RESEND_COOLDOWN_MS,
  OTP_TTL_MS,
  STEP_UP_MS,
  TOTP_ISSUER,
  TOTP_SECRET_PURPOSE,
  TOTP_WINDOW_STEPS,
  WEBAUTHN_CHALLENGE_TTL_MS,
  type MfaMethod,
} from '../user-account/user-account.constants';
import { getServiceSecret } from '../user-account/user-service.guard';
import { maskEmail } from '../user-account/user-mfa.service';
import { getWebAuthnConfig } from '../user-account/webauthn.config';
import { AdminActivityService } from './admin-activity.service';
import { getAdminMfaMethod } from './admin-mfa-state';
import { AdminSessionsService } from './admin-sessions.service';
import type { RequestMeta } from './admin-security.constants';

export type AdminMfaPurpose = 'login' | 'step_up';

function parseTransports(value: string | null): string[] | undefined {
  if (!value) return undefined;
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string')
      : undefined;
  } catch {
    return undefined;
  }
}

function tooManyRequests(message: string, extra: object = {}) {
  return new HttpException({ message, ...extra }, HttpStatus.TOO_MANY_REQUESTS);
}

@Injectable()
export class AdminMfaService {
  private readonly logger = new Logger(AdminMfaService.name);

  constructor(
    private prisma: PrismaService,
    private sessions: AdminSessionsService,
    private activity: AdminActivityService,
    private mailer: UserAccountMailer,
  ) {}

  // ---- shared plumbing -------------------------------------------------

  private adminEmail(): string {
    const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    if (!email) {
      throw new ServiceUnavailableException(
        'Admin email is not configured on the server.',
      );
    }
    return email;
  }

  private async requireVerifiableSession(
    sid: string | undefined,
    adminId: string,
  ): Promise<{ session: AdminSession; purpose: AdminMfaPurpose }> {
    const { session, state } = await this.sessions.findSession(sid, adminId);
    if (!session || state === 'invalid') {
      throw new ForbiddenException(
        'Session is no longer valid. Sign in again.',
      );
    }
    return { session, purpose: state === 'mfa_pending' ? 'login' : 'step_up' };
  }

  private async requireActiveSession(
    sid: string | undefined,
    adminId: string,
  ): Promise<AdminSession> {
    const { session, state } = await this.sessions.findSession(sid, adminId);
    if (!session || state !== 'active') {
      throw new ForbiddenException(
        'Session is no longer valid. Sign in again.',
      );
    }
    return session;
  }

  private async requireMethod(adminId: string, expected: MfaMethod) {
    const current = await getAdminMfaMethod(this.prisma, adminId);
    if (current !== expected) {
      throw new BadRequestException('This verification method is not enabled.');
    }
  }

  private requireStepUp(session: AdminSession) {
    if (!session.stepUpUntil || session.stepUpUntil.getTime() <= Date.now()) {
      throw new ForbiddenException({
        message: 'Verify again to change this setting.',
        code: 'STEP_UP_REQUIRED',
      });
    }
  }

  private async markVerified(session: AdminSession, purpose: AdminMfaPurpose) {
    const now = Date.now();
    await this.prisma.adminSession.update({
      where: { id: session.id },
      data: {
        ...(purpose === 'login'
          ? { mfaVerifiedAt: new Date(now), lastSeenAt: new Date(now) }
          : { stepUpUntil: new Date(now + STEP_UP_MS) }),
        otpHash: null,
        otpExpiresAt: null,
        otpAttempts: 0,
        webauthnChallenge: null,
        webauthnChallengeExpiresAt: null,
      },
    });
  }

  private otpDigest(sid: string, code: string): Buffer {
    return createHmac('sha256', getServiceSecret())
      .update(`admin:${sid}:${code}`)
      .digest();
  }

  private async storeChallenge(sessionId: string, challenge: string) {
    await this.prisma.adminSession.update({
      where: { id: sessionId },
      data: {
        webauthnChallenge: challenge,
        webauthnChallengeExpiresAt: new Date(
          Date.now() + WEBAUTHN_CHALLENGE_TTL_MS,
        ),
      },
    });
  }

  private async claimChallenge(session: AdminSession): Promise<string> {
    const challenge = session.webauthnChallenge;
    if (
      !challenge ||
      !session.webauthnChallengeExpiresAt ||
      session.webauthnChallengeExpiresAt.getTime() <= Date.now()
    ) {
      throw new BadRequestException('Verification request expired. Try again.');
    }
    const claimed = await this.prisma.adminSession.updateMany({
      where: { id: session.id, webauthnChallenge: challenge },
      data: { webauthnChallenge: null, webauthnChallengeExpiresAt: null },
    });
    if (claimed.count !== 1) {
      throw new BadRequestException('Verification request expired. Try again.');
    }
    return challenge;
  }

  // ---- state ------------------------------------------------------------

  async getState(adminId: string) {
    const [method, passkeys, admin] = await Promise.all([
      getAdminMfaMethod(this.prisma, adminId),
      this.prisma.adminPasskey.findMany({
        where: { adminId },
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.adminUser.findUnique({
        where: { id: adminId },
        select: { totpSecret: true },
      }),
    ]);
    const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    return {
      method,
      maskedEmail: email ? maskEmail(email) : null,
      passkeys: passkeys.map((passkey) => ({
        id: passkey.id,
        deviceName: passkey.deviceName,
        createdAt: passkey.createdAt,
        lastUsedAt: passkey.lastUsedAt,
      })),
      totpEnabled: admin?.totpSecret != null,
    };
  }

  /** What the MFA prompt needs to know about the login it is completing. */
  async challengeInfo(sid: string | undefined, adminId: string) {
    const { session, state } = await this.sessions.findSession(sid, adminId);
    if (!session || state === 'invalid') {
      throw new ForbiddenException(
        'Session is no longer valid. Sign in again.',
      );
    }
    return {
      state,
      method: await getAdminMfaMethod(this.prisma, adminId),
      maskedEmail: maskEmail(this.adminEmail()),
    };
  }

  // ---- email OTP ----------------------------------------------------------

  async sendOtp(sid: string | undefined, adminId: string) {
    const { session, purpose } = await this.requireVerifiableSession(
      sid,
      adminId,
    );
    await this.requireMethod(adminId, 'email_otp');
    const email = this.adminEmail();

    const now = Date.now();
    if (
      session.otpLastSentAt &&
      now - session.otpLastSentAt.getTime() < OTP_RESEND_COOLDOWN_MS
    ) {
      const wait = Math.ceil(
        (OTP_RESEND_COOLDOWN_MS - (now - session.otpLastSentAt.getTime())) /
          1000,
      );
      throw tooManyRequests(`Wait ${wait}s before requesting another code.`, {
        retryAfterSeconds: wait,
      });
    }
    if (session.otpSendCount >= OTP_MAX_SENDS_PER_SESSION) {
      throw tooManyRequests('Code limit reached. Sign in again.');
    }

    const code = randomInt(0, 10 ** OTP_LENGTH)
      .toString()
      .padStart(OTP_LENGTH, '0');
    await this.prisma.adminSession.update({
      where: { id: session.id },
      data: {
        otpHash: this.otpDigest(session.id, code).toString('hex'),
        otpExpiresAt: new Date(now + OTP_TTL_MS),
        otpAttempts: 0,
        otpSendCount: { increment: 1 },
        otpLastSentAt: new Date(now),
      },
    });

    try {
      await this.mailer.sendVerificationCode(email, code, purpose, 'admin');
    } catch (error) {
      this.logger.error(
        `Failed to send admin verification code: ${(error as Error).message}`,
      );
      await this.prisma.adminSession.update({
        where: { id: session.id },
        data: { otpHash: null, otpExpiresAt: null },
      });
      throw new ServiceUnavailableException(
        'Could not send the code. Try again shortly.',
      );
    }

    return {
      sentTo: maskEmail(email),
      resendAfterSeconds: OTP_RESEND_COOLDOWN_MS / 1000,
    };
  }

  async verifyOtp(
    sid: string | undefined,
    adminId: string,
    code: string,
    meta: RequestMeta,
  ) {
    const { session, purpose } = await this.requireVerifiableSession(
      sid,
      adminId,
    );
    await this.requireMethod(adminId, 'email_otp');

    if (
      !session.otpHash ||
      !session.otpExpiresAt ||
      session.otpExpiresAt.getTime() <= Date.now()
    ) {
      throw new BadRequestException(
        'Code is invalid or expired. Request a new one.',
      );
    }

    // Count before comparing, atomically, so parallel guesses each get their
    // own number and everything past the limit is refused uncompared.
    const { otpAttempts } = await this.prisma.adminSession.update({
      where: { id: session.id },
      data: { otpAttempts: { increment: 1 } },
      select: { otpAttempts: true },
    });
    if (otpAttempts > OTP_MAX_ATTEMPTS) {
      throw tooManyRequests('Too many attempts. Request a new code.');
    }

    const expected = Buffer.from(session.otpHash, 'hex');
    const actual = this.otpDigest(session.id, code);
    const matches =
      expected.length === actual.length && timingSafeEqual(expected, actual);

    if (!matches) {
      await this.activity.record(adminId, 'mfa_failed', meta, 'Email OTP');
      if (otpAttempts >= OTP_MAX_ATTEMPTS) {
        await this.prisma.adminSession.update({
          where: { id: session.id },
          data: { otpHash: null, otpExpiresAt: null },
        });
        throw tooManyRequests('Too many attempts. Request a new code.');
      }
      throw new BadRequestException(
        `Incorrect code. Attempts left: ${OTP_MAX_ATTEMPTS - otpAttempts}.`,
      );
    }

    await this.markVerified(session, purpose);
    if (purpose === 'login') {
      await this.activity.record(adminId, 'login_success', meta, 'Email OTP');
    }
    return { purpose };
  }

  // ---- passkey: sign-in / step-up ---------------------------------------

  async passkeyAuthenticationOptions(sid: string | undefined, adminId: string) {
    const { session } = await this.requireVerifiableSession(sid, adminId);
    await this.requireMethod(adminId, 'passkey');

    const passkeys = await this.prisma.adminPasskey.findMany({
      where: { adminId },
    });
    const config = getWebAuthnConfig();
    const options = await generateAuthenticationOptions({
      rpID: config.rpID,
      allowCredentials: passkeys.map((passkey) => ({
        id: passkey.credentialId,
        transports: parseTransports(passkey.transports) as never,
      })),
      userVerification: 'required',
      timeout: 60_000,
    });
    await this.storeChallenge(session.id, options.challenge);
    return options;
  }

  async passkeyAuthenticationVerify(
    sid: string | undefined,
    adminId: string,
    response: Record<string, unknown>,
    meta: RequestMeta,
  ) {
    const { session, purpose } = await this.requireVerifiableSession(
      sid,
      adminId,
    );
    await this.requireMethod(adminId, 'passkey');
    const challenge = await this.claimChallenge(session);

    const credentialId = typeof response.id === 'string' ? response.id : '';
    const passkey = await this.prisma.adminPasskey.findFirst({
      where: { credentialId, adminId },
    });
    if (!passkey) {
      await this.activity.record(
        adminId,
        'mfa_failed',
        meta,
        'Unknown passkey',
      );
      throw new BadRequestException('Passkey not recognised.');
    }

    const config = getWebAuthnConfig();
    let verified = false;
    let newCounter = passkey.counter;
    try {
      const result = await verifyAuthenticationResponse({
        response: response as unknown as AuthenticationResponseJSON,
        expectedChallenge: challenge,
        expectedOrigin: config.origin,
        expectedRPID: config.rpID,
        credential: {
          id: passkey.credentialId,
          publicKey: new Uint8Array(
            Buffer.from(passkey.publicKey, 'base64url'),
          ),
          counter: passkey.counter,
          transports: parseTransports(passkey.transports),
        },
        requireUserVerification: true,
      });
      verified = result.verified;
      newCounter = result.authenticationInfo.newCounter;
    } catch (error) {
      this.logger.warn(
        `Admin passkey assertion rejected: ${(error as Error).message}`,
      );
    }
    if (!verified) {
      await this.activity.record(adminId, 'mfa_failed', meta, 'Passkey');
      throw new BadRequestException('Passkey verification failed.');
    }

    await this.prisma.adminPasskey.update({
      where: { id: passkey.id },
      data: { counter: newCounter, lastUsedAt: new Date() },
    });
    await this.markVerified(session, purpose);
    if (purpose === 'login') {
      await this.activity.record(adminId, 'login_success', meta, 'Passkey');
    }
    return { purpose };
  }

  // ---- passkey: registration --------------------------------------------

  async passkeyRegistrationOptions(sid: string | undefined, adminId: string) {
    const session = await this.requireActiveSession(sid, adminId);
    if ((await getAdminMfaMethod(this.prisma, adminId)) !== 'none') {
      this.requireStepUp(session);
    }

    const [admin, existing] = await Promise.all([
      this.prisma.adminUser.findUniqueOrThrow({ where: { id: adminId } }),
      this.prisma.adminPasskey.findMany({ where: { adminId } }),
    ]);
    if (existing.length >= MAX_PASSKEYS_PER_ACCOUNT) {
      throw new BadRequestException('Passkey limit reached.');
    }

    const config = getWebAuthnConfig();
    const options = await generateRegistrationOptions({
      rpName: config.rpName,
      rpID: config.rpID,
      userName: admin.username,
      userDisplayName: admin.username,
      userID: new Uint8Array(
        createHash('sha256').update(`admin:${adminId}`).digest(),
      ),
      attestationType: 'none',
      excludeCredentials: existing.map((passkey) => ({
        id: passkey.credentialId,
        transports: parseTransports(passkey.transports) as never,
      })),
      authenticatorSelection: {
        residentKey: 'preferred',
        userVerification: 'required',
      },
      timeout: 60_000,
    });
    await this.storeChallenge(session.id, options.challenge);
    return options;
  }

  async passkeyRegistrationVerify(
    sid: string | undefined,
    adminId: string,
    response: Record<string, unknown>,
    deviceName: string | undefined,
    meta: RequestMeta,
  ) {
    const session = await this.requireActiveSession(sid, adminId);
    if ((await getAdminMfaMethod(this.prisma, adminId)) !== 'none') {
      this.requireStepUp(session);
    }
    const challenge = await this.claimChallenge(session);

    const config = getWebAuthnConfig();
    let credential: {
      id: string;
      publicKey: Uint8Array;
      counter: number;
      transports?: string[];
    } | null = null;
    try {
      const result = await verifyRegistrationResponse({
        response: response as unknown as RegistrationResponseJSON,
        expectedChallenge: challenge,
        expectedOrigin: config.origin,
        expectedRPID: config.rpID,
        requireUserVerification: true,
      });
      if (result.verified) credential = result.registrationInfo.credential;
    } catch (error) {
      this.logger.warn(
        `Admin passkey registration rejected: ${(error as Error).message}`,
      );
    }
    if (!credential) {
      throw new BadRequestException(
        'Passkey registration could not be verified.',
      );
    }

    const count = await this.prisma.adminPasskey.count({ where: { adminId } });
    if (count >= MAX_PASSKEYS_PER_ACCOUNT) {
      throw new BadRequestException('Passkey limit reached.');
    }

    try {
      await this.prisma.adminPasskey.create({
        data: {
          adminId,
          credentialId: credential.id,
          publicKey: Buffer.from(credential.publicKey).toString('base64url'),
          counter: credential.counter,
          transports: credential.transports?.length
            ? JSON.stringify(credential.transports)
            : null,
          deviceName: deviceName?.trim().slice(0, 60) || `Passkey ${count + 1}`,
        },
      });
    } catch {
      throw new BadRequestException('This passkey is already registered.');
    }
    await this.activity.record(adminId, 'passkey_added', meta);
    return this.getState(adminId);
  }

  async deletePasskey(
    sid: string | undefined,
    adminId: string,
    id: string,
    meta: RequestMeta,
  ) {
    const session = await this.requireActiveSession(sid, adminId);
    const current = await getAdminMfaMethod(this.prisma, adminId);
    if (current !== 'none') this.requireStepUp(session);

    const count = await this.prisma.adminPasskey.count({ where: { adminId } });
    if (current === 'passkey' && count <= 1) {
      throw new BadRequestException(
        'This is the last passkey. Switch method or turn MFA off first.',
      );
    }
    const result = await this.prisma.adminPasskey.deleteMany({
      where: { id, adminId },
    });
    if (result.count === 0) {
      throw new NotFoundException('Passkey not found.');
    }
    await this.activity.record(adminId, 'passkey_removed', meta);
    return this.getState(adminId);
  }

  // ---- TOTP: "Aplikasi Authenticator" ------------------------------------

  /** A fresh secret + QR code to scan. Not persisted yet — totpConfirm is
   * what proves the device actually scanned it (a valid code for it). */
  async totpSetup(sid: string | undefined, adminId: string) {
    const session = await this.requireActiveSession(sid, adminId);
    if ((await getAdminMfaMethod(this.prisma, adminId)) !== 'none') {
      this.requireStepUp(session);
    }

    const admin = await this.prisma.adminUser.findUniqueOrThrow({
      where: { id: adminId },
    });
    const secret = generateTotpSecret();
    const otpauthUri = totpUri(secret, admin.username, TOTP_ISSUER);
    const qrDataUrl = await QRCode.toDataURL(otpauthUri, {
      errorCorrectionLevel: 'M',
      margin: 1,
      width: 240,
    });
    return { secret, otpauthUri, qrDataUrl };
  }

  async totpConfirm(
    sid: string | undefined,
    adminId: string,
    secret: string,
    code: string,
    meta: RequestMeta,
  ) {
    const session = await this.requireActiveSession(sid, adminId);
    if ((await getAdminMfaMethod(this.prisma, adminId)) !== 'none') {
      this.requireStepUp(session);
    }

    const matchedStep = verifyTotp(secret, code, { window: TOTP_WINDOW_STEPS });
    if (matchedStep === null) {
      throw new BadRequestException('Incorrect or expired code.');
    }

    await this.prisma.adminUser.update({
      where: { id: adminId },
      data: {
        totpSecret: encryptSecret(secret, TOTP_SECRET_PURPOSE),
        totpLastUsedStep: matchedStep,
      },
    });
    await this.activity.record(adminId, 'totp_enabled', meta);
    return this.getState(adminId);
  }

  /** Clears the stored secret so the account can be re-enrolled (lost
   * device). Refused while totp is the active method — switch away first,
   * same as the last-passkey rule above. */
  async totpReset(sid: string | undefined, adminId: string, meta: RequestMeta) {
    const session = await this.requireActiveSession(sid, adminId);
    const current = await getAdminMfaMethod(this.prisma, adminId);
    if (current === 'totp') {
      throw new BadRequestException(
        'Switch method or turn MFA off before resetting the authenticator app.',
      );
    }
    if (current !== 'none') this.requireStepUp(session);

    const result = await this.prisma.adminUser.updateMany({
      where: { id: adminId, totpSecret: { not: null } },
      data: { totpSecret: null, totpLastUsedStep: null },
    });
    if (result.count === 0) {
      throw new NotFoundException('Authenticator app is not set up.');
    }
    await this.activity.record(adminId, 'totp_reset', meta);
    return this.getState(adminId);
  }

  /** The login/step-up check — parallel to verifyOtp, but there is nothing
   * to "send": the code is already on the device. */
  async verifyTotpCode(
    sid: string | undefined,
    adminId: string,
    code: string,
    meta: RequestMeta,
  ) {
    const { session, purpose } = await this.requireVerifiableSession(
      sid,
      adminId,
    );
    await this.requireMethod(adminId, 'totp');

    // Count before comparing, atomically: a 6-digit code is only a
    // 1-in-a-million guess, small enough that unlimited guessing matters.
    const { otpAttempts } = await this.prisma.adminSession.update({
      where: { id: session.id },
      data: { otpAttempts: { increment: 1 } },
      select: { otpAttempts: true },
    });
    if (otpAttempts > OTP_MAX_ATTEMPTS) {
      throw tooManyRequests('Too many attempts. Sign in again.');
    }

    const admin = await this.prisma.adminUser.findUnique({
      where: { id: adminId },
    });
    const secret = admin?.totpSecret
      ? decryptSecret(admin.totpSecret, TOTP_SECRET_PURPOSE)
      : null;
    const matchedStep = secret
      ? verifyTotp(secret, code, { window: TOTP_WINDOW_STEPS })
      : null;

    if (matchedStep === null) {
      await this.activity.record(
        adminId,
        'mfa_failed',
        meta,
        'Authenticator App',
      );
      throw new BadRequestException(
        `Incorrect code. Attempts left: ${OTP_MAX_ATTEMPTS - otpAttempts}.`,
      );
    }

    // Atomically claim this time-step, so the same code can't be replayed —
    // by this session or a concurrent one — within its own validity window.
    const claimed = await this.prisma.adminUser.updateMany({
      where: {
        id: adminId,
        OR: [
          { totpLastUsedStep: null },
          { totpLastUsedStep: { lt: matchedStep } },
        ],
      },
      data: { totpLastUsedStep: matchedStep },
    });
    if (claimed.count === 0) {
      await this.activity.record(
        adminId,
        'mfa_failed',
        meta,
        'Authenticator App (replay)',
      );
      throw new BadRequestException(
        'This code was already used. Wait for the next one.',
      );
    }

    await this.markVerified(session, purpose);
    if (purpose === 'login') {
      await this.activity.record(
        adminId,
        'login_success',
        meta,
        'Authenticator App',
      );
    }
    return { purpose };
  }

  // ---- method selection ---------------------------------------------------

  async setMethod(
    sid: string | undefined,
    adminId: string,
    method: MfaMethod,
    meta: RequestMeta,
  ) {
    const session = await this.requireActiveSession(sid, adminId);
    const current = await getAdminMfaMethod(this.prisma, adminId);
    if (method === current) return this.getState(adminId);

    // Leaving an enabled method needs proof of the current one, or a
    // hijacked session could simply switch the second factor off.
    if (current !== 'none') this.requireStepUp(session);

    if (method === 'email_otp') this.adminEmail();
    if (method === 'passkey') {
      const count = await this.prisma.adminPasskey.count({
        where: { adminId },
      });
      if (count === 0) {
        throw new BadRequestException('Register a passkey first.');
      }
    }
    if (method === 'totp') {
      const admin = await this.prisma.adminUser.findUnique({
        where: { id: adminId },
        select: { totpSecret: true },
      });
      if (!admin?.totpSecret) {
        throw new BadRequestException('Set up the authenticator app first.');
      }
    }

    await this.prisma.adminUser.update({
      where: { id: adminId },
      data: { mfaMethod: method },
    });
    await this.activity.record(
      adminId,
      'mfa_method_changed',
      meta,
      `${current} → ${method}`,
    );
    return this.getState(adminId);
  }
}
