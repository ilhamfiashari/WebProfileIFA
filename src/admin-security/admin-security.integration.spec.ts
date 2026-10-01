import { UnauthorizedException } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { execFileSync } from 'child_process';
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { JwtStrategy } from '../auth/strategies/jwt.strategy';
import { currentTotpCode } from '../common/totp';
import type { PrismaService } from '../prisma/prisma.service';
import { OTP_MAX_ATTEMPTS } from '../user-account/user-account.constants';
import type { UserAccountMailer } from '../user-account/user-account-mailer';
import { AdminActivityService } from './admin-activity.service';
import { AdminMfaService } from './admin-mfa.service';
import { AdminSessionsService } from './admin-sessions.service';
import { adminSessionLifetimeMs } from './admin-security.constants';
import { JwtMfaStrategy } from './jwt-mfa.strategy';

// Real SQLite + the real migrations, as for user-account: the guarantees here
// (a password alone reaching nothing, atomic attempt counting, single-use
// challenges) live in the queries, which a mocked client would only echo.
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
    await prisma.adminSession.deleteMany();
    await prisma.adminPasskey.deleteMany();
    await prisma.adminUser.deleteMany();
    adminId = (
      await prisma.adminUser.create({
        data: { username: 'admin', passwordHash: 'x' },
      })
    ).id;
    otherAdminId = (
      await prisma.adminUser.create({
        data: { username: 'other', passwordHash: 'x' },
      })
    ).id;

    const db = prisma as unknown as PrismaService;
    sessions = new AdminSessionsService(db);
    activity = new AdminActivityService(db);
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
    it('turns email OTP on from a live session without a step-up', async () => {
      const { session } = await sessions.create(adminId, {
        ...meta,
        loginMethod: 'password',
      });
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
        response: { code: 'STEP_UP_REQUIRED' },
      });

      await prisma.adminSession.update({
        where: { id: sid },
        data: { otpLastSentAt: new Date(Date.now() - 120_000) },
      });
      await mfa.sendOtp(sid, adminId);
      expect(sent.at(-1)!.purpose).toBe('step_up');
      await mfa.verifyOtp(sid, adminId, sent.at(-1)!.code, meta);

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
      await expect(
        mfa.setMethod(session.id, adminId, 'passkey', meta),
      ).rejects.toThrow('Register a passkey');
    });
  });

  describe('passkeys', () => {
    it('issues registration options bound to a stored single-use challenge', async () => {
      const { session } = await sessions.create(adminId, {
        ...meta,
        loginMethod: 'password',
      });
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
      ).rejects.toMatchObject({ response: { code: 'STEP_UP_REQUIRED' } });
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
      await expect(
        mfa.setMethod(created.session.id, adminId, 'totp', meta),
      ).rejects.toThrow('Set up the authenticator app first');
    });

    it('refuses reset while totp is the active method', async () => {
      const { sid } = await enrollTotp();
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
});
