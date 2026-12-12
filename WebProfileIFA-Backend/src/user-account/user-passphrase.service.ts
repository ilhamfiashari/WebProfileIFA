import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { UserSession } from '@prisma/client';
import { hashPassword, verifyPassword } from '../common/password-hash';
import {
  stepUpRequired,
  stepUpStatus,
  type StepUpStatus,
} from '../common/step-up';
import { PrismaService } from '../prisma/prisma.service';
import { getEffectiveMfaMethod } from './mfa-state';
import {
  STEP_UP_MAX_ATTEMPTS,
  STEP_UP_MS,
  type RequestMeta,
} from './user-account.constants';
import { UserActivityService } from './user-activity.service';
import { UserMfaService } from './user-mfa.service';
import { UserSessionsService } from './user-sessions.service';

export const PASSPHRASE_MIN_LENGTH = 12;
export const PASSPHRASE_MAX_LENGTH = 128;

const SESSION_INVALID = 'Sesi tidak valid. Silakan login ulang.';

/** The reason a passphrase is unacceptable, or null when it is fine. */
export function validatePassphrase(
  passphrase: string,
  email: string,
): string | null {
  const characters = Array.from(passphrase);
  if (characters.length < PASSPHRASE_MIN_LENGTH) {
    return `Passphrase minimal ${PASSPHRASE_MIN_LENGTH} karakter.`;
  }
  if (characters.length > PASSPHRASE_MAX_LENGTH) {
    return `Passphrase maksimal ${PASSPHRASE_MAX_LENGTH} karakter.`;
  }
  if (passphrase.trim().toLowerCase() === email.trim().toLowerCase()) {
    return 'Passphrase tidak boleh sama dengan email Anda.';
  }
  if (new Set(characters).size === 1) {
    return 'Passphrase tidak boleh berupa satu karakter yang diulang.';
  }
  return null;
}

/**
 * The optional-turned-required account passphrase: students sign in with
 * Google only, so this is the "something you know" half of every MFA change
 * (the other half being a fresh MFA check). Mirrors the admin password
 * step-up in AdminMfaService.
 */
@Injectable()
export class UserPassphraseService {
  constructor(
    private prisma: PrismaService,
    private sessions: UserSessionsService,
    private mfa: UserMfaService,
    private activity: UserActivityService,
  ) {}

  private async requireActiveSession(
    sid: string | undefined,
    email: string,
  ): Promise<UserSession> {
    const { session, state } = await this.sessions.findSession(sid, email);
    if (!session || state !== 'active') {
      throw new ForbiddenException(SESSION_INVALID);
    }
    return session;
  }

  private async revokeSession(sessionId: string) {
    await this.prisma.userSession.updateMany({
      where: { id: sessionId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async status(
    email: string,
  ): Promise<{ set: boolean; updatedAt: Date | null }> {
    const setting = await this.prisma.userSecuritySetting.findUnique({
      where: { email },
      select: { passphraseHash: true, passphraseUpdatedAt: true },
    });
    return {
      set: !!setting?.passphraseHash,
      updatedAt: setting?.passphraseHash ? setting.passphraseUpdatedAt : null,
    };
  }

  // ---- step-up: the passphrase half ---------------------------------------

  /**
   * Opens the passphrase half of the step-up window. Wrong guesses are
   * counted on the session; the fifth ends it, so a hijacked session can't
   * be used to grind the passphrase.
   */
  async verifyStepUp(
    sid: string | undefined,
    email: string,
    passphrase: string,
    meta: RequestMeta = {},
  ): Promise<{ stepUp: StepUpStatus }> {
    const session = await this.requireActiveSession(sid, email);
    const setting = await this.prisma.userSecuritySetting.findUnique({
      where: { email },
      select: { passphraseHash: true },
    });
    // Nothing to compare against: say so without spending an attempt.
    if (!setting?.passphraseHash) {
      throw new BadRequestException('Buat passphrase terlebih dulu.');
    }

    // Count before comparing, atomically, so parallel guesses each get their
    // own number and everything past the limit is refused uncompared.
    const attempts = await this.sessions.countStepUpAttempt(session.id, email);
    if (attempts === null) {
      throw new UnauthorizedException(SESSION_INVALID);
    }
    if (attempts > STEP_UP_MAX_ATTEMPTS) {
      await this.revokeSession(session.id);
      throw new UnauthorizedException(
        'Terlalu banyak percobaan. Silakan login ulang.',
      );
    }

    let matches = false;
    try {
      matches = await verifyPassword(passphrase, setting.passphraseHash);
    } catch {
      // A hash the library can't read is never a match.
    }

    if (!matches) {
      await this.activity.record(email, 'step_up_failed', meta, 'Passphrase');
      if (attempts >= STEP_UP_MAX_ATTEMPTS) {
        await this.revokeSession(session.id);
        throw new UnauthorizedException(
          'Terlalu banyak percobaan. Silakan login ulang.',
        );
      }
      throw new BadRequestException(
        `Passphrase salah. Sisa percobaan: ${STEP_UP_MAX_ATTEMPTS - attempts}.`,
      );
    }

    // Only a session that is still live may collect the window.
    const until = new Date(Date.now() + STEP_UP_MS);
    const opened = await this.prisma.userSession.updateMany({
      where: { id: session.id, email, revokedAt: null },
      data: { passphraseStepUpUntil: until, stepUpAttempts: 0 },
    });
    if (opened.count !== 1) {
      throw new UnauthorizedException(SESSION_INVALID);
    }
    const method = await getEffectiveMfaMethod(this.prisma, email);
    return {
      stepUp: stepUpStatus(
        { passphraseStepUpUntil: until, stepUpUntil: session.stepUpUntil },
        method !== 'none',
      ),
    };
  }

  // ---- set / change -------------------------------------------------------

  /**
   * First passphrase: a plain active session is enough while MFA is off; with
   * MFA on it must hold the MFA half (the passphrase half cannot exist yet).
   * Changing one needs the full step-up. The session's step-up state is left
   * as it is either way.
   */
  async setPassphrase(
    sid: string | undefined,
    email: string,
    dto: { passphrase: string },
    meta: RequestMeta = {},
  ) {
    const invalid = validatePassphrase(dto.passphrase, email);
    if (invalid) throw new BadRequestException(invalid);

    const session = await this.requireActiveSession(sid, email);
    const [method, existing] = await Promise.all([
      getEffectiveMfaMethod(this.prisma, email),
      this.prisma.userSecuritySetting.findUnique({
        where: { email },
        select: { passphraseHash: true },
      }),
    ]);
    const firstTime = !existing?.passphraseHash;

    if (firstTime) {
      if (!stepUpStatus(session, method !== 'none').mfa) {
        throw stepUpRequired(['mfa']);
      }
    } else {
      await this.mfa.requireStepUp(session, method, email);
    }

    const passphraseHash = await hashPassword(dto.passphrase);
    const now = new Date();
    if (firstTime) {
      await this.storeFirstPassphrase(email, !!existing, {
        passphraseHash,
        passphraseUpdatedAt: now,
      });
    } else {
      await this.prisma.userSecuritySetting.update({
        where: { email },
        data: { passphraseHash, passphraseUpdatedAt: now },
      });
    }
    await this.activity.record(
      email,
      firstTime ? 'passphrase_set' : 'passphrase_changed',
      meta,
    );
    return { set: true, updatedAt: now };
  }

  /**
   * Writes the very first passphrase only if none has appeared since it was
   * checked: the gate for a first passphrase is weaker than for a change, so
   * it must not be usable to overwrite one that a parallel request just set.
   */
  private async storeFirstPassphrase(
    email: string,
    rowExists: boolean,
    data: { passphraseHash: string; passphraseUpdatedAt: Date },
  ) {
    if (rowExists) {
      const claimed = await this.prisma.userSecuritySetting.updateMany({
        where: { email, passphraseHash: null },
        data,
      });
      if (claimed.count !== 1) throw stepUpRequired(['passphrase']);
      return;
    }
    try {
      await this.prisma.userSecuritySetting.create({
        data: { email, ...data },
      });
    } catch (error) {
      if ((error as { code?: string }).code === 'P2002') {
        throw stepUpRequired(['passphrase']);
      }
      throw error;
    }
  }

  // ---- forgot passphrase --------------------------------------------------

  /** Emails a code to the account address, whatever the MFA method is. */
  async startReset(sid: string | undefined, email: string) {
    const session = await this.requireActiveSession(sid, email);
    // The guess counter is shared with the authenticator-app check, so only
    // an account whose own factor is the emailed code (or none) gets a fresh
    // budget per send; for totp/passkey the counter is left alone.
    const method = await getEffectiveMfaMethod(this.prisma, email);
    return this.mfa.sendOtpTo(session, email, 'passphrase_reset', {
      resetAttempts: method === 'email_otp' || method === 'none',
    });
  }

  /**
   * Replaces the passphrase using the emailed code. Accounts with an
   * authenticator app or passkey must also hold the MFA half, so a mailbox
   * alone is never enough to get past their second factor; that half is
   * checked first, so a missing one does not burn the code.
   */
  async completeReset(
    sid: string | undefined,
    email: string,
    dto: { code: string; passphrase: string },
    meta: RequestMeta = {},
  ) {
    const invalid = validatePassphrase(dto.passphrase, email);
    if (invalid) throw new BadRequestException(invalid);

    const session = await this.requireActiveSession(sid, email);
    const method = await getEffectiveMfaMethod(this.prisma, email);
    if (
      (method === 'totp' || method === 'passkey') &&
      !stepUpStatus(session, true).mfa
    ) {
      throw stepUpRequired(['mfa']);
    }

    await this.mfa.checkEmailCode(
      session,
      email,
      dto.code,
      meta,
      'Passphrase reset code',
    );

    // Spend the code atomically: of two parallel requests with the right one,
    // only one gets to set a passphrase. The passphrase window is closed so
    // the next change has to prove the new passphrase again.
    const spent = await this.prisma.userSession.updateMany({
      where: {
        id: session.id,
        email,
        revokedAt: null,
        otpHash: session.otpHash,
      },
      data: {
        otpHash: null,
        otpExpiresAt: null,
        otpAttempts: 0,
        passphraseStepUpUntil: null,
      },
    });
    if (spent.count !== 1) {
      throw new BadRequestException(
        'Kode tidak valid atau sudah kedaluwarsa. Kirim ulang kode.',
      );
    }

    const passphraseHash = await hashPassword(dto.passphrase);
    const now = new Date();
    await this.prisma.userSecuritySetting.upsert({
      where: { email },
      create: { email, passphraseHash, passphraseUpdatedAt: now },
      update: { passphraseHash, passphraseUpdatedAt: now },
    });
    await this.activity.record(email, 'passphrase_reset', meta);
    return { set: true, updatedAt: now };
  }
}
