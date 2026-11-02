import { UnauthorizedException } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { execFileSync } from 'child_process';
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { AuthService } from '../auth/auth.service';
import { JwtStrategy } from '../auth/strategies/jwt.strategy';
import { hashPassword } from '../common/password-hash';
import {
  generateRecoveryCodes,
  normalizeRecoveryCode,
  recoveryCodeDigest,
} from '../common/recovery-codes';
import { currentTotpCode } from '../common/totp';
import type { PrismaService } from '../prisma/prisma.service';
import {
  OTP_MAX_ATTEMPTS,
  STEP_UP_MS,
} from '../user-account/user-account.constants';
import type { UserAccountMailer } from '../user-account/user-account-mailer';
import { AdminActivityService } from './admin-activity.service';
import { AdminMfaService } from './admin-mfa.service';
import { AdminSessionsService } from './admin-sessions.service';
import { adminSessionLifetimeMs } from './admin-security.constants';
import { JwtMfaStrategy } from './jwt-mfa.strategy';
import type { SecurityAlertService } from '../security-alerts/security-alert.service';
import type { ActivityLogService } from '../activity-log/activity-log.service';

const noAlerts = {
  onEvent: () => Promise.resolve(),
  onLoginLocated: () => Promise.resolve(),
} as unknown as SecurityAlertService;
const activityLogStub = {
  record: () => Promise.resolve(),
} as unknown as ActivityLogService;

// Real SQLite + the real migrations, as for user-account: the guarantees here
// (a password alone reaching nothing, atomic attempt counting, single-use
// challenges) live in the queries, which a mocked client would only echo.
const PASSPHRASE = 'correct horse battery staple';

describe('admin-security', () => {
  let workDir: string;
  let prisma: PrismaClient;
  let sessions: AdminSessionsService;
  let activity: AdminActivityService;
  let mfa: AdminMfaService;
  let jwt: JwtStrategy;
  let jwtMfa: JwtMfaStrategy;
  let adminId: string;
  let otherAdminId: string;
  let passwordHash: string;
  let sent: { to: string; code: string; purpose: string; audience: string }[];
  const mailer = { sendVerificationCode: jest.fn() };

  beforeAll(() => {
    process.env.INTERNAL_API_SECRET =
      'test-secret-that-is-at-least-32-characters-long';
    process.env.ADMIN_EMAIL = 'admin@example.com';
    process.env.FRONTEND_URL = 'http://localhost:3001';
    process.env.JWT_SECRET = 'jwt-secret-for-tests';
    workDir = mkdtempSync(join(tmpdir(), 'admin-security-spec-'));
    const url = `file:${join(workDir, 'test.db')}`;
    execFileSync('npx', ['prisma', 'migrate', 'deploy'], {
      env: { ...process.env, DATABASE_URL: url },
      stdio: 'ignore',
    });
    prisma = new PrismaClient({ datasources: { db: { url } } });
  }, 60_000);

  beforeAll(async () => {
    passwordHash = await hashPassword(PASSPHRASE);
  });

  afterAll(async () => {
    await prisma.$disconnect();
    rmSync(workDir, { recursive: true, force: true });
  });

  beforeEach(async () => {
    sent = [];
    mailer.sendVerificationCode.mockReset();
    mailer.sendVerificationCode.mockImplementation(
      (to: string, code: string, purpose: string, audience: string) => {
        sent.push({ to, code, purpose, audience });
        return Promise.resolve();
      },
    );
    await prisma.adminSecurityEvent.deleteMany();
    await prisma.adminRecoveryCode.deleteMany();
    await prisma.adminSession.deleteMany();
    await prisma.adminPasskey.deleteMany();
    await prisma.adminUser.deleteMany();
    adminId = (
      await prisma.adminUser.create({
        data: { username: 'admin', passwordHash },
      })
    ).id;
    otherAdminId = (
      await prisma.adminUser.create({
        data: { username: 'other', passwordHash },
      })
    ).id;

    const db = prisma as unknown as PrismaService;
    sessions = new AdminSessionsService(db);
    activity = new AdminActivityService(db, activityLogStub, noAlerts);
    mfa = new AdminMfaService(
      db,
      sessions,
      activity,
      mailer as unknown as UserAccountMailer,
    );
    jwt = new JwtStrategy(db, sessions);
    jwtMfa = new JwtMfaStrategy(db, sessions);
  });

  const meta = { ipAddress: '10.0.0.1', userAgent: 'test' };
  const payload = (sid: string | undefined, over: object = {}) => ({
    sub: adminId,
    username: 'admin',
    tokenVersion: 0,
    sid,
    ...over,
  });

  async function enableOtp() {
    await prisma.adminUser.update({
      where: { id: adminId },
      data: { mfaMethod: 'email_otp' },
    });
  }

  /** The passphrase half of a step-up, as the signed-in admin would give it. */
  const passphraseStepUp = (sid: string, forAdmin = adminId) =>
    mfa.verifyPassphraseStepUp(sid, forAdmin, PASSPHRASE, meta);

  /** The MFA half for an email-OTP admin on an already active session. */
  async function otpStepUp(sid: string) {
    await prisma.adminSession.update({
      where: { id: sid },
      data: { otpLastSentAt: new Date(Date.now() - 120_000) },
    });
    await mfa.sendOtp(sid, adminId);
    await mfa.verifyOtp(sid, adminId, sent.at(-1)!.code, meta);
  }

  async function loginWithOtp() {
    const created = await sessions.create(adminId, {
      ...meta,
      loginMethod: 'password',
    });
    await mfa.sendOtp(created.session.id, adminId);
    await mfa.verifyOtp(created.session.id, adminId, sent.at(-1)!.code, meta);
    return created.session.id;
  }

  describe('JWT strategies', () => {
    it('accepts a live session and touches nothing else', async () => {
      const { session } = await sessions.create(adminId, {
        ...meta,
        loginMethod: 'password',
      });
      await expect(jwt.validate(payload(session.id))).resolves.toEqual({
        id: adminId,
        username: 'admin',
        sid: session.id,
      });
    });

    it('rejects tokens with no session id (issued before sessions existed)', async () => {
      await expect(jwt.validate(payload(undefined))).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
    });

    it('rejects revoked, expired, unknown and foreign sessions', async () => {
      const { session } = await sessions.create(adminId, {
        ...meta,
        loginMethod: 'password',
      });
      await expect(jwt.validate(payload('nope'))).rejects.toThrow();

      // A session id belonging to another admin never authenticates this one.
      const foreign = await sessions.create(otherAdminId, {
        ...meta,
        loginMethod: 'password',
      });
      await expect(jwt.validate(payload(foreign.session.id))).rejects.toThrow();

      await prisma.adminSession.update({
        where: { id: session.id },
        data: { expiresAt: new Date(Date.now() - 1000) },
      });
      await expect(jwt.validate(payload(session.id))).rejects.toThrow();

      const second = await sessions.create(adminId, {
        ...meta,
        loginMethod: 'password',
      });
      await sessions.revoke(adminId, second.session.id);
      await expect(jwt.validate(payload(second.session.id))).rejects.toThrow();
    });

    it('rejects a stale tokenVersion', async () => {
      const { session } = await sessions.create(adminId, {
        ...meta,
        loginMethod: 'password',
      });
      await expect(
        jwt.validate(payload(session.id, { tokenVersion: 5 })),
      ).rejects.toThrow();
    });

    it('keeps a pending MFA login out of ordinary endpoints but lets it reach the prompt', async () => {
      await enableOtp();
      const { session, mfaRequired } = await sessions.create(adminId, {
        ...meta,
        loginMethod: 'password',
      });
      expect(mfaRequired).toBe(true);

      await expect(jwt.validate(payload(session.id))).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      await expect(jwtMfa.validate(payload(session.id))).resolves.toMatchObject(
        { mfaPending: true },
      );
    });

    it('lets the prompt strategy see an active session too (for step-up)', async () => {
      const { session } = await sessions.create(adminId, {
        ...meta,
        loginMethod: 'password',
      });
      await expect(jwtMfa.validate(payload(session.id))).resolves.toMatchObject(
        { mfaPending: false },
      );
    });

    it('expires a login that never finished the prompt', async () => {
      await enableOtp();
      const { session } = await sessions.create(adminId, {
        ...meta,
        loginMethod: 'password',
      });
      await prisma.adminSession.update({
        where: { id: session.id },
        data: { createdAt: new Date(Date.now() - 11 * 60_000) },
      });
      await expect(jwtMfa.validate(payload(session.id))).rejects.toThrow();
    });
  });

  describe('sessions', () => {
    it('lists only live, MFA-cleared sessions of this admin', async () => {
      const a = await sessions.create(adminId, {
        ...meta,
        userAgent:
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/126.0 Safari/537.36',
        loginMethod: 'google',
      });
      const b = await sessions.create(adminId, {
        ...meta,
        loginMethod: 'password',
      });
      await sessions.create(otherAdminId, { ...meta, loginMethod: 'password' });
      await sessions.revoke(adminId, b.session.id);

      const list = await sessions.list(adminId, a.session.id);
      expect(list).toHaveLength(1);
      expect(list[0]).toMatchObject({
        current: true,
        browser: 'Chrome',
        os: 'macOS',
        loginMethod: 'google',
      });
    });

    it("cannot revoke another admin's session", async () => {
      const foreign = await sessions.create(otherAdminId, {
        ...meta,
        loginMethod: 'password',
      });
      await expect(
        sessions.revoke(adminId, foreign.session.id),
      ).rejects.toThrow('Session not found');
    });

    it('revoke-others keeps the current login', async () => {
      const current = await sessions.create(adminId, {
        ...meta,
        loginMethod: 'password',
      });
      await sessions.create(adminId, { ...meta, loginMethod: 'password' });
      await sessions.create(adminId, { ...meta, loginMethod: 'google' });

      await expect(
        sessions.revokeOthers(adminId, current.session.id),
      ).resolves.toEqual({ revoked: 2 });
      expect(await sessions.list(adminId, current.session.id)).toHaveLength(1);
    });

    it('ties the session lifetime to JWT_EXPIRES_IN', () => {
      const original = process.env.JWT_EXPIRES_IN;
      try {
        process.env.JWT_EXPIRES_IN = '30m';
        expect(adminSessionLifetimeMs()).toBe(30 * 60_000);
        process.env.JWT_EXPIRES_IN = '3600';
        expect(adminSessionLifetimeMs()).toBe(3_600_000);
        process.env.JWT_EXPIRES_IN = 'garbage';
        expect(adminSessionLifetimeMs()).toBe(2 * 3_600_000);
      } finally {
        if (original === undefined) delete process.env.JWT_EXPIRES_IN;
        else process.env.JWT_EXPIRES_IN = original;
      }
    });
  });

  describe('email OTP', () => {
    it('emails the admin address (admin wording), accepts the code once, activates the session, logs the login', async () => {
      await enableOtp();
      const { session } = await sessions.create(adminId, {
        ...meta,
        loginMethod: 'password',
      });

      const result = await mfa.sendOtp(session.id, adminId);
      expect(result.sentTo).toBe('ad***@example.com');
      expect(sent[0]).toMatchObject({
        to: 'admin@example.com',
        purpose: 'login',
        audience: 'admin',
      });

      await expect(
        mfa.verifyOtp(session.id, adminId, sent[0].code, meta),
      ).resolves.toEqual({ purpose: 'login' });
      await expect(jwt.validate(payload(session.id))).resolves.toBeTruthy();

      await expect(
        mfa.verifyOtp(session.id, adminId, sent[0].code, meta),
      ).rejects.toThrow('invalid or expired');

      const events = await activity.list(adminId);
      expect(events.map((e) => e.type)).toContain('login_success');
    });

    it('a real verifyOtp clears the pending code and resets the guess counter', async () => {
      await enableOtp();
      const { session } = await sessions.create(adminId, {
        ...meta,
        loginMethod: 'password',
      });
      await mfa.sendOtp(session.id, adminId);
      await expect(
        mfa.verifyOtp(session.id, adminId, '000000', meta),
      ).rejects.toMatchObject({ status: 400 });
      expect(
        (
          await prisma.adminSession.findUniqueOrThrow({
            where: { id: session.id },
          })
        ).otpAttempts,
      ).toBe(1);

      await mfa.verifyOtp(session.id, adminId, sent[0].code, meta);
      const after = await prisma.adminSession.findUniqueOrThrow({
        where: { id: session.id },
      });
      expect(after.otpHash).toBeNull();
      expect(after.otpExpiresAt).toBeNull();
      expect(after.otpAttempts).toBe(0);
    });

    it('stores only a hash', async () => {
      await enableOtp();
      const { session } = await sessions.create(adminId, {
        ...meta,
        loginMethod: 'password',
      });
      await mfa.sendOtp(session.id, adminId);
      const row = await prisma.adminSession.findUniqueOrThrow({
        where: { id: session.id },
      });
      expect(row.otpHash).toBeTruthy();
      expect(row.otpHash).not.toContain(sent[0].code);
    });

    it('locks the code after five wrong guesses and logs each failure', async () => {
      await enableOtp();
      const { session } = await sessions.create(adminId, {
        ...meta,
        loginMethod: 'password',
      });
      await mfa.sendOtp(session.id, adminId);
      const correct = sent[0].code;
      const wrong = correct === '000000' ? '111111' : '000000';

      for (let i = 0; i < 5; i += 1) {
        await expect(
          mfa.verifyOtp(session.id, adminId, wrong, meta),
        ).rejects.toThrow();
      }
      await expect(
        mfa.verifyOtp(session.id, adminId, correct, meta),
      ).rejects.toThrow();
      await expect(jwt.validate(payload(session.id))).rejects.toThrow();

      const failures = (await activity.list(adminId)).filter(
        (e) => e.type === 'mfa_failed',
      );
      expect(failures).toHaveLength(5);
    });

    it('counts parallel guesses atomically', async () => {
      await enableOtp();
      const { session } = await sessions.create(adminId, {
        ...meta,
        loginMethod: 'password',
      });
      await mfa.sendOtp(session.id, adminId);
      const correct = sent[0].code;
      const wrong = correct === '000000' ? '111111' : '000000';

      await Promise.allSettled(
        Array.from({ length: 12 }, () =>
          mfa.verifyOtp(session.id, adminId, wrong, meta),
        ),
      );
      const row = await prisma.adminSession.findUniqueOrThrow({
        where: { id: session.id },
      });
      expect(row.otpAttempts).toBe(12);
      await expect(
        mfa.verifyOtp(session.id, adminId, correct, meta),
      ).rejects.toThrow();
    });

    it('binds a code to its session and to the admin namespace', async () => {
      await enableOtp();
      const one = await sessions.create(adminId, {
        ...meta,
        loginMethod: 'password',
      });
      const two = await sessions.create(adminId, {
        ...meta,
        loginMethod: 'password',
      });
      await mfa.sendOtp(one.session.id, adminId);
      const codeForOne = sent[0].code;
      const oneRow = await prisma.adminSession.findUniqueOrThrow({
        where: { id: one.session.id },
      });
      await prisma.adminSession.update({
        where: { id: two.session.id },
        data: { otpHash: oneRow.otpHash, otpExpiresAt: oneRow.otpExpiresAt },
      });
      await expect(
        mfa.verifyOtp(two.session.id, adminId, codeForOne, meta),
      ).rejects.toThrow('Incorrect code');
    });

    it('throttles resends and surfaces a mail failure with no code left behind', async () => {
      await enableOtp();
      const { session } = await sessions.create(adminId, {
        ...meta,
        loginMethod: 'password',
      });
      await mfa.sendOtp(session.id, adminId);
      await expect(mfa.sendOtp(session.id, adminId)).rejects.toMatchObject({
        status: 429,
      });

      await prisma.adminSession.update({
        where: { id: session.id },
        data: { otpLastSentAt: new Date(Date.now() - 120_000) },
      });
      mailer.sendVerificationCode.mockRejectedValueOnce(new Error('smtp down'));
      await expect(mfa.sendOtp(session.id, adminId)).rejects.toThrow(
        'Could not send the code',
      );
      const row = await prisma.adminSession.findUniqueOrThrow({
        where: { id: session.id },
      });
      expect(row.otpHash).toBeNull();
    });

    it('will not turn email OTP on without a configured admin email', async () => {
      const { session } = await sessions.create(adminId, {
        ...meta,
        loginMethod: 'password',
      });
      await passphraseStepUp(session.id);
      const email = process.env.ADMIN_EMAIL;
      delete process.env.ADMIN_EMAIL;
      try {
        await expect(
          mfa.setMethod(session.id, adminId, 'email_otp', meta),
        ).rejects.toThrow('not configured');
      } finally {
        process.env.ADMIN_EMAIL = email;
      }
    });
  });

  describe('changing MFA settings', () => {
    it('turns email OTP on from a live session after the passphrase step-up', async () => {
      const { session } = await sessions.create(adminId, {
        ...meta,
        loginMethod: 'password',
      });
      await expect(
        mfa.setMethod(session.id, adminId, 'email_otp', meta),
      ).rejects.toMatchObject({
        status: 403,
        response: { code: 'STEP_UP_REQUIRED', need: ['passphrase'] },
      });

      await passphraseStepUp(session.id);
      const state = await mfa.setMethod(session.id, adminId, 'email_otp', meta);
      expect(state.method).toBe('email_otp');
      expect(state.maskedEmail).toBe('ad***@example.com');
      expect((await activity.list(adminId))[0]).toMatchObject({
        type: 'mfa_method_changed',
        detail: 'none → email_otp',
      });
    });

    it('demands a fresh verification to turn MFA off', async () => {
      await enableOtp();
      const sid = await loginWithOtp();

      await expect(
        mfa.setMethod(sid, adminId, 'none', meta),
      ).rejects.toMatchObject({
        status: 403,
        response: {
          code: 'STEP_UP_REQUIRED',
          need: ['passphrase', 'mfa'],
        },
      });

      await passphraseStepUp(sid);
      await otpStepUp(sid);
      expect(sent.at(-1)!.purpose).toBe('step_up');

      expect((await mfa.setMethod(sid, adminId, 'none', meta)).method).toBe(
        'none',
      );
    });

    it('does not let a pending login change settings', async () => {
      await enableOtp();
      const { session } = await sessions.create(adminId, {
        ...meta,
        loginMethod: 'password',
      });
      await expect(
        mfa.setMethod(session.id, adminId, 'none', meta),
      ).rejects.toThrow('no longer valid');
    });

    it('refuses passkey as the method until one is registered', async () => {
      const { session } = await sessions.create(adminId, {
        ...meta,
        loginMethod: 'password',
      });
      await passphraseStepUp(session.id);
      await expect(
        mfa.setMethod(session.id, adminId, 'passkey', meta),
      ).rejects.toThrow('Register a passkey');
    });
  });

  describe('passphrase step-up', () => {
    async function liveSession(
      loginMethod: 'password' | 'google' = 'password',
    ) {
      const { session } = await sessions.create(adminId, {
        ...meta,
        loginMethod,
      });
      return session.id;
    }
    const row = (sid: string) =>
      prisma.adminSession.findUniqueOrThrow({ where: { id: sid } });

    it('wrong passphrase → 400, increments stepUpAttempts, records step_up_failed', async () => {
      const sid = await liveSession();
      await expect(
        mfa.verifyPassphraseStepUp(sid, adminId, 'not the passphrase', meta),
      ).rejects.toMatchObject({
        status: 400,
        response: { message: 'Incorrect password. Attempts left: 4.' },
      });
      const after = await row(sid);
      expect(after.stepUpAttempts).toBe(1);
      expect(after.passphraseStepUpUntil).toBeNull();
      expect((await activity.list(adminId))[0]).toMatchObject({
        type: 'step_up_failed',
      });
    });

    it('fifth wrong passphrase revokes the session (revokedAt set) and answers 401', async () => {
      const sid = await liveSession();
      for (let i = 0; i < 4; i += 1) {
        await expect(
          mfa.verifyPassphraseStepUp(sid, adminId, 'nope', meta),
        ).rejects.toMatchObject({ status: 400 });
      }
      await expect(
        mfa.verifyPassphraseStepUp(sid, adminId, 'nope', meta),
      ).rejects.toMatchObject({
        status: 401,
        response: { message: 'Too many attempts. Sign in again.' },
      });
      expect((await row(sid)).revokedAt).toBeInstanceOf(Date);
      await expect(jwt.validate(payload(sid))).rejects.toThrow();
      // Even the right passphrase is useless on a revoked session.
      await expect(passphraseStepUp(sid)).rejects.toThrow('no longer valid');
      const failures = (await activity.list(adminId)).filter(
        (e) => e.type === 'step_up_failed',
      );
      expect(failures).toHaveLength(5);
    });

    it('counts parallel guesses atomically and refuses everything past the limit uncompared', async () => {
      const sid = await liveSession();
      const results = await Promise.allSettled(
        Array.from({ length: 12 }, () =>
          mfa.verifyPassphraseStepUp(sid, adminId, 'nope', meta),
        ),
      );
      const after = await row(sid);
      // A call that lands after the revocation is turned away before it is
      // counted, so the exact tally can fall short of 12 — never below 5.
      expect(after.stepUpAttempts).toBeGreaterThanOrEqual(5);
      expect(after.revokedAt).toBeInstanceOf(Date);
      expect(results.every((r) => r.status === 'rejected')).toBe(true);
      expect(
        results.some(
          (r) =>
            r.status === 'rejected' &&
            (r.reason as { status?: number }).status === 401,
        ),
      ).toBe(true);
    });

    it('correct passphrase sets passphraseStepUpUntil ≈ now+5min and resets stepUpAttempts', async () => {
      const sid = await liveSession();
      await expect(
        mfa.verifyPassphraseStepUp(sid, adminId, 'wrong', meta),
      ).rejects.toThrow();
      await expect(
        mfa.verifyPassphraseStepUp(sid, adminId, 'wrong', meta),
      ).rejects.toThrow();
      expect((await row(sid)).stepUpAttempts).toBe(2);

      const before = Date.now();
      const result = await passphraseStepUp(sid);
      expect(result).toEqual({
        stepUp: { passphrase: true, mfa: true, satisfied: true },
      });
      const after = await row(sid);
      expect(after.stepUpAttempts).toBe(0);
      const until = after.passphraseStepUpUntil!.getTime();
      expect(until).toBeGreaterThanOrEqual(before + STEP_UP_MS);
      expect(until).toBeLessThanOrEqual(Date.now() + STEP_UP_MS);
    });

    it('with MFA on: passphrase alone → 403 need [mfa]; MFA alone → 403 need [passphrase]; both in either order → allowed', async () => {
      await enableOtp();

      const first = await loginWithOtp();
      await passphraseStepUp(first);
      await expect(mfa.totpSetup(first, adminId)).rejects.toMatchObject({
        status: 403,
        response: { code: 'STEP_UP_REQUIRED', need: ['mfa'] },
      });
      await otpStepUp(first);
      await expect(mfa.totpSetup(first, adminId)).resolves.toHaveProperty(
        'secret',
      );

      const second = await loginWithOtp();
      await otpStepUp(second);
      await expect(mfa.totpSetup(second, adminId)).rejects.toMatchObject({
        status: 403,
        response: { code: 'STEP_UP_REQUIRED', need: ['passphrase'] },
      });
      await passphraseStepUp(second);
      await expect(mfa.totpSetup(second, adminId)).resolves.toHaveProperty(
        'secret',
      );
    });

    it('reports each half, in order, through getState', async () => {
      await enableOtp();
      const sid = await loginWithOtp();
      expect((await mfa.getState(adminId, sid)).stepUp).toEqual({
        passphrase: false,
        mfa: false,
        satisfied: false,
      });
      await passphraseStepUp(sid);
      expect((await mfa.getState(adminId, sid)).stepUp).toEqual({
        passphrase: true,
        mfa: false,
        satisfied: false,
      });
      await otpStepUp(sid);
      expect((await mfa.getState(adminId, sid)).stepUp.satisfied).toBe(true);
      expect((await mfa.getState(adminId)).stepUp.satisfied).toBe(false);
    });

    it('a Google-login session (loginMethod google) still needs the passphrase half', async () => {
      const sid = await liveSession('google');
      await expect(
        mfa.setMethod(sid, adminId, 'email_otp', meta),
      ).rejects.toMatchObject({
        response: { code: 'STEP_UP_REQUIRED', need: ['passphrase'] },
      });
      await passphraseStepUp(sid);
      await expect(
        mfa.setMethod(sid, adminId, 'email_otp', meta),
      ).resolves.toMatchObject({ method: 'email_otp' });
    });

    it('gates passkey deletion and authenticator reset with MFA off too', async () => {
      const sid = await liveSession();
      await expect(
        mfa.deletePasskey(sid, adminId, 'whatever', meta),
      ).rejects.toMatchObject({
        response: { code: 'STEP_UP_REQUIRED', need: ['passphrase'] },
      });
      await expect(mfa.totpReset(sid, adminId, meta)).rejects.toMatchObject({
        response: { code: 'STEP_UP_REQUIRED', need: ['passphrase'] },
      });
      await expect(
        mfa.totpConfirm(sid, adminId, 'SECRET', '000000', meta),
      ).rejects.toMatchObject({
        response: { code: 'STEP_UP_REQUIRED', need: ['passphrase'] },
      });
    });

    it('does not ask for a step-up to set the method it already has', async () => {
      const sid = await liveSession();
      await expect(
        mfa.setMethod(sid, adminId, 'none', meta),
      ).resolves.toMatchObject({ method: 'none' });
    });

    it('expired halves (advance Date.now by 5min+1s) → 403 again', async () => {
      await enableOtp();
      const sid = await loginWithOtp();
      await passphraseStepUp(sid);
      await otpStepUp(sid);
      await expect(mfa.totpSetup(sid, adminId)).resolves.toBeTruthy();

      const real = Date.now();
      const spy = jest
        .spyOn(Date, 'now')
        .mockReturnValue(real + STEP_UP_MS + 1000);
      try {
        await expect(mfa.totpSetup(sid, adminId)).rejects.toMatchObject({
          status: 403,
          response: { code: 'STEP_UP_REQUIRED', need: ['passphrase', 'mfa'] },
        });
      } finally {
        spy.mockRestore();
      }
    });

    it('pending (mfa_pending) session cannot call step-up/passphrase', async () => {
      await enableOtp();
      const { session } = await sessions.create(adminId, {
        ...meta,
        loginMethod: 'password',
      });
      // The route's guard (the strict jwt strategy) turns it away...
      await expect(jwt.validate(payload(session.id))).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      // ...and the service refuses it too, without counting an attempt.
      await expect(passphraseStepUp(session.id)).rejects.toThrow(
        'no longer valid',
      );
      expect((await row(session.id)).stepUpAttempts).toBe(0);
    });

    it('treats an unreadable stored hash as a wrong passphrase', async () => {
      await prisma.adminUser.update({
        where: { id: adminId },
        data: { passwordHash: 'x' },
      });
      const sid = await liveSession();
      await expect(passphraseStepUp(sid)).rejects.toMatchObject({
        status: 400,
      });
    });
  });

  describe('state and OTP expiry', () => {
    it('sendOtp reports expiresInSeconds 600', async () => {
      await enableOtp();
      const { session } = await sessions.create(adminId, {
        ...meta,
        loginMethod: 'password',
      });
      await expect(mfa.sendOtp(session.id, adminId)).resolves.toMatchObject({
        sentTo: 'ad***@example.com',
        resendAfterSeconds: 60,
        expiresInSeconds: 600,
      });
    });

    it('recoveryCodesRemaining counts only unused codes of this admin', async () => {
      await prisma.adminRecoveryCode.createMany({
        data: [
          { adminId, codeHash: 'h1' },
          { adminId, codeHash: 'h2' },
          { adminId, codeHash: 'h3', usedAt: new Date() },
          { adminId: otherAdminId, codeHash: 'h4' },
        ],
      });
      expect((await mfa.getState(adminId)).recoveryCodesRemaining).toBe(2);
      expect((await mfa.getState(otherAdminId)).recoveryCodesRemaining).toBe(1);
    });
  });

  describe('passkeys', () => {
    it('issues registration options bound to a stored single-use challenge', async () => {
      const { session } = await sessions.create(adminId, {
        ...meta,
        loginMethod: 'password',
      });
      await expect(
        mfa.passkeyRegistrationOptions(session.id, adminId),
      ).rejects.toMatchObject({
        response: { code: 'STEP_UP_REQUIRED', need: ['passphrase'] },
      });
      await passphraseStepUp(session.id);
      const options = await mfa.passkeyRegistrationOptions(session.id, adminId);
      expect(options.rp.id).toBe('localhost');
      expect(options.user.name).toBe('admin');
      const row = await prisma.adminSession.findUniqueOrThrow({
        where: { id: session.id },
      });
      expect(row.webauthnChallenge).toBe(options.challenge);
    });

    it('burns the challenge on a failed attempt', async () => {
      const { session } = await sessions.create(adminId, {
        ...meta,
        loginMethod: 'password',
      });
      await passphraseStepUp(session.id);
      await mfa.passkeyRegistrationOptions(session.id, adminId);
      await expect(
        mfa.passkeyRegistrationVerify(
          session.id,
          adminId,
          { id: 'x', rawId: 'x', type: 'public-key', response: {} },
          undefined,
          meta,
        ),
      ).rejects.toThrow('could not be verified');
      await expect(
        mfa.passkeyRegistrationVerify(session.id, adminId, {}, undefined, meta),
      ).rejects.toThrow('expired');
    });

    it('requires a step-up to add a passkey once MFA is on', async () => {
      await enableOtp();
      const sid = await loginWithOtp();
      await expect(
        mfa.passkeyRegistrationOptions(sid, adminId),
      ).rejects.toMatchObject({
        response: { code: 'STEP_UP_REQUIRED', need: ['passphrase', 'mfa'] },
      });
    });

    it('requires the passphrase step-up to add a passkey even with MFA off', async () => {
      const { session } = await sessions.create(adminId, {
        ...meta,
        loginMethod: 'password',
      });
      await expect(
        mfa.passkeyRegistrationVerify(session.id, adminId, {}, undefined, meta),
      ).rejects.toMatchObject({
        response: { code: 'STEP_UP_REQUIRED', need: ['passphrase'] },
      });
    });

    it('will not delete the last passkey while it is the active method, nor a foreign one', async () => {
      await prisma.adminPasskey.create({
        data: { adminId, credentialId: 'mine', publicKey: 'AAAA' },
      });
      await prisma.adminPasskey.create({
        data: {
          adminId: otherAdminId,
          credentialId: 'theirs',
          publicKey: 'AAAA',
        },
      });
      await prisma.adminUser.update({
        where: { id: adminId },
        data: { mfaMethod: 'passkey' },
      });
      const created = await sessions.create(adminId, {
        ...meta,
        loginMethod: 'password',
      });
      await prisma.adminSession.update({
        where: { id: created.session.id },
        data: {
          mfaVerifiedAt: new Date(),
          stepUpUntil: new Date(Date.now() + 60_000),
          passphraseStepUpUntil: new Date(Date.now() + 60_000),
        },
      });
      const mine = await prisma.adminPasskey.findFirstOrThrow({
        where: { adminId },
      });
      const theirs = await prisma.adminPasskey.findFirstOrThrow({
        where: { adminId: otherAdminId },
      });

      await expect(
        mfa.deletePasskey(created.session.id, adminId, mine.id, meta),
      ).rejects.toThrow('last passkey');
      await expect(
        mfa.deletePasskey(created.session.id, adminId, theirs.id, meta),
      ).rejects.toThrow();
      expect(await prisma.adminPasskey.count()).toBe(2);
    });

    it('ignores a passkey method that has no passkeys behind it', async () => {
      await prisma.adminUser.update({
        where: { id: adminId },
        data: { mfaMethod: 'passkey' },
      });
      const created = await sessions.create(adminId, {
        ...meta,
        loginMethod: 'password',
      });
      expect(created.mfaRequired).toBe(false);
    });
  });

  describe('activity', () => {
    it('lists newest first, honours the limit, and reports the previous login', async () => {
      await activity.record(adminId, 'login_success', meta, 'Password');
      await new Promise((r) => setTimeout(r, 15));
      await activity.record(adminId, 'login_failed', meta, 'Invalid password');
      await new Promise((r) => setTimeout(r, 15));
      const current = await sessions.create(adminId, {
        ...meta,
        loginMethod: 'password',
      });

      const list = await activity.list(adminId, 1);
      expect(list).toHaveLength(1);
      expect(list[0].type).toBe('login_failed');

      const previous = await activity.previousLogin(
        adminId,
        current.session.createdAt,
      );
      expect(previous).toBeInstanceOf(Date);
    });

    it("never returns another admin's events, and truncates long fields", async () => {
      await activity.record(otherAdminId, 'login_failed', meta, 'other');
      await activity.record(
        adminId,
        'login_failed',
        { userAgent: 'u'.repeat(500) },
        'd'.repeat(500),
      );
      const list = await activity.list(adminId);
      expect(list).toHaveLength(1);
      expect(list[0].detail).toHaveLength(200);
      const stored = await prisma.adminSecurityEvent.findFirstOrThrow({
        where: { adminId },
      });
      expect(stored.userAgent).toHaveLength(300);
      // The raw User-Agent never leaves the backend.
      expect(list[0]).not.toHaveProperty('userAgent');
    });

    it('never throws when the write fails', async () => {
      await expect(
        activity.record('no-such-admin', 'login_failed', meta),
      ).resolves.toBeUndefined();
    });
  });

  describe('TOTP ("Aplikasi Authenticator")', () => {
    async function enrollTotp() {
      const created = await sessions.create(adminId, {
        ...meta,
        loginMethod: 'password',
      });
      await passphraseStepUp(created.session.id);
      const { secret } = await mfa.totpSetup(created.session.id, adminId);
      // Confirms with the *previous* step's code (within totpConfirm's own
      // ±1-step window), leaving "now"'s code free for a test to use as if
      // some time had passed before the next login — same as the student
      // flow's own enrollTotp helper.
      await mfa.totpConfirm(
        created.session.id,
        adminId,
        secret,
        currentTotpCode(secret, Date.now() - 30_000),
        meta,
      );
      await mfa.setMethod(created.session.id, adminId, 'totp', meta);
      return { secret, sid: created.session.id };
    }

    it('setup returns a secret, an otpauth URI and a scannable QR — not yet enrolled', async () => {
      const created = await sessions.create(adminId, {
        ...meta,
        loginMethod: 'password',
      });
      await expect(
        mfa.totpSetup(created.session.id, adminId),
      ).rejects.toMatchObject({
        response: { code: 'STEP_UP_REQUIRED', need: ['passphrase'] },
      });
      await passphraseStepUp(created.session.id);
      const { secret, otpauthUri, qrDataUrl } = await mfa.totpSetup(
        created.session.id,
        adminId,
      );
      expect(secret).toMatch(/^[A-Z2-7]{32}$/);
      expect(otpauthUri).toContain('admin');
      expect(otpauthUri).toContain(`secret=${secret}`);
      expect(qrDataUrl).toMatch(/^data:image\/png;base64,/);
      expect((await mfa.getState(adminId)).totpEnabled).toBe(false);
    });

    it('refuses to confirm the wrong code', async () => {
      const created = await sessions.create(adminId, {
        ...meta,
        loginMethod: 'password',
      });
      await passphraseStepUp(created.session.id);
      const { secret } = await mfa.totpSetup(created.session.id, adminId);
      await expect(
        mfa.totpConfirm(created.session.id, adminId, secret, '000000', meta),
      ).rejects.toThrow();
      expect((await mfa.getState(adminId)).totpEnabled).toBe(false);
    });

    it('confirm enrols the account and lets it become the active method', async () => {
      await enrollTotp();
      const state = await mfa.getState(adminId);
      expect(state.totpEnabled).toBe(true);
      expect(state.method).toBe('totp');
    });

    it('logs in with a valid code from the enrolled device', async () => {
      const { secret } = await enrollTotp();
      const created = await sessions.create(adminId, {
        ...meta,
        loginMethod: 'password',
      });
      expect(sessions.classify(created.session, adminId)).toBe('mfa_pending');

      await mfa.verifyTotpCode(
        created.session.id,
        adminId,
        currentTotpCode(secret),
        meta,
      );
      const { session: refreshed } = await sessions.findSession(
        created.session.id,
        adminId,
      );
      expect(sessions.classify(refreshed, adminId)).toBe('active');
    });

    it('a real authenticator verification leaves a pending emailed code (and its guess counter) intact', async () => {
      const { secret } = await enrollTotp();
      const created = await sessions.create(adminId, {
        ...meta,
        loginMethod: 'password',
      });
      const pending = {
        otpHash: 'ab'.repeat(32),
        otpExpiresAt: new Date(Date.now() + 60_000),
      };
      await prisma.adminSession.update({
        where: { id: created.session.id },
        data: pending,
      });
      await mfa.verifyTotpCode(
        created.session.id,
        adminId,
        currentTotpCode(secret),
        meta,
      );
      const after = await prisma.adminSession.findUniqueOrThrow({
        where: { id: created.session.id },
      });
      expect(after.otpHash).toBe(pending.otpHash);
      expect(after.otpExpiresAt).not.toBeNull();
      // Only the factor check's own attempt: not reset to hand out fresh guesses.
      expect(after.otpAttempts).toBe(1);
    });

    it('refuses a code that was already used (replay)', async () => {
      const { secret } = await enrollTotp();
      const code = currentTotpCode(secret);
      const first = await sessions.create(adminId, {
        ...meta,
        loginMethod: 'password',
      });
      await mfa.verifyTotpCode(first.session.id, adminId, code, meta);

      const second = await sessions.create(adminId, {
        ...meta,
        loginMethod: 'password',
      });
      await expect(
        mfa.verifyTotpCode(second.session.id, adminId, code, meta),
      ).rejects.toThrow('already used');
    });

    it('refuses a wrong code and records the failure', async () => {
      await enrollTotp();
      const created = await sessions.create(adminId, {
        ...meta,
        loginMethod: 'password',
      });
      await expect(
        mfa.verifyTotpCode(created.session.id, adminId, '000000', meta),
      ).rejects.toThrow('Incorrect code');
      const events = await activity.list(adminId, 1);
      expect(events[0]).toMatchObject({
        type: 'mfa_failed',
        detail: 'Authenticator App',
      });
    });

    it('locks the session out after too many wrong guesses', async () => {
      await enrollTotp();
      const created = await sessions.create(adminId, {
        ...meta,
        loginMethod: 'password',
      });
      for (let i = 0; i < OTP_MAX_ATTEMPTS; i++) {
        await expect(
          mfa.verifyTotpCode(created.session.id, adminId, '000000', meta),
        ).rejects.toThrow();
      }
      await expect(
        mfa.verifyTotpCode(created.session.id, adminId, '000000', meta),
      ).rejects.toThrow('Too many attempts');
    });

    it('refuses setMethod("totp") until an authenticator is enrolled', async () => {
      const created = await sessions.create(adminId, {
        ...meta,
        loginMethod: 'password',
      });
      await passphraseStepUp(created.session.id);
      await expect(
        mfa.setMethod(created.session.id, adminId, 'totp', meta),
      ).rejects.toThrow('Set up the authenticator app first');
    });

    it('refuses reset while totp is the active method', async () => {
      const { secret, sid } = await enrollTotp();
      await mfa.verifyTotpCode(sid, adminId, currentTotpCode(secret), meta);
      await expect(mfa.totpReset(sid, adminId, meta)).rejects.toThrow(
        'Switch method',
      );
      expect((await mfa.getState(adminId)).totpEnabled).toBe(true);
    });

    it('allows reset after switching away, and the old code stops working', async () => {
      const { secret, sid } = await enrollTotp();
      await mfa.verifyTotpCode(sid, adminId, currentTotpCode(secret), meta);
      await mfa.setMethod(sid, adminId, 'none', meta);
      await mfa.totpReset(sid, adminId, meta);
      expect((await mfa.getState(adminId)).totpEnabled).toBe(false);

      await expect(mfa.setMethod(sid, adminId, 'totp', meta)).rejects.toThrow(
        'Set up the authenticator app first',
      );
      const freshLogin = await sessions.create(adminId, {
        ...meta,
        loginMethod: 'password',
      });
      await expect(
        mfa.verifyTotpCode(
          freshLogin.session.id,
          adminId,
          currentTotpCode(secret),
          meta,
        ),
      ).rejects.toThrow('not enabled');
    });

    it("keeps admins isolated: one account's code does not verify another's", async () => {
      const mine = await enrollTotp();
      await prisma.adminUser.update({
        where: { id: otherAdminId },
        data: { mfaMethod: 'none' },
      });
      const otherCreated = await sessions.create(otherAdminId, {
        ...meta,
        loginMethod: 'password',
      });
      await passphraseStepUp(otherCreated.session.id, otherAdminId);
      const other = await mfa.totpSetup(otherCreated.session.id, otherAdminId);
      await mfa.totpConfirm(
        otherCreated.session.id,
        otherAdminId,
        other.secret,
        currentTotpCode(other.secret, Date.now() - 30_000),
        meta,
      );
      await mfa.setMethod(otherCreated.session.id, otherAdminId, 'totp', meta);

      const otherLogin = await sessions.create(otherAdminId, {
        ...meta,
        loginMethod: 'password',
      });
      await expect(
        mfa.verifyTotpCode(
          otherLogin.session.id,
          otherAdminId,
          currentTotpCode(mine.secret),
          meta,
        ),
      ).rejects.toThrow('Incorrect code');
    });
  });

  describe('recovery codes', () => {
    const rowOf = (sid: string) =>
      prisma.adminSession.findUniqueOrThrow({ where: { id: sid } });
    const digest = (code: string, owner = adminId) =>
      recoveryCodeDigest('admin', owner, normalizeRecoveryCode(code)!);

    /** Turns email OTP on from a live session and hands back the codes. */
    async function enableWithCodes() {
      const { session } = await sessions.create(adminId, {
        ...meta,
        loginMethod: 'password',
      });
      await passphraseStepUp(session.id);
      const state = await mfa.setMethod(session.id, adminId, 'email_otp', meta);
      return { sid: session.id, codes: state.recoveryCodes! };
    }

    const pendingLogin = async () =>
      (await sessions.create(adminId, { ...meta, loginMethod: 'password' }))
        .session.id;

    it('enabling MFA from none returns 10 codes once; DB holds only digests (no plaintext match)', async () => {
      const { sid, codes } = await enableWithCodes();
      expect(codes).toHaveLength(10);
      expect(new Set(codes).size).toBe(10);
      for (const code of codes)
        expect(code).toMatch(/^[2-9A-Z]{5}-[2-9A-Z]{5}$/);

      const rows = await prisma.adminRecoveryCode.findMany({
        where: { adminId },
      });
      expect(rows).toHaveLength(10);
      const hashes = rows.map((r) => r.codeHash).sort();
      expect(hashes).toEqual(codes.map((c) => digest(c)).sort());
      for (const code of codes) {
        expect(hashes).not.toContain(code);
        expect(hashes).not.toContain(normalizeRecoveryCode(code));
      }
      expect((await activity.list(adminId)).map((e) => e.type)).toContain(
        'recovery_codes_generated',
      );
      // Part of the none -> method switch: marked so no separate "regenerated"
      // alert goes out next to the method-change one.
      await expect(
        prisma.adminSecurityEvent.findFirstOrThrow({
          where: { adminId, type: 'recovery_codes_generated' },
        }),
      ).resolves.toMatchObject({ detail: 'initial' });
      const state = await mfa.getState(adminId, sid);
      expect(state.recoveryCodesRemaining).toBe(10);
      expect('recoveryCodes' in state).toBe(false);
    });

    it('replaces leftover codes when MFA is enabled again', async () => {
      await prisma.adminRecoveryCode.create({
        data: { adminId, codeHash: 'leftover' },
      });
      await enableWithCodes();
      const rows = await prisma.adminRecoveryCode.findMany({
        where: { adminId },
      });
      expect(rows).toHaveLength(10);
      expect(rows.some((r) => r.codeHash === 'leftover')).toBe(false);
    });

    it('switching between two enabled methods returns no codes and keeps the old ones', async () => {
      const { sid, codes } = await enableWithCodes();
      await prisma.adminPasskey.create({
        data: { adminId, credentialId: 'cred-1', publicKey: 'pk' },
      });
      // The windows opened before MFA was on don't count for the MFA half.
      await prisma.adminSession.update({
        where: { id: sid },
        data: { passphraseStepUpUntil: null, stepUpUntil: null },
      });
      await passphraseStepUp(sid);
      await otpStepUp(sid);

      const result = await mfa.setMethod(sid, adminId, 'passkey', meta);
      expect(result.method).toBe('passkey');
      expect('recoveryCodes' in result).toBe(false);
      const rows = await prisma.adminRecoveryCode.findMany({
        where: { adminId },
      });
      expect(rows.map((r) => r.codeHash).sort()).toEqual(
        codes.map((c) => digest(c)).sort(),
      );
    });

    it('a code completes a pending login and also opens the MFA half of step-up', async () => {
      const { codes } = await enableWithCodes();
      const sid = await pendingLogin();
      const before = Date.now();

      await expect(
        mfa.verifyRecoveryCode(sid, adminId, codes[0], meta),
      ).resolves.toEqual({ purpose: 'login', remaining: 9 });

      const after = await rowOf(sid);
      expect(after.mfaVerifiedAt).toBeInstanceOf(Date);
      expect(after.otpAttempts).toBe(0);
      expect(after.stepUpUntil!.getTime()).toBeGreaterThanOrEqual(
        before + STEP_UP_MS,
      );
      expect(after.stepUpUntil!.getTime()).toBeLessThanOrEqual(
        Date.now() + STEP_UP_MS,
      );
      await expect(jwt.validate(payload(sid))).resolves.toMatchObject({
        sid,
      });

      const events = await activity.list(adminId);
      expect(events).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            type: 'recovery_code_used',
            detail: 'remaining: 9',
          }),
          expect.objectContaining({
            type: 'login_success',
            detail: 'Recovery code',
          }),
        ]),
      );

      // The deliberate recovery path: only the passphrase is left to give.
      await passphraseStepUp(sid);
      expect((await mfa.setMethod(sid, adminId, 'none', meta)).method).toBe(
        'none',
      );
    });

    it('works as the MFA half of a step-up on an active session', async () => {
      const { sid: first, codes } = await enableWithCodes();
      await prisma.adminSession.update({
        where: { id: first },
        data: { passphraseStepUpUntil: null, stepUpUntil: null },
      });
      await passphraseStepUp(first);
      await expect(
        mfa.setMethod(first, adminId, 'none', meta),
      ).rejects.toMatchObject({
        status: 403,
        response: { need: ['mfa'] },
      });
      await expect(
        mfa.verifyRecoveryCode(first, adminId, codes[1], meta),
      ).resolves.toEqual({ purpose: 'step_up', remaining: 9 });
      expect((await mfa.setMethod(first, adminId, 'none', meta)).method).toBe(
        'none',
      );
      // A step-up use records recovery_code_used but no login_success.
      const types = (await activity.list(adminId)).map((e) => e.type);
      expect(types).toContain('recovery_code_used');
      expect(types).not.toContain('login_success');
    });

    it('a used code is refused the second time', async () => {
      const { codes } = await enableWithCodes();
      const first = await pendingLogin();
      await mfa.verifyRecoveryCode(first, adminId, codes[0], meta);

      const second = await pendingLogin();
      await expect(
        mfa.verifyRecoveryCode(second, adminId, codes[0], meta),
      ).rejects.toMatchObject({ status: 400 });
      expect((await rowOf(second)).mfaVerifiedAt).toBeNull();
      expect((await mfa.getState(adminId)).recoveryCodesRemaining).toBe(9);
      expect((await activity.list(adminId)).map((e) => e.detail)).toContain(
        'Recovery code',
      );
    });

    it('parallel verify of the same code: exactly one fulfils', async () => {
      const { codes } = await enableWithCodes();
      const [a, b] = await Promise.all([pendingLogin(), pendingLogin()]);
      const results = await Promise.allSettled([
        mfa.verifyRecoveryCode(a, adminId, codes[0], meta),
        mfa.verifyRecoveryCode(b, adminId, codes[0], meta),
      ]);
      expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
      expect(results.filter((r) => r.status === 'rejected')).toHaveLength(1);
      expect((await mfa.getState(adminId)).recoveryCodesRemaining).toBe(9);
      const verified = await prisma.adminSession.count({
        where: { id: { in: [a, b] }, mfaVerifiedAt: { not: null } },
      });
      expect(verified).toBe(1);
    });

    it('wrong codes count against otpAttempts; the 6th try → 429', async () => {
      const { codes } = await enableWithCodes();
      const sid = await pendingLogin();
      const wrong = generateRecoveryCodes(1)[0];
      for (let i = 1; i <= OTP_MAX_ATTEMPTS; i += 1) {
        await expect(
          mfa.verifyRecoveryCode(sid, adminId, wrong, meta),
        ).rejects.toMatchObject({ status: 400 });
        expect((await rowOf(sid)).otpAttempts).toBe(i);
      }
      // Even a real code is turned away uncompared once the limit is passed.
      await expect(
        mfa.verifyRecoveryCode(sid, adminId, codes[0], meta),
      ).rejects.toMatchObject({
        status: 429,
        response: { message: 'Too many attempts. Sign in again.' },
      });
      expect((await mfa.getState(adminId)).recoveryCodesRemaining).toBe(10);
      expect((await rowOf(sid)).mfaVerifiedAt).toBeNull();
      const failures = (await activity.list(adminId)).filter(
        (e) => e.type === 'mfa_failed',
      );
      expect(failures).toHaveLength(OTP_MAX_ATTEMPTS);
      expect(failures.every((e) => e.detail === 'Recovery code')).toBe(true);
    });

    it('malformed input also costs an attempt', async () => {
      await enableWithCodes();
      const sid = await pendingLogin();
      await expect(
        mfa.verifyRecoveryCode(sid, adminId, 'not a code', meta),
      ).rejects.toMatchObject({ status: 400 });
      expect((await rowOf(sid)).otpAttempts).toBe(1);
    });

    it("normalised input ('abcde fghjk' lowercase of a real code) is accepted", async () => {
      const { codes } = await enableWithCodes();
      const sid = await pendingLogin();
      const typed = codes[0].toLowerCase().replace('-', ' ');
      expect(typed).toMatch(/^[2-9a-z]{5} [2-9a-z]{5}$/);
      await expect(
        mfa.verifyRecoveryCode(sid, adminId, typed, meta),
      ).resolves.toMatchObject({ purpose: 'login', remaining: 9 });
    });

    it('regenerate needs full step-up; old codes stop working, 10 new ones work', async () => {
      const { sid, codes: oldCodes } = await enableWithCodes();
      await prisma.adminSession.update({
        where: { id: sid },
        data: { passphraseStepUpUntil: null, stepUpUntil: null },
      });
      await expect(
        mfa.regenerateRecoveryCodes(sid, adminId, meta),
      ).rejects.toMatchObject({
        status: 403,
        response: { code: 'STEP_UP_REQUIRED', need: ['passphrase', 'mfa'] },
      });

      await passphraseStepUp(sid);
      await otpStepUp(sid);
      const result = await mfa.regenerateRecoveryCodes(sid, adminId, meta);
      expect(result.recoveryCodes).toHaveLength(10);
      expect(result.state.recoveryCodesRemaining).toBe(10);
      expect(result.state.stepUp.satisfied).toBe(true);
      expect(result.recoveryCodes.some((c) => oldCodes.includes(c))).toBe(
        false,
      );
      expect((await activity.list(adminId))[0]).toMatchObject({
        type: 'recovery_codes_generated',
      });
      // A regeneration is not the initial batch: its alert still goes out.
      await expect(
        prisma.adminSecurityEvent.findFirstOrThrow({
          where: { adminId, type: 'recovery_codes_generated', detail: null },
        }),
      ).resolves.toBeTruthy();

      const stale = await pendingLogin();
      await expect(
        mfa.verifyRecoveryCode(stale, adminId, oldCodes[0], meta),
      ).rejects.toMatchObject({ status: 400 });
      const fresh = await pendingLogin();
      await expect(
        mfa.verifyRecoveryCode(fresh, adminId, result.recoveryCodes[0], meta),
      ).resolves.toMatchObject({ remaining: 9 });
    });

    it('regenerate refuses a pending login and an account without MFA', async () => {
      await enableWithCodes();
      const pending = await pendingLogin();
      await expect(
        mfa.regenerateRecoveryCodes(pending, adminId, meta),
      ).rejects.toThrow('no longer valid');

      const { session } = await sessions.create(otherAdminId, {
        ...meta,
        loginMethod: 'password',
      });
      await passphraseStepUp(session.id, otherAdminId);
      await expect(
        mfa.regenerateRecoveryCodes(session.id, otherAdminId, meta),
      ).rejects.toMatchObject({ status: 400 });
      expect(
        await prisma.adminRecoveryCode.count({
          where: { adminId: otherAdminId },
        }),
      ).toBe(0);
    });

    it('turning MFA off deletes all codes; remaining = 0', async () => {
      const { sid } = await enableWithCodes();
      await prisma.adminSession.update({
        where: { id: sid },
        data: { passphraseStepUpUntil: null, stepUpUntil: null },
      });
      await passphraseStepUp(sid);
      await otpStepUp(sid);
      const state = await mfa.setMethod(sid, adminId, 'none', meta);
      expect(state.recoveryCodesRemaining).toBe(0);
      expect(await prisma.adminRecoveryCode.count({ where: { adminId } })).toBe(
        0,
      );
    });

    it("another admin's code is refused", async () => {
      await enableWithCodes();
      const theirs = generateRecoveryCodes(1)[0];
      await prisma.adminRecoveryCode.create({
        data: { adminId: otherAdminId, codeHash: digest(theirs, otherAdminId) },
      });
      const sid = await pendingLogin();
      await expect(
        mfa.verifyRecoveryCode(sid, adminId, theirs, meta),
      ).rejects.toMatchObject({ status: 400 });
      expect(
        await prisma.adminRecoveryCode.count({
          where: { adminId: otherAdminId, usedAt: null },
        }),
      ).toBe(1);
    });

    it('refuses a session that is not valid', async () => {
      const { codes } = await enableWithCodes();
      const sid = await pendingLogin();
      await sessions.end(adminId, sid);
      await expect(
        mfa.verifyRecoveryCode(sid, adminId, codes[0], meta),
      ).rejects.toThrow('no longer valid');
      expect((await mfa.getState(adminId)).recoveryCodesRemaining).toBe(10);
    });
  });

  describe('changePassword shares the session step-up counter', () => {
    let auth: AuthService;
    const row = (sid: string) =>
      prisma.adminSession.findUniqueOrThrow({ where: { id: sid } });
    const liveSession = async () =>
      (await sessions.create(adminId, { ...meta, loginMethod: 'password' }))
        .session.id;

    beforeEach(() => {
      auth = new AuthService(
        prisma as unknown as PrismaService,
        {} as never,
        {} as never,
        sessions,
        activity,
      );
    });

    it('five wrong current passwords revoke the session', async () => {
      const sid = await liveSession();
      for (let i = 1; i <= 4; i += 1) {
        await expect(
          auth.changePassword(adminId, 'wrong', 'a-new-secure-password', {
            currentSid: sid,
            meta,
          }),
        ).rejects.toMatchObject({
          status: 400,
          response: { message: 'Current password is incorrect' },
        });
        expect((await row(sid)).stepUpAttempts).toBe(i);
      }
      await expect(
        auth.changePassword(adminId, 'wrong', 'a-new-secure-password', {
          currentSid: sid,
          meta,
        }),
      ).rejects.toMatchObject({
        status: 401,
        response: { message: 'Too many attempts. Sign in again.' },
      });
      expect((await row(sid)).revokedAt).toBeInstanceOf(Date);
      await expect(jwt.validate(payload(sid))).rejects.toThrow();
      const failures = (await activity.list(adminId)).filter(
        (e) => e.type === 'step_up_failed',
      );
      expect(failures).toHaveLength(5);
      // The password was never changed.
      const admin = await prisma.adminUser.findUniqueOrThrow({
        where: { id: adminId },
      });
      expect(admin.passwordHash).toBe(passwordHash);
    });

    it('shares the counter with the passphrase step-up', async () => {
      const sid = await liveSession();
      for (let i = 0; i < 3; i += 1) {
        await expect(
          mfa.verifyPassphraseStepUp(sid, adminId, 'nope', meta),
        ).rejects.toMatchObject({ status: 400 });
      }
      await expect(
        auth.changePassword(adminId, 'wrong', 'a-new-secure-password', {
          currentSid: sid,
          meta,
        }),
      ).rejects.toMatchObject({ status: 400 });
      await expect(
        auth.changePassword(adminId, 'wrong', 'a-new-secure-password', {
          currentSid: sid,
          meta,
        }),
      ).rejects.toMatchObject({ status: 401 });
      expect((await row(sid)).revokedAt).toBeInstanceOf(Date);
    });

    describe('with MFA on, the MFA half is required too', () => {
      /** Turns email-OTP MFA on (any method would do) and returns the codes. */
      async function mfaOn() {
        const sid = await liveSession();
        await passphraseStepUp(sid);
        const state = await mfa.setMethod(sid, adminId, 'email_otp', meta);
        return { sid, codes: state.recoveryCodes! };
      }
      const hashNow = async () =>
        (await prisma.adminUser.findUniqueOrThrow({ where: { id: adminId } }))
          .passwordHash;

      it('no fresh MFA check: 403 need [mfa], no attempt counted, nothing recorded, password unchanged', async () => {
        const { sid } = await mfaOn();
        await expect(
          auth.changePassword(adminId, 'wrong', 'a-new-secure-password', {
            currentSid: sid,
            meta,
          }),
        ).rejects.toMatchObject({
          status: 403,
          response: { code: 'STEP_UP_REQUIRED', need: ['mfa'] },
        });
        await expect(
          auth.changePassword(adminId, PASSPHRASE, 'a-new-secure-password', {
            currentSid: sid,
            meta,
          }),
        ).rejects.toMatchObject({ status: 403 });
        expect((await row(sid)).stepUpAttempts).toBe(0);
        expect(
          (await activity.list(adminId)).filter(
            (e) => e.type === 'step_up_failed',
          ),
        ).toHaveLength(0);
        expect(await hashNow()).toBe(passwordHash);
      });

      it('a revoked or still-MFA-pending session with the right password: 401, not 403, password unchanged', async () => {
        const { sid: revoked } = await mfaOn();
        await sessions.end(adminId, revoked);
        await expect(
          auth.changePassword(adminId, PASSPHRASE, 'a-new-secure-password', {
            currentSid: revoked,
            meta,
          }),
        ).rejects.toMatchObject({
          status: 401,
          response: { message: 'Session is no longer valid. Sign in again.' },
        });

        const pending = await liveSession(); // MFA is on: a new login is pending
        await expect(
          auth.changePassword(adminId, PASSPHRASE, 'a-new-secure-password', {
            currentSid: pending,
            meta,
          }),
        ).rejects.toMatchObject({ status: 401 });
        expect((await row(pending)).stepUpAttempts).toBe(0);
        expect(await hashNow()).toBe(passwordHash);
      });

      it('an expired MFA half does not count', async () => {
        const { sid } = await mfaOn();
        await prisma.adminSession.update({
          where: { id: sid },
          data: { stepUpUntil: new Date(Date.now() - 1_000) },
        });
        await expect(
          auth.changePassword(adminId, PASSPHRASE, 'a-new-secure-password', {
            currentSid: sid,
            meta,
          }),
        ).rejects.toMatchObject({
          status: 403,
          response: { need: ['mfa'] },
        });
        expect(await hashNow()).toBe(passwordHash);
      });

      it('a real recovery-code verification opens the MFA half; the current password is the other half', async () => {
        const { codes } = await mfaOn();
        const sid = await liveSession(); // new login: MFA pending
        await mfa.verifyRecoveryCode(sid, adminId, codes[0], meta);
        await expect(
          auth.changePassword(adminId, 'wrong', 'a-new-secure-password', {
            currentSid: sid,
            meta,
          }),
        ).rejects.toMatchObject({ status: 400 });
        await expect(
          auth.changePassword(adminId, PASSPHRASE, 'a-new-secure-password', {
            currentSid: sid,
            meta,
          }),
        ).resolves.toMatchObject({ success: true });
        expect(await hashNow()).not.toBe(passwordHash);
      });

      it('a real authenticator-app step-up verification opens the MFA half', async () => {
        const sid = await liveSession();
        await passphraseStepUp(sid);
        const { secret } = await mfa.totpSetup(sid, adminId);
        await mfa.totpConfirm(
          sid,
          adminId,
          secret,
          currentTotpCode(secret, Date.now() - 30_000),
          meta,
        );
        await mfa.setMethod(sid, adminId, 'totp', meta);

        await expect(
          auth.changePassword(adminId, PASSPHRASE, 'a-new-secure-password', {
            currentSid: sid,
            meta,
          }),
        ).rejects.toMatchObject({ status: 403, response: { need: ['mfa'] } });
        await mfa.verifyTotpCode(sid, adminId, currentTotpCode(secret), meta);
        await expect(
          auth.changePassword(adminId, PASSPHRASE, 'a-new-secure-password', {
            currentSid: sid,
            meta,
          }),
        ).resolves.toMatchObject({ success: true });
        expect(await hashNow()).not.toBe(passwordHash);
      });
    });

    it('refuses a revoked session or a missing sid even with the right password', async () => {
      const sid = await liveSession();
      await sessions.end(adminId, sid);
      await expect(
        auth.changePassword(adminId, PASSPHRASE, 'a-new-secure-password', {
          currentSid: sid,
          meta,
        }),
      ).rejects.toMatchObject({
        status: 401,
        response: { message: 'Session is no longer valid. Sign in again.' },
      });
      await expect(
        auth.changePassword(adminId, PASSPHRASE, 'a-new-secure-password', {
          meta,
        }),
      ).rejects.toMatchObject({ status: 401 });
      const admin = await prisma.adminUser.findUniqueOrThrow({
        where: { id: adminId },
      });
      expect(admin.passwordHash).toBe(passwordHash);
    });

    it('a correct current password resets the counter', async () => {
      const sid = await liveSession();
      for (let i = 0; i < 3; i += 1) {
        await expect(
          auth.changePassword(adminId, 'wrong', 'a-new-secure-password', {
            currentSid: sid,
            meta,
          }),
        ).rejects.toMatchObject({ status: 400 });
      }
      expect((await row(sid)).stepUpAttempts).toBe(3);
      await expect(
        auth.changePassword(adminId, PASSPHRASE, 'a-new-secure-password', {
          currentSid: sid,
          meta,
        }),
      ).resolves.toMatchObject({ success: true });
      const after = await row(sid);
      expect(after.stepUpAttempts).toBe(0);
      expect(after.revokedAt).toBeNull();
    });
  });
});
