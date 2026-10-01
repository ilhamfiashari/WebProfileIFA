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
import type { UserSession } from '@prisma/client';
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
import { normalizeLocale } from '../common/i18n';
import { decryptSecret, encryptSecret } from '../common/secret-crypto';
import { generateTotpSecret, totpUri, verifyTotp } from '../common/totp';
import { PrismaService } from '../prisma/prisma.service';
import { getEffectiveMfaMethod, isAdminEmail } from './mfa-state';
import { UserAccountMailer } from './user-account-mailer';
import { UserActivityService } from './user-activity.service';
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
  type RequestMeta,
} from './user-account.constants';
import { getServiceSecret } from './user-service.guard';
import { UserSessionsService } from './user-sessions.service';
import { getWebAuthnConfig } from './webauthn.config';

export type MfaPurpose = 'login' | 'step_up';

export function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!domain) return '***';
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}${'*'.repeat(Math.max(local.length - visible.length, 3))}@${domain}`;
}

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
export class UserMfaService {
  private readonly logger = new Logger(UserMfaService.name);

  constructor(
    private prisma: PrismaService,
    private sessions: UserSessionsService,
    private mailer: UserAccountMailer,
    private activity: UserActivityService,
  ) {}

  // ---- shared plumbing -------------------------------------------------

  /** OTP verification and passkey assertions are allowed both on the login
   * prompt (session still pending) and as a step-up on a live session. */
  private async requireVerifiableSession(
    sid: string | undefined,
    email: string,
  ): Promise<{ session: UserSession; purpose: MfaPurpose }> {
    const { session, state } = await this.sessions.findSession(sid, email);
    if (!session || state === 'invalid') {
      throw new ForbiddenException('Sesi tidak valid. Silakan login ulang.');
    }
    return { session, purpose: state === 'mfa_pending' ? 'login' : 'step_up' };
  }

  private async requireActiveSession(
    sid: string | undefined,
    email: string,
  ): Promise<UserSession> {
    const { session, state } = await this.sessions.findSession(sid, email);
    if (!session || state !== 'active') {
      throw new ForbiddenException('Sesi tidak valid. Silakan login ulang.');
    }
    return session;
  }

  private async requireMethod(email: string, expected: MfaMethod) {
    const current = await getEffectiveMfaMethod(this.prisma, email);
    if (current !== expected) {
      throw new BadRequestException('Metode verifikasi ini tidak aktif.');
    }
  }

  private requireStepUp(session: UserSession) {
    if (!session.stepUpUntil || session.stepUpUntil.getTime() <= Date.now()) {
      throw new ForbiddenException({
        message: 'Verifikasi ulang diperlukan untuk mengubah pengaturan ini.',
        code: 'STEP_UP_REQUIRED',
      });
    }
  }

  private assertMfaAvailable(email: string) {
    if (isAdminEmail(email)) {
      throw new ForbiddenException(
        'MFA tidak tersedia untuk akun pemilik situs.',
      );
    }
  }

  private async markVerified(session: UserSession, purpose: MfaPurpose) {
    const now = Date.now();
    await this.prisma.userSession.update({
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
      .update(`${sid}:${code}`)
      .digest();
  }

  private async storeChallenge(sessionId: string, challenge: string) {
    await this.prisma.userSession.update({
      where: { id: sessionId },
      data: {
        webauthnChallenge: challenge,
        webauthnChallengeExpiresAt: new Date(
          Date.now() + WEBAUTHN_CHALLENGE_TTL_MS,
        ),
      },
    });
  }

  /** Single-use: claiming clears it atomically, so a captured response can't
   * be replayed and two racing requests can't both spend the same challenge. */
  private async claimChallenge(session: UserSession): Promise<string> {
    const challenge = session.webauthnChallenge;
    if (
      !challenge ||
      !session.webauthnChallengeExpiresAt ||
      session.webauthnChallengeExpiresAt.getTime() <= Date.now()
    ) {
      throw new BadRequestException(
        'Permintaan verifikasi kedaluwarsa. Coba lagi.',
      );
    }
    const claimed = await this.prisma.userSession.updateMany({
      where: { id: session.id, webauthnChallenge: challenge },
      data: { webauthnChallenge: null, webauthnChallengeExpiresAt: null },
    });
    if (claimed.count !== 1) {
      throw new BadRequestException(
        'Permintaan verifikasi kedaluwarsa. Coba lagi.',
      );
    }
    return challenge;
  }

  // ---- state ------------------------------------------------------------

  async getState(email: string) {
    const [method, passkeys, setting] = await Promise.all([
      getEffectiveMfaMethod(this.prisma, email),
      this.prisma.userPasskey.findMany({
        where: { email },
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.userSecuritySetting.findUnique({
        where: { email },
        select: { totpSecret: true },
      }),
    ]);
    return {
      method,
      available: !isAdminEmail(email),
      maskedEmail: maskEmail(email),
      passkeys: passkeys.map((passkey) => ({
        id: passkey.id,
        deviceName: passkey.deviceName,
        createdAt: passkey.createdAt,
        lastUsedAt: passkey.lastUsedAt,
      })),
      totpEnabled: setting?.totpSecret != null,
    };
  }

  // ---- email OTP ----------------------------------------------------------

  async sendOtp(sid: string | undefined, email: string) {
    const { session, purpose } = await this.requireVerifiableSession(
      sid,
      email,
    );
    await this.requireMethod(email, 'email_otp');

    const now = Date.now();
    if (
      session.otpLastSentAt &&
      now - session.otpLastSentAt.getTime() < OTP_RESEND_COOLDOWN_MS
    ) {
      const wait = Math.ceil(
        (OTP_RESEND_COOLDOWN_MS - (now - session.otpLastSentAt.getTime())) /
          1000,
      );
      throw tooManyRequests(`Tunggu ${wait} detik sebelum kirim ulang kode.`, {
        retryAfterSeconds: wait,
      });
    }
    if (session.otpSendCount >= OTP_MAX_SENDS_PER_SESSION) {
      throw tooManyRequests(
        'Batas pengiriman kode tercapai. Silakan login ulang.',
      );
    }

    const code = randomInt(0, 10 ** OTP_LENGTH)
      .toString()
      .padStart(OTP_LENGTH, '0');
    await this.prisma.userSession.update({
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
      const student = await this.prisma.thesisStudent.findUnique({
        where: { email },
        select: { locale: true },
      });
      await this.mailer.sendVerificationCode(
        email,
        code,
        purpose,
        'student',
        normalizeLocale(student?.locale),
      );
    } catch (error) {
      this.logger.error(
        `Failed to send verification code: ${(error as Error).message}`,
      );
      await this.prisma.userSession.update({
        where: { id: session.id },
        data: { otpHash: null, otpExpiresAt: null },
      });
      throw new ServiceUnavailableException(
        'Gagal mengirim kode. Coba lagi beberapa saat lagi.',
      );
    }

    return {
      sentTo: maskEmail(email),
      resendAfterSeconds: OTP_RESEND_COOLDOWN_MS / 1000,
    };
  }

  async verifyOtp(
    sid: string | undefined,
    email: string,
    code: string,
    meta: RequestMeta = {},
  ) {
    const { session, purpose } = await this.requireVerifiableSession(
      sid,
      email,
    );
    await this.requireMethod(email, 'email_otp');

    if (
      !session.otpHash ||
      !session.otpExpiresAt ||
      session.otpExpiresAt.getTime() <= Date.now()
    ) {
      throw new BadRequestException(
        'Kode tidak valid atau sudah kedaluwarsa. Kirim ulang kode.',
      );
    }

    // Count the attempt *before* comparing, atomically: N parallel guesses
    // each get their own number, and everything past the limit is refused
    // without ever being compared.
    const { otpAttempts } = await this.prisma.userSession.update({
      where: { id: session.id },
      data: { otpAttempts: { increment: 1 } },
      select: { otpAttempts: true },
    });
    if (otpAttempts > OTP_MAX_ATTEMPTS) {
      throw tooManyRequests('Terlalu banyak percobaan. Kirim ulang kode.');
    }

    const expected = Buffer.from(session.otpHash, 'hex');
    const actual = this.otpDigest(session.id, code);
    const matches =
      expected.length === actual.length && timingSafeEqual(expected, actual);

    if (!matches) {
      await this.activity.record(email, 'mfa_failed', meta, 'Email OTP');
      if (otpAttempts >= OTP_MAX_ATTEMPTS) {
        await this.prisma.userSession.update({
          where: { id: session.id },
          data: { otpHash: null, otpExpiresAt: null },
        });
        throw tooManyRequests('Terlalu banyak percobaan. Kirim ulang kode.');
      }
      throw new BadRequestException(
        `Kode salah. Sisa percobaan: ${OTP_MAX_ATTEMPTS - otpAttempts}.`,
      );
    }

    await this.markVerified(session, purpose);
    if (purpose === 'login') {
      await this.activity.record(email, 'login_success', meta, 'Email OTP');
    }
    return { purpose };
  }

  // ---- passkey: sign-in / step-up ---------------------------------------

  async passkeyAuthenticationOptions(sid: string | undefined, email: string) {
    const { session } = await this.requireVerifiableSession(sid, email);
    await this.requireMethod(email, 'passkey');

    const passkeys = await this.prisma.userPasskey.findMany({
      where: { email },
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
    email: string,
    response: Record<string, unknown>,
    meta: RequestMeta = {},
  ) {
    const { session, purpose } = await this.requireVerifiableSession(
      sid,
      email,
    );
    await this.requireMethod(email, 'passkey');
    const challenge = await this.claimChallenge(session);

    const credentialId = typeof response.id === 'string' ? response.id : '';
    const passkey = await this.prisma.userPasskey.findFirst({
      where: { credentialId, email },
    });
    if (!passkey) {
      await this.activity.record(email, 'mfa_failed', meta, 'Unknown passkey');
      throw new BadRequestException('Passkey tidak dikenali.');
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
        `Passkey assertion rejected: ${(error as Error).message}`,
      );
    }
    if (!verified) {
      await this.activity.record(email, 'mfa_failed', meta, 'Passkey');
      throw new BadRequestException('Verifikasi passkey gagal.');
    }

    await this.prisma.userPasskey.update({
      where: { id: passkey.id },
      data: { counter: newCounter, lastUsedAt: new Date() },
    });
    await this.markVerified(session, purpose);
    if (purpose === 'login') {
      await this.activity.record(email, 'login_success', meta, 'Passkey');
    }
    return { purpose };
  }

  // ---- passkey: registration --------------------------------------------

  async passkeyRegistrationOptions(sid: string | undefined, email: string) {
    this.assertMfaAvailable(email);
    const session = await this.requireActiveSession(sid, email);
    // With MFA already on, adding a credential is a security change.
    if ((await getEffectiveMfaMethod(this.prisma, email)) !== 'none') {
      this.requireStepUp(session);
    }

    const existing = await this.prisma.userPasskey.findMany({
      where: { email },
    });
    if (existing.length >= MAX_PASSKEYS_PER_ACCOUNT) {
      throw new BadRequestException('Jumlah passkey sudah mencapai batas.');
    }

    const config = getWebAuthnConfig();
    const options = await generateRegistrationOptions({
      rpName: config.rpName,
      rpID: config.rpID,
      userName: email,
      userDisplayName: email,
      // A stable opaque handle, not the address itself: the authenticator
      // stores it, and it must not be personal data.
      userID: new Uint8Array(createHash('sha256').update(email).digest()),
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
    email: string,
    response: Record<string, unknown>,
    deviceName: string | undefined,
    meta: RequestMeta = {},
  ) {
    this.assertMfaAvailable(email);
    const session = await this.requireActiveSession(sid, email);
    if ((await getEffectiveMfaMethod(this.prisma, email)) !== 'none') {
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
        `Passkey registration rejected: ${(error as Error).message}`,
      );
    }
    if (!credential) {
      throw new BadRequestException('Pendaftaran passkey gagal diverifikasi.');
    }

    const count = await this.prisma.userPasskey.count({ where: { email } });
    if (count >= MAX_PASSKEYS_PER_ACCOUNT) {
      throw new BadRequestException('Jumlah passkey sudah mencapai batas.');
    }

    try {
      await this.prisma.userPasskey.create({
        data: {
          email,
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
      // credentialId is unique across accounts, so this is also what stops
      // one authenticator credential being enrolled under two emails.
      throw new BadRequestException('Passkey ini sudah terdaftar.');
    }
    await this.activity.record(email, 'passkey_added', meta);
    return this.getState(email);
  }

  async deletePasskey(
    sid: string | undefined,
    email: string,
    id: string,
    meta: RequestMeta = {},
  ) {
    const session = await this.requireActiveSession(sid, email);
    const current = await getEffectiveMfaMethod(this.prisma, email);
    if (current !== 'none') this.requireStepUp(session);

    const count = await this.prisma.userPasskey.count({ where: { email } });
    if (current === 'passkey' && count <= 1) {
      throw new BadRequestException(
        'Ini passkey terakhir. Pilih metode lain atau nonaktifkan MFA dulu.',
      );
    }
    const result = await this.prisma.userPasskey.deleteMany({
      where: { id, email },
    });
    if (result.count === 0) {
      throw new NotFoundException('Passkey tidak ditemukan.');
    }
    await this.activity.record(email, 'passkey_removed', meta);
    return this.getState(email);
  }

  // ---- TOTP: "Aplikasi Authenticator" ------------------------------------

  /** A fresh secret + QR code to scan. Not persisted yet — totpConfirm is
   * what proves the device actually scanned it (a valid code for it). */
  async totpSetup(sid: string | undefined, email: string) {
    this.assertMfaAvailable(email);
    const session = await this.requireActiveSession(sid, email);
    if ((await getEffectiveMfaMethod(this.prisma, email)) !== 'none') {
      this.requireStepUp(session);
    }

    const secret = generateTotpSecret();
    const otpauthUri = totpUri(secret, email, TOTP_ISSUER);
    const qrDataUrl = await QRCode.toDataURL(otpauthUri, {
      errorCorrectionLevel: 'M',
      margin: 1,
      width: 240,
    });
    return { secret, otpauthUri, qrDataUrl };
  }

  async totpConfirm(
    sid: string | undefined,
    email: string,
    secret: string,
    code: string,
    meta: RequestMeta = {},
  ) {
    this.assertMfaAvailable(email);
    const session = await this.requireActiveSession(sid, email);
    if ((await getEffectiveMfaMethod(this.prisma, email)) !== 'none') {
      this.requireStepUp(session);
    }

    const matchedStep = verifyTotp(secret, code, { window: TOTP_WINDOW_STEPS });
    if (matchedStep === null) {
      throw new BadRequestException('Kode salah atau sudah kedaluwarsa.');
    }

    const encrypted = encryptSecret(secret, TOTP_SECRET_PURPOSE);
    await this.prisma.userSecuritySetting.upsert({
      where: { email },
      create: { email, totpSecret: encrypted, totpLastUsedStep: matchedStep },
      update: { totpSecret: encrypted, totpLastUsedStep: matchedStep },
    });
    await this.activity.record(email, 'totp_enabled', meta);
    return this.getState(email);
  }

  /** Clears the stored secret so the account can be re-enrolled (lost
   * device). Refused while totp is the active method — switch away first,
   * same as the last-passkey rule above. */
  async totpReset(
    sid: string | undefined,
    email: string,
    meta: RequestMeta = {},
  ) {
    const session = await this.requireActiveSession(sid, email);
    const current = await getEffectiveMfaMethod(this.prisma, email);
    if (current === 'totp') {
      throw new BadRequestException(
        'Pilih metode lain atau nonaktifkan MFA dulu sebelum mengatur ulang aplikasi authenticator.',
      );
    }
    if (current !== 'none') this.requireStepUp(session);

    const result = await this.prisma.userSecuritySetting.updateMany({
      where: { email, totpSecret: { not: null } },
      data: { totpSecret: null, totpLastUsedStep: null },
    });
    if (result.count === 0) {
      throw new NotFoundException('Aplikasi authenticator belum diatur.');
    }
    await this.activity.record(email, 'totp_reset', meta);
    return this.getState(email);
  }

  /** The login/step-up check — parallel to verifyOtp, but there is nothing
   * to "send": the code is already on the device. */
  async verifyTotpCode(
    sid: string | undefined,
    email: string,
    code: string,
    meta: RequestMeta = {},
  ) {
    const { session, purpose } = await this.requireVerifiableSession(
      sid,
      email,
    );
    await this.requireMethod(email, 'totp');

    // Count the attempt before comparing, atomically: a 6-digit code is only
    // a 1-in-a-million guess, small enough that unlimited guessing matters.
    const { otpAttempts } = await this.prisma.userSession.update({
      where: { id: session.id },
      data: { otpAttempts: { increment: 1 } },
      select: { otpAttempts: true },
    });
    if (otpAttempts > OTP_MAX_ATTEMPTS) {
      throw tooManyRequests('Terlalu banyak percobaan. Login ulang.');
    }

    const setting = await this.prisma.userSecuritySetting.findUnique({
      where: { email },
    });
    const secret = setting?.totpSecret
      ? decryptSecret(setting.totpSecret, TOTP_SECRET_PURPOSE)
      : null;
    const matchedStep = secret
      ? verifyTotp(secret, code, { window: TOTP_WINDOW_STEPS })
      : null;

    if (matchedStep === null) {
      await this.activity.record(
        email,
        'mfa_failed',
        meta,
        'Authenticator App',
      );
      throw new BadRequestException(
        `Kode salah. Sisa percobaan: ${OTP_MAX_ATTEMPTS - otpAttempts}.`,
      );
    }

    // Atomically claim this time-step, so the same code can't be replayed —
    // by this session or a concurrent one — within its own validity window.
    const claimed = await this.prisma.userSecuritySetting.updateMany({
      where: {
        email,
        OR: [
          { totpLastUsedStep: null },
          { totpLastUsedStep: { lt: matchedStep } },
        ],
      },
      data: { totpLastUsedStep: matchedStep },
    });
    if (claimed.count === 0) {
      await this.activity.record(
        email,
        'mfa_failed',
        meta,
        'Authenticator App (replay)',
      );
      throw new BadRequestException(
        'Kode ini sudah dipakai. Tunggu kode berikutnya.',
      );
    }

    await this.markVerified(session, purpose);
    if (purpose === 'login') {
      await this.activity.record(
        email,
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
    email: string,
    method: MfaMethod,
    meta: RequestMeta = {},
  ) {
    if (method !== 'none') this.assertMfaAvailable(email);
    const session = await this.requireActiveSession(sid, email);
    const current = await getEffectiveMfaMethod(this.prisma, email);
    if (method === current) return this.getState(email);

    // Moving away from an enabled method (switching or turning it off) needs
    // proof of the *current* method — otherwise a hijacked cookie could
    // simply disable the second factor that exists to stop it.
    if (current !== 'none') this.requireStepUp(session);

    if (method === 'passkey') {
      const count = await this.prisma.userPasskey.count({ where: { email } });
      if (count === 0) {
        throw new BadRequestException('Daftarkan passkey terlebih dulu.');
      }
    }
    if (method === 'totp') {
      const setting = await this.prisma.userSecuritySetting.findUnique({
        where: { email },
        select: { totpSecret: true },
      });
      if (!setting?.totpSecret) {
        throw new BadRequestException(
          'Atur aplikasi authenticator terlebih dulu.',
        );
      }
    }

    await this.prisma.userSecuritySetting.upsert({
      where: { email },
      create: { email, mfaMethod: method },
      update: { mfaMethod: method },
    });
    await this.activity.record(
      email,
      'mfa_method_changed',
      meta,
      `${current} → ${method}`,
    );
    return this.getState(email);
  }

  /** Recovery for a locked-out student (lost passkey device): admin only. */
  async adminReset(email: string) {
    await this.prisma.userSecuritySetting.deleteMany({ where: { email } });
    await this.prisma.userPasskey.deleteMany({ where: { email } });
    const { revoked } = await this.sessions.revokeAll(email);
    return { success: true, revokedSessions: revoked };
  }
}
