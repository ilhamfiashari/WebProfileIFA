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
import {
  generateRecoveryCodes,
  normalizeRecoveryCode,
  recoveryCodeDigest,
} from '../common/recovery-codes';
import { decryptSecret, encryptSecret } from '../common/secret-crypto';
import {
  stepUpRequired,
  stepUpStatus,
  type StepUpNeed,
  type StepUpStatus,
} from '../common/step-up';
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

export type { StepUpStatus };

export type MfaPurpose = 'login' | 'step_up';

type MfaState = Awaited<ReturnType<UserMfaService['getState']>>;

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

  /**
   * Changing MFA needs two halves, each with its own window: the passphrase
   * (passphraseStepUpUntil) and, when MFA is on, a fresh MFA check
   * (stepUpUntil). With MFA off only the passphrase half applies. Always
   * enforced, so a hijacked session can't enrol its own second factor. A
   * student who has no passphrase yet is told to create one
   * ('passphrase_setup') instead of to enter it.
   */
  async requireStepUp(session: UserSession, method: MfaMethod, email: string) {
    const status = stepUpStatus(session, method !== 'none');
    if (status.satisfied) return;
    const need: StepUpNeed[] = [];
    if (!status.passphrase) {
      const setting = await this.prisma.userSecuritySetting.findUnique({
        where: { email },
        select: { passphraseHash: true },
      });
      need.push(setting?.passphraseHash ? 'passphrase' : 'passphrase_setup');
    }
    if (!status.mfa) need.push('mfa');
    throw stepUpRequired(need);
  }

  /** The step-up gate for the MFA-management calls: reads the current method. */
  private async requireStepUpNow(session: UserSession, email: string) {
    await this.requireStepUp(
      session,
      await getEffectiveMfaMethod(this.prisma, email),
      email,
    );
  }

  private assertMfaAvailable(email: string) {
    if (isAdminEmail(email)) {
      throw new ForbiddenException(
        'MFA tidak tersedia untuk akun pemilik situs.',
      );
    }
  }

  /**
   * `alsoOpenStepUp` gives a login the MFA half of step-up as well.
   * `clearEmailCode` is for the email-code check only: any other factor must
   * leave a pending emailed code alone (a passphrase reset keeps its code
   * across the MFA challenge it asks for).
   */
  private async markVerified(
    session: UserSession,
    purpose: MfaPurpose,
    alsoOpenStepUp = false,
    clearEmailCode = false,
  ) {
    const now = Date.now();
    await this.prisma.userSession.update({
      where: { id: session.id },
      data: {
        ...(purpose === 'login'
          ? { mfaVerifiedAt: new Date(now), lastSeenAt: new Date(now) }
          : {}),
        ...(purpose === 'step_up' || alsoOpenStepUp
          ? { stepUpUntil: new Date(now + STEP_UP_MS) }
          : {}),
        ...(clearEmailCode ? { otpHash: null, otpExpiresAt: null } : {}),
        // The guess counter is shared with a pending emailed code: a factor
        // check must not hand that code fresh guesses.
        ...(clearEmailCode || !session.otpHash ? { otpAttempts: 0 } : {}),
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

  /** `sid` lets the caller see how much of its own step-up already holds. */
  async getState(email: string, sid?: string) {
    const [method, passkeys, setting, session, recoveryCodesRemaining] =
      await Promise.all([
        getEffectiveMfaMethod(this.prisma, email),
        this.prisma.userPasskey.findMany({
          where: { email },
          orderBy: { createdAt: 'asc' },
        }),
        this.prisma.userSecuritySetting.findUnique({
          where: { email },
          select: { totpSecret: true },
        }),
        sid ? this.sessions.findSession(sid, email) : null,
        this.prisma.userRecoveryCode.count({
          where: { email, usedAt: null },
        }),
      ]);
    const stepUp: StepUpStatus =
      session?.state === 'active' && session.session
        ? stepUpStatus(session.session, method !== 'none')
        : { passphrase: false, mfa: false, satisfied: false };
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
      stepUp,
      recoveryCodesRemaining,
    };
  }

  // ---- email OTP ----------------------------------------------------------

  async sendOtp(sid: string | undefined, email: string) {
    const { session, purpose } = await this.requireVerifiableSession(
      sid,
      email,
    );
    await this.requireMethod(email, 'email_otp');
    return this.sendOtpTo(session, email, purpose);
  }

  /**
   * Mails a fresh code to the account email and stores its hash on the
   * session, under the per-session resend cooldown and send cap. Callers
   * decide whether the account's MFA method allows it: the passphrase reset
   * sends one whatever the method is.
   * `otpAttempts` is also the TOTP guess counter, so a caller sending on
   * behalf of another factor must pass `resetAttempts: false` or each send
   * would hand out a fresh set of guesses.
   */
  async sendOtpTo(
    session: UserSession,
    email: string,
    // 'passphrase_reset' only changes the wording of the email; the codes and counters are the same as for 'step_up'.
    purpose: MfaPurpose | 'passphrase_reset',
    { resetAttempts = true }: { resetAttempts?: boolean } = {},
  ) {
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
        ...(resetAttempts ? { otpAttempts: 0 } : {}),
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
      expiresInSeconds: OTP_TTL_MS / 1000,
    };
  }

  /**
   * Checks an emailed code against the one stored on the session, throwing
   * unless it matches. The attempt is counted *before* comparing, atomically:
   * N parallel guesses each get their own number, and everything past the
   * limit is refused without ever being compared. What a match unlocks (and
   * clearing the spent code) is the caller's business.
   */
  async checkEmailCode(
    session: UserSession,
    email: string,
    code: string,
    meta: RequestMeta,
    detail = 'Email OTP',
  ) {
    if (
      !session.otpHash ||
      !session.otpExpiresAt ||
      session.otpExpiresAt.getTime() <= Date.now()
    ) {
      throw new BadRequestException(
        'Kode tidak valid atau sudah kedaluwarsa. Kirim ulang kode.',
      );
    }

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
      await this.activity.record(email, 'mfa_failed', meta, detail);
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
    await this.checkEmailCode(session, email, code, meta);

    await this.markVerified(session, purpose, false, true);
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
    await this.requireStepUpNow(session, email);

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
    await this.requireStepUpNow(session, email);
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
    return this.getState(email, sid);
  }

  async deletePasskey(
    sid: string | undefined,
    email: string,
    id: string,
    meta: RequestMeta = {},
  ) {
    const session = await this.requireActiveSession(sid, email);
    const current = await getEffectiveMfaMethod(this.prisma, email);
    await this.requireStepUp(session, current, email);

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
    return this.getState(email, sid);
  }

  // ---- TOTP: "Aplikasi Authenticator" ------------------------------------

  /** A fresh secret + QR code to scan. Not persisted yet — totpConfirm is
   * what proves the device actually scanned it (a valid code for it). */
  async totpSetup(sid: string | undefined, email: string) {
    this.assertMfaAvailable(email);
    const session = await this.requireActiveSession(sid, email);
    await this.requireStepUpNow(session, email);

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
    await this.requireStepUpNow(session, email);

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
    return this.getState(email, sid);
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
    await this.requireStepUp(session, current, email);
    if (current === 'totp') {
      throw new BadRequestException(
        'Pilih metode lain atau nonaktifkan MFA dulu sebelum mengatur ulang aplikasi authenticator.',
      );
    }

    const result = await this.prisma.userSecuritySetting.updateMany({
      where: { email, totpSecret: { not: null } },
      data: { totpSecret: null, totpLastUsedStep: null },
    });
    if (result.count === 0) {
      throw new NotFoundException('Aplikasi authenticator belum diatur.');
    }
    await this.activity.record(email, 'totp_reset', meta);
    return this.getState(email, sid);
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

  // ---- recovery codes -----------------------------------------------------

  /**
   * Completes a pending login or the MFA half of a step-up with one of the
   * account's single-use codes. Either way the code also opens the MFA half
   * of step-up: someone who lost their device must be able to change method
   * with only the passphrase left to give.
   */
  async verifyRecoveryCode(
    sid: string | undefined,
    email: string,
    code: string,
    meta: RequestMeta = {},
  ) {
    const { session, purpose } = await this.requireVerifiableSession(
      sid,
      email,
    );
    if ((await getEffectiveMfaMethod(this.prisma, email)) === 'none') {
      throw new BadRequestException('Metode verifikasi ini tidak aktif.');
    }

    // Count before comparing, atomically, so parallel guesses each get their
    // own number and everything past the limit is refused uncompared. A
    // malformed code costs an attempt too: guesses are never free.
    const { otpAttempts } = await this.prisma.userSession.update({
      where: { id: session.id },
      data: { otpAttempts: { increment: 1 } },
      select: { otpAttempts: true },
    });
    if (otpAttempts > OTP_MAX_ATTEMPTS) {
      throw tooManyRequests('Terlalu banyak percobaan. Login ulang.');
    }

    const normalized = normalizeRecoveryCode(code);
    // The claim is the check: it matches only an unused code of this account,
    // and of two parallel requests with the same code only one can flip it.
    const claimed = normalized
      ? await this.prisma.userRecoveryCode.updateMany({
          where: {
            email,
            codeHash: recoveryCodeDigest('user', email, normalized),
            usedAt: null,
          },
          data: { usedAt: new Date() },
        })
      : null;

    if (claimed?.count !== 1) {
      await this.activity.record(email, 'mfa_failed', meta, 'Recovery code');
      throw new BadRequestException(
        `Kode salah. Sisa percobaan: ${Math.max(OTP_MAX_ATTEMPTS - otpAttempts, 0)}.`,
      );
    }

    await this.markVerified(session, purpose, true);
    const remaining = await this.prisma.userRecoveryCode.count({
      where: { email, usedAt: null },
    });
    await this.activity.record(
      email,
      'recovery_code_used',
      meta,
      `remaining: ${remaining}`,
    );
    if (purpose === 'login') {
      await this.activity.record(email, 'login_success', meta, 'Recovery code');
    }
    return { purpose, remaining };
  }

  /** Swaps the account's codes for a fresh set; the old ones stop working. */
  async regenerateRecoveryCodes(
    sid: string | undefined,
    email: string,
    meta: RequestMeta = {},
  ) {
    const session = await this.requireActiveSession(sid, email);
    const current = await getEffectiveMfaMethod(this.prisma, email);
    await this.requireStepUp(session, current, email);
    if (current === 'none') {
      throw new BadRequestException(
        'Aktifkan langkah verifikasi kedua dulu. Kode pemulihan adalah bagian darinya.',
      );
    }

    const recoveryCodes = generateRecoveryCodes();
    await this.prisma.$transaction(this.replaceCodesOps(email, recoveryCodes));
    await this.activity.record(email, 'recovery_codes_generated', meta);
    return { recoveryCodes, state: await this.getState(email, sid) };
  }

  /** Delete-then-insert as one unit, so there is never a half-replaced set. */
  private replaceCodesOps(email: string, codes: string[]) {
    return [
      this.prisma.userRecoveryCode.deleteMany({ where: { email } }),
      this.prisma.userRecoveryCode.createMany({
        data: codes.map((code) => ({
          email,
          codeHash: recoveryCodeDigest(
            'user',
            email,
            normalizeRecoveryCode(code)!,
          ),
        })),
      }),
    ];
  }

  // ---- method selection ---------------------------------------------------

  async setMethod(
    sid: string | undefined,
    email: string,
    method: MfaMethod,
    meta: RequestMeta = {},
  ): Promise<MfaState & { recoveryCodes?: string[] }> {
    if (method !== 'none') this.assertMfaAvailable(email);
    const session = await this.requireActiveSession(sid, email);
    const current = await getEffectiveMfaMethod(this.prisma, email);
    if (method === current) return this.getState(email, sid);

    // Any change needs the passphrase, plus proof of the *current* method
    // when one is on — otherwise a hijacked cookie could simply disable the
    // second factor that exists to stop it, or swap in its own.
    await this.requireStepUp(session, current, email);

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

    // Turning MFA on from nothing issues the codes; turning it off retires
    // them; switching between two methods leaves them alone. Each is one
    // transaction with the method change, so MFA is never on without codes.
    const setMethodOp = this.prisma.userSecuritySetting.upsert({
      where: { email },
      create: { email, mfaMethod: method },
      update: { mfaMethod: method },
    });
    let recoveryCodes: string[] | undefined;
    if (current === 'none' && method !== 'none') {
      recoveryCodes = generateRecoveryCodes();
      await this.prisma.$transaction([
        setMethodOp,
        ...this.replaceCodesOps(email, recoveryCodes),
      ]);
    } else if (method === 'none') {
      await this.prisma.$transaction([
        setMethodOp,
        this.prisma.userRecoveryCode.deleteMany({ where: { email } }),
      ]);
    } else {
      await setMethodOp;
    }
    if (recoveryCodes) {
      // 'initial': part of switching MFA on, announced by the method change
      // below, so no separate "regenerated" alert goes out for it.
      await this.activity.record(
        email,
        'recovery_codes_generated',
        meta,
        'initial',
      );
    }
    await this.activity.record(
      email,
      'mfa_method_changed',
      meta,
      `${current} → ${method}`,
    );
    const state = await this.getState(email, sid);
    return recoveryCodes ? { ...state, recoveryCodes } : state;
  }

  /** Recovery for a locked-out student (lost passkey device): admin only. */
  async adminReset(email: string) {
    // The settings row also holds the passphrase hash, so this clears it too:
    // the student sets a new one on their next sign-in.
    await this.prisma.userSecuritySetting.deleteMany({ where: { email } });
    await this.prisma.userPasskey.deleteMany({ where: { email } });
    await this.prisma.userRecoveryCode.deleteMany({ where: { email } });
    const { revoked } = await this.sessions.revokeAll(email);
    return { success: true, revokedSessions: revoked };
  }
}
