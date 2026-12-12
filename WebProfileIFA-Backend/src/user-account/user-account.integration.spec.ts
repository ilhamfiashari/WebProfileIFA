import { ExecutionContext, HttpException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaClient } from '@prisma/client';
import { execFileSync } from 'child_process';
import { mkdtempSync, rmSync } from 'fs';
import { SignJWT } from 'jose';
import { tmpdir } from 'os';
import { join } from 'path';
import { hashPassword } from '../common/password-hash';
import {
  generateRecoveryCodes,
  normalizeRecoveryCode,
  recoveryCodeDigest,
} from '../common/recovery-codes';
import { encryptSecret } from '../common/secret-crypto';
import { currentTotpCode } from '../common/totp';
import type { PrismaService } from '../prisma/prisma.service';
import { describeUserAgent } from './user-agent';
import { ActiveSessionGuard, SessionPolicy } from './active-session.guard';
import { UserAccountMailer } from './user-account-mailer';
import { UserActivityService } from './user-activity.service';
import { UserMfaService } from './user-mfa.service';
import {
  UserPassphraseService,
  validatePassphrase,
} from './user-passphrase.service';
import {
  SERVICE_TOKEN_AUDIENCE,
  SERVICE_TOKEN_ISSUER,
  UserServiceGuard,
} from './user-service.guard';
import { UserSessionsService } from './user-sessions.service';
import { UserSettingsService } from './user-settings.service';
import {
  OTP_MAX_ATTEMPTS,
  OTP_TTL_MS,
  STEP_UP_MS,
  TOTP_SECRET_PURPOSE,
} from './user-account.constants';
import type { SecurityAlertService } from '../security-alerts/security-alert.service';

const noAlerts = {
  onEvent: () => Promise.resolve(),
  onLoginLocated: () => Promise.resolve(),
} as unknown as SecurityAlertService;

// Real SQLite + the real migrations: the guarantees worth testing here
// (atomic attempt counting, single-use challenges, per-email scoping) live in
// the queries, which a mocked Prisma client would only echo back.
const SECRET = 'test-secret-that-is-at-least-32-characters-long';
const ALICE = 'alice@student.itera.ac.id';
const BOB = 'bob@student.itera.ac.id';
const PASS = 'correct horse battery staple';
const NEW_PASS = 'a different long passphrase 42';

describe('user-account', () => {
  let workDir: string;
  let prisma: PrismaClient;
  let sessions: UserSessionsService;
  let mfa: UserMfaService;
  let passphrase: UserPassphraseService;
  let settings: UserSettingsService;
  let activity: UserActivityService;
  let sentCodes: { to: string; code: string; purpose: string }[];
  const mailer = {
    sendVerificationCode: jest.fn(),
    notifyAdminAccountDeletionRequest: jest.fn().mockResolvedValue(undefined),
  };

  beforeAll(() => {
    process.env.INTERNAL_API_SECRET = SECRET;
    process.env.ADMIN_EMAIL = 'owner@example.com';
    process.env.FRONTEND_URL = 'http://localhost:3001';
    // encryptSecret/decryptSecret (the TOTP secret column) derive their key
    // from this.
    process.env.JWT_SECRET = 'jwt-secret-for-tests';
    workDir = mkdtempSync(join(tmpdir(), 'user-account-spec-'));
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
    sentCodes = [];
    mailer.sendVerificationCode.mockReset();
    mailer.sendVerificationCode.mockImplementation(
      (to: string, code: string, purpose: string) => {
        sentCodes.push({ to, code, purpose });
        return Promise.resolve();
      },
    );
    for (const table of [
      'userSession',
      'userPasskey',
      'userSecuritySetting',
      'userSecurityEvent',
      'userRecoveryCode',
      'accountDeletionRequest',
      'thesisStudent',
    ] as const) {
      await (
        prisma[table] as unknown as { deleteMany: () => Promise<unknown> }
      ).deleteMany();
    }
    const db = prisma as unknown as PrismaService;
    sessions = new UserSessionsService(db);
    activity = new UserActivityService(db, noAlerts);
    mfa = new UserMfaService(
      db,
      sessions,
      mailer as unknown as UserAccountMailer,
      activity,
    );
    passphrase = new UserPassphraseService(db, sessions, mfa, activity);
    settings = new UserSettingsService(
      db,
      mfa,
      sessions,
      mailer as unknown as UserAccountMailer,
      activity,
      passphrase,
    );
  });

  async function enableOtp(email: string) {
    await prisma.userSecuritySetting.create({
      data: { email, mfaMethod: 'email_otp' },
    });
  }

  /** Logs in and clears the OTP prompt, returning an active session id. */
  async function loginWithOtp(email: string) {
    const created = await sessions.createSession(email, {});
    await mfa.sendOtp(created.sessionId, email);
    await mfa.verifyOtp(created.sessionId, email, sentCodes.at(-1)!.code);
    // The resend cooldown is per session; a new login starts fresh anyway.
    return created.sessionId;
  }

  /** A fresh MFA-less login that already holds the passphrase half. */
  async function stepUpSession(email: string) {
    const created = await sessions.createSession(email, {});
    await passphrase.setPassphrase(
      created.sessionId,
      email,
      { passphrase: PASS },
      {},
    );
    await passphrase.verifyStepUp(created.sessionId, email, PASS, {});
    return created.sessionId;
  }

  /** The MFA half of step-up through the emailed code. */
  async function otpStepUp(sid: string, email: string) {
    await prisma.userSession.update({
      where: { id: sid },
      data: { otpLastSentAt: new Date(Date.now() - 120_000) },
    });
    await mfa.sendOtp(sid, email);
    await mfa.verifyOtp(sid, email, sentCodes.at(-1)!.code);
  }

  describe('UserServiceGuard', () => {
    const guard = new UserServiceGuard();

    function contextFor(authorization?: string) {
      const request: Record<string, unknown> = {
        headers: authorization ? { authorization } : {},
      };
      return {
        request,
        context: {
          switchToHttp: () => ({ getRequest: () => request }),
        } as unknown as ExecutionContext,
      };
    }

    function sign(
      claims: { sub?: string; sid?: string },
      overrides: {
        iss?: string;
        aud?: string;
        exp?: string | number;
        key?: string;
      } = {},
    ) {
      return new SignJWT({ sid: claims.sid })
        .setProtectedHeader({ alg: 'HS256' })
        .setSubject(claims.sub ?? ALICE)
        .setIssuer(overrides.iss ?? SERVICE_TOKEN_ISSUER)
        .setAudience(overrides.aud ?? SERVICE_TOKEN_AUDIENCE)
        .setIssuedAt()
        .setExpirationTime(overrides.exp ?? '30s')
        .sign(new TextEncoder().encode(overrides.key ?? SECRET));
    }

    it('accepts a valid token and lower-cases the subject', async () => {
      const { context, request } = contextFor(
        `Bearer ${await sign({ sub: 'Alice@Student.Itera.ac.id', sid: 's1' })}`,
      );
      await expect(guard.canActivate(context)).resolves.toBe(true);
      expect(request.serviceUser).toEqual({ email: ALICE, sid: 's1' });
    });

    it.each([
      ['no header', undefined],
      ['a malformed token', 'Bearer not-a-jwt'],
    ])('rejects %s', async (_label, header) => {
      await expect(
        guard.canActivate(contextFor(header).context),
      ).rejects.toThrow();
    });

    it('rejects a token signed with another secret', async () => {
      const token = await sign(
        {},
        { key: 'another-secret-that-is-also-32-chars-long!' },
      );
      await expect(
        guard.canActivate(contextFor(`Bearer ${token}`).context),
      ).rejects.toThrow();
    });

    it('rejects the wrong audience, wrong issuer, or an expired token', async () => {
      for (const overrides of [
        { aud: 'somebody-else' },
        { iss: 'somebody-else' },
        { exp: Math.floor(Date.now() / 1000) - 10 },
      ]) {
        const token = await sign({}, overrides);
        await expect(
          guard.canActivate(contextFor(`Bearer ${token}`).context),
        ).rejects.toThrow();
      }
    });

    it('fails closed when the shared secret is missing or too short', async () => {
      const token = await sign({});
      process.env.INTERNAL_API_SECRET = 'short';
      try {
        await expect(
          guard.canActivate(contextFor(`Bearer ${token}`).context),
        ).rejects.toThrow('belum dikonfigurasi');
      } finally {
        process.env.INTERNAL_API_SECRET = SECRET;
      }
    });
  });

  describe('ActiveSessionGuard', () => {
    class Handlers {
      standard(this: void) {}
      @SessionPolicy('any')
      prompt(this: void) {}
      @SessionPolicy('none')
      open(this: void) {}
    }
    const handlers = new Handlers();

    function run(
      handler: () => void,
      user: { email: string; sid?: string } | undefined,
    ) {
      const guard = new ActiveSessionGuard(new Reflector(), sessions);
      return guard.canActivate({
        getHandler: () => handler,
        getClass: () => Handlers,
        switchToHttp: () => ({ getRequest: () => ({ serviceUser: user }) }),
      } as unknown as ExecutionContext);
    }

    it('lets a live session through', async () => {
      const created = await sessions.createSession(ALICE, {});
      await expect(
        run(handlers.standard, { email: ALICE, sid: created.sessionId }),
      ).resolves.toBe(true);
    });

    it('refuses a revoked session, an unknown one, and a missing one', async () => {
      const created = await sessions.createSession(ALICE, {});
      await sessions.revoke(ALICE, created.sessionId);
      for (const sid of [created.sessionId, 'no-such-session', undefined]) {
        await expect(
          run(handlers.standard, { email: ALICE, sid }),
        ).rejects.toThrow('Sesi tidak valid');
      }
    });

    it("refuses a session id presented under someone else's email", async () => {
      const created = await sessions.createSession(ALICE, {});
      await expect(
        run(handlers.standard, { email: BOB, sid: created.sessionId }),
      ).rejects.toThrow('Sesi tidak valid');
    });

    it('keeps a session that is still on the MFA prompt away from ordinary endpoints', async () => {
      await enableOtp(ALICE);
      const created = await sessions.createSession(ALICE, {});
      const user = { email: ALICE, sid: created.sessionId };

      await expect(run(handlers.standard, user)).rejects.toThrow();
      await expect(run(handlers.prompt, user)).resolves.toBe(true);
    });

    it('does not apply to endpoints that create or inspect sessions', async () => {
      await expect(run(handlers.open, { email: ALICE })).resolves.toBe(true);
    });
  });

  describe('sessions', () => {
    it('creates an immediately-active session when MFA is off', async () => {
      const created = await sessions.createSession(ALICE, { userAgent: 'x' });
      expect(created.mfaRequired).toBe(false);
      await expect(
        sessions.check(created.sessionId, ALICE),
      ).resolves.toMatchObject({
        state: 'active',
      });
    });

    it('never honours a session id for a different email', async () => {
      const created = await sessions.createSession(ALICE, {});
      await expect(
        sessions.check(created.sessionId, BOB),
      ).resolves.toMatchObject({
        state: 'invalid',
      });
      await expect(sessions.revoke(BOB, created.sessionId)).rejects.toThrow(
        'Sesi tidak ditemukan',
      );
      await expect(
        sessions.check(created.sessionId, ALICE),
      ).resolves.toMatchObject({
        state: 'active',
      });
    });

    it('treats a revoked session as invalid and drops it from the list', async () => {
      const a = await sessions.createSession(ALICE, {});
      const b = await sessions.createSession(ALICE, {});
      await sessions.revoke(ALICE, a.sessionId);

      await expect(sessions.check(a.sessionId, ALICE)).resolves.toMatchObject({
        state: 'invalid',
      });
      const list = await sessions.list(ALICE, b.sessionId);
      expect(list.map((item) => item.id)).toEqual([b.sessionId]);
      expect(list[0].current).toBe(true);
    });

    it('revoke-others keeps only the current session', async () => {
      const current = await sessions.createSession(ALICE, {});
      await sessions.createSession(ALICE, {});
      await sessions.createSession(ALICE, {});
      const other = await sessions.createSession(BOB, {});

      await expect(
        sessions.revokeOthers(ALICE, current.sessionId),
      ).resolves.toEqual({
        revoked: 2,
      });
      await expect(
        sessions.check(current.sessionId, ALICE),
      ).resolves.toMatchObject({
        state: 'active',
      });
      // Another account's login is untouched.
      await expect(sessions.check(other.sessionId, BOB)).resolves.toMatchObject(
        {
          state: 'active',
        },
      );
    });

    it('ends a session that has sat idle past the window', async () => {
      const created = await sessions.createSession(ALICE, {});
      await prisma.userSession.update({
        where: { id: created.sessionId },
        data: { lastSeenAt: new Date(Date.now() - 3 * 60 * 60_000) },
      });
      await expect(
        sessions.check(created.sessionId, ALICE),
      ).resolves.toMatchObject({
        state: 'invalid',
      });
    });

    it('ends a session past its absolute ceiling', async () => {
      const created = await sessions.createSession(ALICE, {});
      await prisma.userSession.update({
        where: { id: created.sessionId },
        data: { expiresAt: new Date(Date.now() - 1000) },
      });
      await expect(
        sessions.check(created.sessionId, ALICE),
      ).resolves.toMatchObject({
        state: 'invalid',
      });
    });

    it('caps concurrent sessions by dropping the oldest', async () => {
      const first = await sessions.createSession(ALICE, {});
      for (let index = 0; index < 10; index += 1) {
        await sessions.createSession(ALICE, {});
      }
      await expect(
        sessions.check(first.sessionId, ALICE),
      ).resolves.toMatchObject({
        state: 'invalid',
      });
      expect(await sessions.list(ALICE, undefined)).toHaveLength(10);
    });

    it('activeEmailSet only counts emails with a real, live session', async () => {
      const alice = await sessions.createSession(ALICE, {});
      await sessions.createSession(BOB, {});
      const idle = await sessions.createSession('idle@example.com', {});
      await prisma.userSession.update({
        where: { id: idle.sessionId },
        data: { lastSeenAt: new Date(Date.now() - 3 * 60 * 60_000) },
      });
      await sessions.revoke(BOB, (await sessions.list(BOB, undefined))[0].id);
      await enableOtp('pending@example.com');
      await sessions.createSession('pending@example.com', {});

      const active = await sessions.activeEmailSet();

      expect(active.has(ALICE)).toBe(true);
      expect(active.has(BOB)).toBe(false);
      expect(active.has('idle@example.com')).toBe(false);
      expect(active.has('pending@example.com')).toBe(false);
      expect(active.size).toBe(1);
      // Confirms the fixture actually created Alice's session, not a fluke.
      expect(alice.mfaRequired).toBe(false);
    });
  });

  describe('MFA login gate', () => {
    it('starts a session as pending, and pending sessions are not listed', async () => {
      await enableOtp(ALICE);
      const created = await sessions.createSession(ALICE, {});

      expect(created).toMatchObject({
        mfaRequired: true,
        mfaMethod: 'email_otp',
      });
      await expect(
        sessions.check(created.sessionId, ALICE),
      ).resolves.toMatchObject({
        state: 'mfa_pending',
        mfaMethod: 'email_otp',
      });
      expect(await sessions.list(ALICE, created.sessionId)).toEqual([]);
    });

    it('expires a session that never completes the prompt', async () => {
      await enableOtp(ALICE);
      const created = await sessions.createSession(ALICE, {});
      await prisma.userSession.update({
        where: { id: created.sessionId },
        data: { createdAt: new Date(Date.now() - 11 * 60_000) },
      });
      await expect(
        sessions.check(created.sessionId, ALICE),
      ).resolves.toMatchObject({
        state: 'invalid',
      });
    });

    it('never requires MFA for the site owner, even with a stray row', async () => {
      await enableOtp('owner@example.com');
      const created = await sessions.createSession('owner@example.com', {});
      expect(created.mfaRequired).toBe(false);
    });

    it('sends a code, accepts it once, and activates the session', async () => {
      await enableOtp(ALICE);
      const created = await sessions.createSession(ALICE, {});

      await expect(
        mfa.sendOtp(created.sessionId, ALICE),
      ).resolves.toMatchObject({
        sentTo: 'al***@student.itera.ac.id',
      });
      expect(sentCodes).toHaveLength(1);
      expect(sentCodes[0]).toMatchObject({ to: ALICE, purpose: 'login' });
      expect(sentCodes[0].code).toMatch(/^\d{6}$/);

      await expect(
        mfa.verifyOtp(created.sessionId, ALICE, sentCodes[0].code),
      ).resolves.toEqual({ purpose: 'login' });
      await expect(
        sessions.check(created.sessionId, ALICE),
      ).resolves.toMatchObject({
        state: 'active',
      });

      // Single use: the same code can't be replayed.
      await expect(
        mfa.verifyOtp(created.sessionId, ALICE, sentCodes[0].code),
      ).rejects.toThrow('tidak valid');
    });

    it('stores only a hash, never the code itself', async () => {
      await enableOtp(ALICE);
      const created = await sessions.createSession(ALICE, {});
      await mfa.sendOtp(created.sessionId, ALICE);

      const row = await prisma.userSession.findUniqueOrThrow({
        where: { id: created.sessionId },
      });
      expect(row.otpHash).toBeTruthy();
      expect(row.otpHash).not.toContain(sentCodes[0].code);
    });

    it('locks the code after too many wrong guesses, even if the next is right', async () => {
      await enableOtp(ALICE);
      const created = await sessions.createSession(ALICE, {});
      await mfa.sendOtp(created.sessionId, ALICE);
      const correct = sentCodes[0].code;
      const wrong = correct === '000000' ? '111111' : '000000';

      for (let attempt = 0; attempt < 5; attempt += 1) {
        await expect(
          mfa.verifyOtp(created.sessionId, ALICE, wrong),
        ).rejects.toThrow();
      }
      await expect(
        mfa.verifyOtp(created.sessionId, ALICE, correct),
      ).rejects.toThrow();
      await expect(
        sessions.check(created.sessionId, ALICE),
      ).resolves.toMatchObject({
        state: 'mfa_pending',
      });
    });

    it('counts parallel guesses atomically', async () => {
      await enableOtp(ALICE);
      const created = await sessions.createSession(ALICE, {});
      await mfa.sendOtp(created.sessionId, ALICE);
      const correct = sentCodes[0].code;
      const wrong = correct === '000000' ? '111111' : '000000';

      await Promise.allSettled(
        Array.from({ length: 12 }, () =>
          mfa.verifyOtp(created.sessionId, ALICE, wrong),
        ),
      );
      const row = await prisma.userSession.findUniqueOrThrow({
        where: { id: created.sessionId },
      });
      // Every attempt was counted; none past the limit were compared.
      expect(row.otpAttempts).toBe(12);
      await expect(
        mfa.verifyOtp(created.sessionId, ALICE, correct),
      ).rejects.toThrow();
    });

    it('rejects an expired code', async () => {
      await enableOtp(ALICE);
      const created = await sessions.createSession(ALICE, {});
      await mfa.sendOtp(created.sessionId, ALICE);
      await prisma.userSession.update({
        where: { id: created.sessionId },
        data: { otpExpiresAt: new Date(Date.now() - 1000) },
      });
      await expect(
        mfa.verifyOtp(created.sessionId, ALICE, sentCodes[0].code),
      ).rejects.toThrow('kedaluwarsa');
    });

    it('binds a code to its own session, so a copied hash is useless elsewhere', async () => {
      await enableOtp(ALICE);
      const one = await sessions.createSession(ALICE, {});
      const two = await sessions.createSession(ALICE, {});
      await mfa.sendOtp(one.sessionId, ALICE);
      const codeForOne = sentCodes[0].code;

      // Give session two session one's stored hash: the same code must still
      // fail there, because the digest includes the session id.
      const oneRow = await prisma.userSession.findUniqueOrThrow({
        where: { id: one.sessionId },
      });
      await prisma.userSession.update({
        where: { id: two.sessionId },
        data: { otpHash: oneRow.otpHash, otpExpiresAt: oneRow.otpExpiresAt },
      });

      await expect(
        mfa.verifyOtp(two.sessionId, ALICE, codeForOne),
      ).rejects.toThrow('Kode salah');
    });

    it('throttles resends and caps total sends per session', async () => {
      await enableOtp(ALICE);
      const created = await sessions.createSession(ALICE, {});
      await mfa.sendOtp(created.sessionId, ALICE);

      await expect(mfa.sendOtp(created.sessionId, ALICE)).rejects.toMatchObject(
        {
          status: 429,
        },
      );

      for (let sent = 1; sent < 5; sent += 1) {
        await prisma.userSession.update({
          where: { id: created.sessionId },
          data: { otpLastSentAt: new Date(Date.now() - 120_000) },
        });
        await mfa.sendOtp(created.sessionId, ALICE);
      }
      await prisma.userSession.update({
        where: { id: created.sessionId },
        data: { otpLastSentAt: new Date(Date.now() - 120_000) },
      });
      await expect(mfa.sendOtp(created.sessionId, ALICE)).rejects.toMatchObject(
        {
          status: 429,
        },
      );
    });

    it('surfaces a mail failure and leaves no usable code behind', async () => {
      await enableOtp(ALICE);
      const created = await sessions.createSession(ALICE, {});
      mailer.sendVerificationCode.mockRejectedValueOnce(new Error('smtp down'));

      await expect(
        mfa.sendOtp(created.sessionId, ALICE),
      ).rejects.toBeInstanceOf(HttpException);
      const row = await prisma.userSession.findUniqueOrThrow({
        where: { id: created.sessionId },
      });
      expect(row.otpHash).toBeNull();
    });

    it("refuses OTP endpoints when the account's method is not email OTP", async () => {
      const created = await sessions.createSession(ALICE, {});
      await expect(mfa.sendOtp(created.sessionId, ALICE)).rejects.toThrow(
        'tidak aktif',
      );
    });
  });

  describe('changing MFA settings', () => {
    it('lets a session that has passed the passphrase step-up turn email OTP on', async () => {
      const sid = await stepUpSession(ALICE);
      const state = await mfa.setMethod(sid, ALICE, 'email_otp');
      expect(state.method).toBe('email_otp');
    });

    it('refuses even the first MFA enrolment without the passphrase half', async () => {
      const created = await sessions.createSession(ALICE, {});
      await expect(
        mfa.setMethod(created.sessionId, ALICE, 'email_otp'),
      ).rejects.toMatchObject({
        status: 403,
        response: { code: 'STEP_UP_REQUIRED', need: ['passphrase_setup'] },
      });
    });

    it('demands a fresh verification to turn MFA off, then accepts one', async () => {
      await enableOtp(ALICE);
      const sid = await loginWithOtp(ALICE);

      // Logging in is not enough: a stolen live cookie must not be able to
      // switch the second factor off.
      await expect(mfa.setMethod(sid, ALICE, 'none')).rejects.toMatchObject({
        status: 403,
        response: { code: 'STEP_UP_REQUIRED' },
      });

      await prisma.userSession.update({
        where: { id: sid },
        data: { otpLastSentAt: new Date(Date.now() - 120_000) },
      });
      await mfa.sendOtp(sid, ALICE);
      expect(sentCodes.at(-1)!.purpose).toBe('step_up');
      await expect(
        mfa.verifyOtp(sid, ALICE, sentCodes.at(-1)!.code),
      ).resolves.toEqual({ purpose: 'step_up' });

      // The emailed code is only the MFA half; the passphrase half is still
      // missing, and this account has no passphrase yet.
      await expect(mfa.setMethod(sid, ALICE, 'none')).rejects.toMatchObject({
        response: { code: 'STEP_UP_REQUIRED', need: ['passphrase_setup'] },
      });
      await passphrase.setPassphrase(sid, ALICE, { passphrase: PASS }, {});
      await passphrase.verifyStepUp(sid, ALICE, PASS, {});

      const state = await mfa.setMethod(sid, ALICE, 'none');
      expect(state.method).toBe('none');
    });

    it('lets the step-up window lapse', async () => {
      await enableOtp(ALICE);
      const sid = await loginWithOtp(ALICE);
      await prisma.userSession.update({
        where: { id: sid },
        data: { stepUpUntil: new Date(Date.now() - 1000) },
      });
      await expect(mfa.setMethod(sid, ALICE, 'none')).rejects.toMatchObject({
        status: 403,
      });
    });

    it('refuses passkey as the method until one is registered', async () => {
      const sid = await stepUpSession(ALICE);
      await expect(mfa.setMethod(sid, ALICE, 'passkey')).rejects.toThrow(
        'Daftarkan passkey',
      );
    });

    it('does not let the site owner enrol', async () => {
      const created = await sessions.createSession('owner@example.com', {});
      await expect(
        mfa.setMethod(created.sessionId, 'owner@example.com', 'email_otp'),
      ).rejects.toThrow('pemilik situs');
    });

    it('refuses to change settings from a session that is still pending', async () => {
      await enableOtp(ALICE);
      const created = await sessions.createSession(ALICE, {});
      await expect(
        mfa.setMethod(created.sessionId, ALICE, 'none'),
      ).rejects.toThrow('Sesi tidak valid');
    });
  });

  describe('passkeys', () => {
    it('issues registration options bound to a stored single-use challenge', async () => {
      const sid = await stepUpSession(ALICE);
      const options = await mfa.passkeyRegistrationOptions(sid, ALICE);

      expect(options.rp.id).toBe('localhost');
      expect(options.authenticatorSelection?.userVerification).toBe('required');
      const row = await prisma.userSession.findUniqueOrThrow({
        where: { id: sid },
      });
      expect(row.webauthnChallenge).toBe(options.challenge);
    });

    it('burns the challenge on a failed attempt, so it cannot be retried', async () => {
      const sid = await stepUpSession(ALICE);
      await mfa.passkeyRegistrationOptions(sid, ALICE);

      await expect(
        mfa.passkeyRegistrationVerify(
          sid,
          ALICE,
          { id: 'x', rawId: 'x', type: 'public-key', response: {} },
          undefined,
        ),
      ).rejects.toThrow('gagal diverifikasi');
      await expect(
        mfa.passkeyRegistrationVerify(sid, ALICE, {}, undefined),
      ).rejects.toThrow('kedaluwarsa');
    });

    it('requires a step-up to add a passkey even while MFA is off', async () => {
      const created = await sessions.createSession(ALICE, {});
      await expect(
        mfa.passkeyRegistrationOptions(created.sessionId, ALICE),
      ).rejects.toMatchObject({
        status: 403,
        response: { code: 'STEP_UP_REQUIRED', need: ['passphrase_setup'] },
      });
      await expect(
        mfa.passkeyRegistrationVerify(created.sessionId, ALICE, {}, undefined),
      ).rejects.toMatchObject({ status: 403 });
    });

    it('requires a step-up to add a passkey once MFA is on', async () => {
      await enableOtp(ALICE);
      const sid = await loginWithOtp(ALICE);
      await expect(
        mfa.passkeyRegistrationOptions(sid, ALICE),
      ).rejects.toMatchObject({
        status: 403,
        response: { code: 'STEP_UP_REQUIRED' },
      });
    });

    it('will not delete the last passkey while it is the active method', async () => {
      await prisma.userPasskey.create({
        data: { email: ALICE, credentialId: 'cred-1', publicKey: 'AAAA' },
      });
      await prisma.userSecuritySetting.create({
        data: { email: ALICE, mfaMethod: 'passkey' },
      });
      const created = await sessions.createSession(ALICE, {});
      // Pending because MFA is on; force it live and satisfy the step-up.
      await prisma.userSession.update({
        where: { id: created.sessionId },
        data: {
          mfaVerifiedAt: new Date(),
          stepUpUntil: new Date(Date.now() + 60_000),
          passphraseStepUpUntil: new Date(Date.now() + 60_000),
        },
      });
      const passkey = await prisma.userPasskey.findFirstOrThrow();

      await expect(
        mfa.deletePasskey(created.sessionId, ALICE, passkey.id),
      ).rejects.toThrow('passkey terakhir');
    });

    it("cannot delete another account's passkey", async () => {
      await prisma.userPasskey.create({
        data: { email: BOB, credentialId: 'bobs', publicKey: 'AAAA' },
      });
      const sid = await stepUpSession(ALICE);
      const bobs = await prisma.userPasskey.findFirstOrThrow();
      await expect(mfa.deletePasskey(sid, ALICE, bobs.id)).rejects.toThrow(
        'tidak ditemukan',
      );
      expect(await prisma.userPasskey.count()).toBe(1);
    });

    it('ignores a passkey MFA row that has no passkeys behind it', async () => {
      await prisma.userSecuritySetting.create({
        data: { email: ALICE, mfaMethod: 'passkey' },
      });
      const created = await sessions.createSession(ALICE, {});
      expect(created.mfaRequired).toBe(false);
    });
  });

  describe('admin reset', () => {
    it('clears MFA and passkeys and revokes every session', async () => {
      await prisma.userPasskey.create({
        data: { email: ALICE, credentialId: 'c', publicKey: 'AAAA' },
      });
      await enableOtp(ALICE);
      const created = await sessions.createSession(ALICE, {});

      await expect(mfa.adminReset(ALICE)).resolves.toMatchObject({
        success: true,
      });
      expect((await mfa.getState(ALICE)).method).toBe('none');
      expect((await mfa.getState(ALICE)).passkeys).toEqual([]);
      await expect(
        sessions.check(created.sessionId, ALICE),
      ).resolves.toMatchObject({
        state: 'invalid',
      });
    });
  });

  describe('passphrase', () => {
    const row = (sid: string) =>
      prisma.userSession.findUniqueOrThrow({ where: { id: sid } });
    const setting = (email: string) =>
      prisma.userSecuritySetting.findUniqueOrThrow({ where: { email } });

    describe('validatePassphrase', () => {
      it.each([
        ['11 characters', 'abcdefghijk'],
        ['the email itself', ALICE],
        ['the email in another case', 'Alice@Student.Itera.ac.id'],
        ['the email with surrounding spaces', `  ${ALICE}  `],
        ['one repeated character', 'aaaaaaaaaaaa'],
        ['more than 128 characters', 'ab'.repeat(65)],
        ['an empty string', ''],
      ])('rejects %s', (_label, value) => {
        expect(validatePassphrase(value, ALICE)).toEqual(expect.any(String));
      });

      it('accepts a 12-character phrase and a 128-character one', () => {
        expect(validatePassphrase('abcdefghijkl', ALICE)).toBeNull();
        expect(validatePassphrase('ab'.repeat(64), ALICE)).toBeNull();
      });
    });

    it('stores an argon2 hash and records passphrase_set', async () => {
      const created = await sessions.createSession(ALICE, {});
      await passphrase.setPassphrase(
        created.sessionId,
        ALICE,
        { passphrase: PASS },
        {},
      );
      const stored = await setting(ALICE);
      expect(stored.passphraseHash).toMatch(/^\$argon2id\$/);
      expect(stored.passphraseHash).not.toContain(PASS);
      expect(stored.passphraseUpdatedAt).toBeInstanceOf(Date);
      expect((await activity.list(ALICE))[0]).toMatchObject({
        type: 'passphrase_set',
      });
      await expect(passphrase.status(ALICE)).resolves.toEqual({
        set: true,
        updatedAt: stored.passphraseUpdatedAt,
      });
    });

    it('rejects an invalid passphrase without consuming an attempt or storing anything', async () => {
      const created = await sessions.createSession(ALICE, {});
      for (const bad of ['short', ALICE, 'aaaaaaaaaaaa']) {
        await expect(
          passphrase.setPassphrase(
            created.sessionId,
            ALICE,
            { passphrase: bad },
            {},
          ),
        ).rejects.toMatchObject({ status: 400 });
      }
      expect((await row(created.sessionId)).stepUpAttempts).toBe(0);
      expect(await prisma.userSecuritySetting.count()).toBe(0);
      await expect(passphrase.status(ALICE)).resolves.toEqual({
        set: false,
        updatedAt: null,
      });
    });

    it('first passphrase with MFA none needs no step-up', async () => {
      const created = await sessions.createSession(ALICE, {});
      await expect(
        passphrase.setPassphrase(
          created.sessionId,
          ALICE,
          { passphrase: PASS },
          {},
        ),
      ).resolves.toBeTruthy();
    });

    it('refuses a pending session and an unknown one', async () => {
      await enableOtp(ALICE);
      const pending = await sessions.createSession(ALICE, {});
      for (const sid of [pending.sessionId, 'no-such-session', undefined]) {
        await expect(
          passphrase.setPassphrase(sid, ALICE, { passphrase: PASS }, {}),
        ).rejects.toMatchObject({ status: 403 });
        await expect(
          passphrase.verifyStepUp(sid, ALICE, PASS, {}),
        ).rejects.toMatchObject({ status: 403 });
      }
      expect(await prisma.userSecuritySetting.count()).toBe(1);
      expect((await setting(ALICE)).passphraseHash).toBeNull();
    });

    it("never works across accounts: Bob's session cannot set or verify for Alice", async () => {
      const bob = await sessions.createSession(BOB, {});
      await expect(
        passphrase.setPassphrase(
          bob.sessionId,
          ALICE,
          { passphrase: PASS },
          {},
        ),
      ).rejects.toMatchObject({ status: 403 });
    });

    it('legacy student with MFA on and no passphrase: setMethod -> 403 need [passphrase_setup, mfa]; after the MFA step-up they can set one', async () => {
      await enableOtp(ALICE);
      const sid = await loginWithOtp(ALICE);

      await expect(mfa.setMethod(sid, ALICE, 'none')).rejects.toMatchObject({
        status: 403,
        response: {
          code: 'STEP_UP_REQUIRED',
          need: ['passphrase_setup', 'mfa'],
        },
      });
      // Setting the first passphrase wants the MFA half, not the passphrase.
      await expect(
        passphrase.setPassphrase(sid, ALICE, { passphrase: PASS }, {}),
      ).rejects.toMatchObject({
        status: 403,
        response: { code: 'STEP_UP_REQUIRED', need: ['mfa'] },
      });
      expect((await setting(ALICE)).passphraseHash).toBeNull();

      await otpStepUp(sid, ALICE);
      await passphrase.setPassphrase(sid, ALICE, { passphrase: PASS }, {});
      expect((await setting(ALICE)).passphraseHash).not.toBeNull();

      // Setting it does not open the passphrase half by itself.
      await expect(mfa.setMethod(sid, ALICE, 'none')).rejects.toMatchObject({
        response: { need: ['passphrase'] },
      });
      await passphrase.verifyStepUp(sid, ALICE, PASS, {});
      await expect(mfa.setMethod(sid, ALICE, 'none')).resolves.toMatchObject({
        method: 'none',
      });
    });

    it('a concurrent first-time set cannot overwrite a passphrase that appeared meanwhile', async () => {
      const created = await sessions.createSession(ALICE, {});
      const results = await Promise.allSettled([
        passphrase.setPassphrase(
          created.sessionId,
          ALICE,
          { passphrase: PASS },
          {},
        ),
        passphrase.setPassphrase(
          created.sessionId,
          ALICE,
          { passphrase: NEW_PASS },
          {},
        ),
      ]);
      expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
      const rejected = results.find(
        (r) => r.status === 'rejected',
      ) as PromiseRejectedResult;
      expect(rejected.reason).toMatchObject({ status: 403 });
    });

    it('changing an existing passphrase needs the old passphrase + MFA', async () => {
      await enableOtp(ALICE);
      await prisma.userSecuritySetting.update({
        where: { email: ALICE },
        data: { passphraseHash: await hashPassword(PASS) },
      });
      const sid = await loginWithOtp(ALICE);

      await expect(
        passphrase.setPassphrase(sid, ALICE, { passphrase: NEW_PASS }, {}),
      ).rejects.toMatchObject({
        status: 403,
        response: { code: 'STEP_UP_REQUIRED', need: ['passphrase', 'mfa'] },
      });
      await passphrase.verifyStepUp(sid, ALICE, PASS, {});
      await expect(
        passphrase.setPassphrase(sid, ALICE, { passphrase: NEW_PASS }, {}),
      ).rejects.toMatchObject({ response: { need: ['mfa'] } });
      await otpStepUp(sid, ALICE);

      const before = await row(sid);
      await passphrase.setPassphrase(sid, ALICE, { passphrase: NEW_PASS }, {});
      expect((await activity.list(ALICE))[0]).toMatchObject({
        type: 'passphrase_changed',
      });
      // The session's step-up state is left exactly as it was.
      const after = await row(sid);
      expect(after.passphraseStepUpUntil).toEqual(before.passphraseStepUpUntil);
      expect(after.stepUpUntil).toEqual(before.stepUpUntil);
      await expect(
        passphrase.verifyStepUp(sid, ALICE, PASS, {}),
      ).rejects.toMatchObject({ status: 400 });
      await expect(
        passphrase.verifyStepUp(sid, ALICE, NEW_PASS, {}),
      ).resolves.toBeTruthy();
    });

    describe('step-up verification', () => {
      it('wrong passphrase -> 400, counted, step_up_failed recorded', async () => {
        const sid = await stepUpSession(ALICE);
        await prisma.userSession.update({
          where: { id: sid },
          data: { passphraseStepUpUntil: null },
        });
        await expect(
          passphrase.verifyStepUp(sid, ALICE, 'not the passphrase', {}),
        ).rejects.toMatchObject({
          status: 400,
          response: { message: expect.stringContaining('4') },
        });
        const after = await row(sid);
        expect(after.stepUpAttempts).toBe(1);
        expect(after.passphraseStepUpUntil).toBeNull();
        expect((await activity.list(ALICE))[0]).toMatchObject({
          type: 'step_up_failed',
        });
      });

      it('verifying when no passphrase is set -> 400, consumes no attempt, records nothing', async () => {
        const created = await sessions.createSession(ALICE, {});
        await expect(
          passphrase.verifyStepUp(created.sessionId, ALICE, PASS, {}),
        ).rejects.toMatchObject({
          status: 400,
          response: { message: expect.stringContaining('passphrase') },
        });
        expect((await row(created.sessionId)).stepUpAttempts).toBe(0);
        expect(await activity.list(ALICE)).toEqual([]);
      });

      it('5 wrong passphrases revoke the session and answer 401', async () => {
        const sid = await stepUpSession(ALICE);
        for (let i = 0; i < 4; i += 1) {
          await expect(
            passphrase.verifyStepUp(sid, ALICE, 'nope', {}),
          ).rejects.toMatchObject({ status: 400 });
        }
        await expect(
          passphrase.verifyStepUp(sid, ALICE, 'nope', {}),
        ).rejects.toMatchObject({ status: 401 });
        expect((await row(sid)).revokedAt).toBeInstanceOf(Date);
        // The right passphrase is useless afterwards.
        await expect(
          passphrase.verifyStepUp(sid, ALICE, PASS, {}),
        ).rejects.toMatchObject({ status: 403 });
        const failures = (await activity.list(ALICE)).filter(
          (event) => event.type === 'step_up_failed',
        );
        expect(failures).toHaveLength(5);
      });

      it('counts parallel guesses atomically and refuses everything past the limit uncompared', async () => {
        const sid = await stepUpSession(ALICE);
        const results = await Promise.allSettled(
          Array.from({ length: 12 }, () =>
            passphrase.verifyStepUp(sid, ALICE, 'nope', {}),
          ),
        );
        const after = await row(sid);
        // A call landing after the revocation is turned away before it is
        // counted, so the tally can fall short of 12 - never below 5.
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

      it('fails closed when the attempt cannot be counted (session just revoked)', async () => {
        const sid = await stepUpSession(ALICE);
        const spy = jest
          .spyOn(sessions, 'countStepUpAttempt')
          .mockResolvedValueOnce(null);
        try {
          await expect(
            passphrase.verifyStepUp(sid, ALICE, PASS, {}),
          ).rejects.toMatchObject({ status: 401 });
        } finally {
          spy.mockRestore();
        }
      });

      it('countStepUpAttempt skips a revoked session or one that belongs to another email', async () => {
        const sid = await stepUpSession(ALICE);
        await expect(sessions.countStepUpAttempt(sid, BOB)).resolves.toBeNull();
        await expect(sessions.countStepUpAttempt(sid, ALICE)).resolves.toBe(1);
        await sessions.revoke(ALICE, sid);
        await expect(
          sessions.countStepUpAttempt(sid, ALICE),
        ).resolves.toBeNull();
      });

      it('a correct passphrase opens the window for ~5 minutes and resets the counter', async () => {
        const sid = await stepUpSession(ALICE);
        await prisma.userSession.update({
          where: { id: sid },
          data: { passphraseStepUpUntil: null },
        });
        await expect(
          passphrase.verifyStepUp(sid, ALICE, 'wrong', {}),
        ).rejects.toThrow();
        await expect(
          passphrase.verifyStepUp(sid, ALICE, 'wrong', {}),
        ).rejects.toThrow();
        expect((await row(sid)).stepUpAttempts).toBe(2);

        const before = Date.now();
        const result = await passphrase.verifyStepUp(sid, ALICE, PASS, {});
        expect(result).toEqual({
          stepUp: { passphrase: true, mfa: true, satisfied: true },
        });
        const after = await row(sid);
        expect(after.stepUpAttempts).toBe(0);
        const until = after.passphraseStepUpUntil!.getTime();
        expect(until).toBeGreaterThanOrEqual(before + STEP_UP_MS);
        expect(until).toBeLessThanOrEqual(Date.now() + STEP_UP_MS);
      });

      it('treats an unreadable stored hash as a wrong passphrase', async () => {
        const sid = await stepUpSession(ALICE);
        await prisma.userSecuritySetting.update({
          where: { email: ALICE },
          data: { passphraseHash: 'x' },
        });
        await expect(
          passphrase.verifyStepUp(sid, ALICE, PASS, {}),
        ).rejects.toMatchObject({ status: 400 });
      });
    });

    describe('two-part step-up', () => {
      async function mfaOnWithPassphrase() {
        await enableOtp(ALICE);
        await prisma.userSecuritySetting.update({
          where: { email: ALICE },
          data: { passphraseHash: await hashPassword(PASS) },
        });
      }

      it('with MFA on: passphrase alone -> need [mfa]; MFA alone -> need [passphrase]; both, in either order -> allowed', async () => {
        await mfaOnWithPassphrase();

        const first = await loginWithOtp(ALICE);
        await passphrase.verifyStepUp(first, ALICE, PASS, {});
        await expect(mfa.totpSetup(first, ALICE)).rejects.toMatchObject({
          status: 403,
          response: { code: 'STEP_UP_REQUIRED', need: ['mfa'] },
        });
        await otpStepUp(first, ALICE);
        await expect(mfa.totpSetup(first, ALICE)).resolves.toHaveProperty(
          'secret',
        );

        const second = await loginWithOtp(ALICE);
        await otpStepUp(second, ALICE);
        await expect(mfa.totpSetup(second, ALICE)).rejects.toMatchObject({
          status: 403,
          response: { code: 'STEP_UP_REQUIRED', need: ['passphrase'] },
        });
        await passphrase.verifyStepUp(second, ALICE, PASS, {});
        await expect(mfa.totpSetup(second, ALICE)).resolves.toHaveProperty(
          'secret',
        );
      });

      it('both halves lapse after 5 minutes', async () => {
        await mfaOnWithPassphrase();
        const sid = await loginWithOtp(ALICE);
        await passphrase.verifyStepUp(sid, ALICE, PASS, {});
        await otpStepUp(sid, ALICE);
        await expect(mfa.totpSetup(sid, ALICE)).resolves.toBeTruthy();

        const real = Date.now();
        const spy = jest
          .spyOn(Date, 'now')
          .mockReturnValue(real + STEP_UP_MS + 1000);
        try {
          await expect(mfa.totpSetup(sid, ALICE)).rejects.toMatchObject({
            status: 403,
            response: {
              code: 'STEP_UP_REQUIRED',
              need: ['passphrase', 'mfa'],
            },
          });
        } finally {
          spy.mockRestore();
        }
      });

      it('gates every MFA change, with MFA off too', async () => {
        await prisma.userSecuritySetting.create({
          data: { email: ALICE, passphraseHash: await hashPassword(PASS) },
        });
        const created = await sessions.createSession(ALICE, {});
        const sid = created.sessionId;
        const needed = {
          status: 403,
          response: { code: 'STEP_UP_REQUIRED', need: ['passphrase'] },
        };
        await expect(
          mfa.setMethod(sid, ALICE, 'email_otp'),
        ).rejects.toMatchObject(needed);
        await expect(
          mfa.passkeyRegistrationOptions(sid, ALICE),
        ).rejects.toMatchObject(needed);
        await expect(
          mfa.passkeyRegistrationVerify(sid, ALICE, {}, undefined),
        ).rejects.toMatchObject(needed);
        await expect(
          mfa.deletePasskey(sid, ALICE, 'whatever'),
        ).rejects.toMatchObject(needed);
        await expect(mfa.totpSetup(sid, ALICE)).rejects.toMatchObject(needed);
        await expect(
          mfa.totpConfirm(sid, ALICE, 'SECRET', '000000'),
        ).rejects.toMatchObject(needed);
        await expect(mfa.totpReset(sid, ALICE)).rejects.toMatchObject(needed);
      });

      it('does not ask for a step-up to set the method it already has', async () => {
        const created = await sessions.createSession(ALICE, {});
        await expect(
          mfa.setMethod(created.sessionId, ALICE, 'none'),
        ).resolves.toMatchObject({ method: 'none' });
      });

      it('reports each half through getState / getSettings, for the caller session only', async () => {
        await mfaOnWithPassphrase();
        const sid = await loginWithOtp(ALICE);
        const stepUp = async () => (await mfa.getState(ALICE, sid)).stepUp;
        expect(await stepUp()).toEqual({
          passphrase: false,
          mfa: false,
          satisfied: false,
        });
        await passphrase.verifyStepUp(sid, ALICE, PASS, {});
        expect(await stepUp()).toEqual({
          passphrase: true,
          mfa: false,
          satisfied: false,
        });
        await otpStepUp(sid, ALICE);
        expect((await stepUp()).satisfied).toBe(true);
        expect((await settings.getSettings(ALICE, sid)).mfa.stepUp).toEqual({
          passphrase: true,
          mfa: true,
          satisfied: true,
        });
        // Without a session, or with someone else's, nothing holds.
        expect((await mfa.getState(ALICE)).stepUp.satisfied).toBe(false);
        expect((await mfa.getState(BOB, sid)).stepUp.satisfied).toBe(false);
      });
    });

    describe('forgot passphrase', () => {
      /** A live session on an account whose MFA method is totp/passkey, with
       * neither half of step-up held. */
      async function mfaSession(method: 'totp' | 'passkey') {
        if (method === 'totp') {
          await prisma.userSecuritySetting.upsert({
            where: { email: ALICE },
            create: {
              email: ALICE,
              mfaMethod: 'totp',
              totpSecret: encryptSecret(
                'JBSWY3DPEHPK3PXP',
                TOTP_SECRET_PURPOSE,
              ),
            },
            update: {
              mfaMethod: 'totp',
              totpSecret: encryptSecret(
                'JBSWY3DPEHPK3PXP',
                TOTP_SECRET_PURPOSE,
              ),
            },
          });
        } else {
          await prisma.userPasskey.create({
            data: {
              email: ALICE,
              credentialId: 'cred-reset',
              publicKey: 'AAAA',
            },
          });
          await prisma.userSecuritySetting.upsert({
            where: { email: ALICE },
            create: { email: ALICE, mfaMethod: 'passkey' },
            update: { mfaMethod: 'passkey' },
          });
        }
        const created = await sessions.createSession(ALICE, {});
        await prisma.userSession.update({
          where: { id: created.sessionId },
          data: { mfaVerifiedAt: new Date() },
        });
        return created.sessionId;
      }

      async function withPassphrase(email: string) {
        await prisma.userSecuritySetting.upsert({
          where: { email },
          create: { email, passphraseHash: await hashPassword(PASS) },
          update: { passphraseHash: await hashPassword(PASS) },
        });
      }

      async function sendReset(sid: string) {
        await prisma.userSession.update({
          where: { id: sid },
          data: { otpLastSentAt: null },
        });
        const result = await passphrase.startReset(sid, ALICE);
        return { result, code: sentCodes.at(-1)!.code };
      }

      it('emails a passphrase_reset code to the account email whatever the MFA method, and reports its lifetime', async () => {
        await withPassphrase(ALICE);
        const sid = await mfaSession('totp');
        const result = await passphrase.startReset(sid, ALICE);
        expect(sentCodes).toHaveLength(1);
        expect(sentCodes[0]).toMatchObject({
          to: ALICE,
          purpose: 'passphrase_reset',
        });
        expect(result).toMatchObject({
          sentTo: expect.stringContaining('@'),
          resendAfterSeconds: 60,
          expiresInSeconds: OTP_TTL_MS / 1000,
        });
      });

      it('does not hand a totp session fresh authenticator guesses: sends leave the guess counter alone', async () => {
        const secret = 'JBSWY3DPEHPK3PXP';
        const sid = await mfaSession('totp');
        for (let i = 0; i < OTP_MAX_ATTEMPTS; i += 1) {
          await expect(
            mfa.verifyTotpCode(sid, ALICE, '000000'),
          ).rejects.toMatchObject({ status: 400 });
        }
        await expect(
          mfa.verifyTotpCode(sid, ALICE, '000000'),
        ).rejects.toMatchObject({ status: 429 });

        await passphrase.startReset(sid, ALICE);
        expect((await row(sid)).otpAttempts).toBeGreaterThan(OTP_MAX_ATTEMPTS);
        // Even the correct current code is still refused.
        await expect(
          mfa.verifyTotpCode(sid, ALICE, currentTotpCode(secret)),
        ).rejects.toMatchObject({ status: 429 });
        // The emailed code shares the exhausted budget: even with the MFA half
        // held, the reset is refused until a new sign-in.
        await prisma.userSession.update({
          where: { id: sid },
          data: { stepUpUntil: new Date(Date.now() + 60_000) },
        });
        await expect(
          passphrase.completeReset(
            sid,
            ALICE,
            { code: sentCodes.at(-1)!.code, passphrase: NEW_PASS },
            {},
          ),
        ).rejects.toMatchObject({ status: 429 });
      });

      it('a send still gives an email_otp or MFA-less account a fresh guess budget', async () => {
        const sid = await stepUpSession(ALICE);
        await prisma.userSession.update({
          where: { id: sid },
          data: { otpAttempts: 4 },
        });
        await sendReset(sid);
        expect((await row(sid)).otpAttempts).toBe(0);
      });

      it('shares the send cooldown and per-session cap with sendOtp', async () => {
        const created = await sessions.createSession(ALICE, {});
        await passphrase.startReset(created.sessionId, ALICE);
        await expect(
          passphrase.startReset(created.sessionId, ALICE),
        ).rejects.toMatchObject({ status: 429 });
        for (let i = 0; i < 4; i += 1) {
          await prisma.userSession.update({
            where: { id: created.sessionId },
            data: { otpLastSentAt: new Date(Date.now() - 120_000) },
          });
          await passphrase.startReset(created.sessionId, ALICE);
        }
        await prisma.userSession.update({
          where: { id: created.sessionId },
          data: { otpLastSentAt: new Date(Date.now() - 120_000) },
        });
        await expect(
          passphrase.startReset(created.sessionId, ALICE),
        ).rejects.toMatchObject({ status: 429 });
      });

      it('is only for a fully active session', async () => {
        await enableOtp(ALICE);
        const pending = await sessions.createSession(ALICE, {});
        await expect(
          passphrase.startReset(pending.sessionId, ALICE),
        ).rejects.toMatchObject({ status: 403 });
        await expect(
          passphrase.completeReset(
            pending.sessionId,
            ALICE,
            { code: '123456', passphrase: NEW_PASS },
            {},
          ),
        ).rejects.toMatchObject({ status: 403 });
        expect(sentCodes).toHaveLength(0);
      });

      it('with method none: the emailed code alone sets the new passphrase, closes the passphrase window and is single-use', async () => {
        const sid = await stepUpSession(ALICE);
        expect((await row(sid)).passphraseStepUpUntil).not.toBeNull();
        const { code } = await sendReset(sid);

        await passphrase.completeReset(
          sid,
          ALICE,
          { code, passphrase: NEW_PASS },
          {},
        );
        const after = await row(sid);
        expect(after.passphraseStepUpUntil).toBeNull();
        expect(after.otpHash).toBeNull();
        expect((await setting(ALICE)).passphraseUpdatedAt).toBeInstanceOf(Date);
        expect((await activity.list(ALICE))[0]).toMatchObject({
          type: 'passphrase_reset',
        });
        await expect(
          passphrase.verifyStepUp(sid, ALICE, PASS, {}),
        ).rejects.toMatchObject({ status: 400 });
        await expect(
          passphrase.verifyStepUp(sid, ALICE, NEW_PASS, {}),
        ).resolves.toBeTruthy();
        // The code is spent.
        await expect(
          passphrase.completeReset(sid, ALICE, { code, passphrase: PASS }, {}),
        ).rejects.toMatchObject({ status: 400 });
      });

      it('reset with method email_otp: one emailed code is enough', async () => {
        await enableOtp(ALICE);
        await withPassphrase(ALICE);
        const sid = await loginWithOtp(ALICE);
        const { code } = await sendReset(sid);
        await expect(
          passphrase.completeReset(
            sid,
            ALICE,
            { code, passphrase: NEW_PASS },
            {},
          ),
        ).resolves.toBeTruthy();
        await expect(
          passphrase.verifyStepUp(sid, ALICE, NEW_PASS, {}),
        ).resolves.toBeTruthy();
      });

      it('reset with method totp: the emailed code alone -> 403 need [mfa], and the code is not consumed', async () => {
        await withPassphrase(ALICE);
        const sid = await mfaSession('totp');
        const { code } = await sendReset(sid);

        await expect(
          passphrase.completeReset(
            sid,
            ALICE,
            { code, passphrase: NEW_PASS },
            {},
          ),
        ).rejects.toMatchObject({
          status: 403,
          response: { code: 'STEP_UP_REQUIRED', need: ['mfa'] },
        });
        const untouched = await row(sid);
        expect(untouched.otpHash).not.toBeNull();
        expect(untouched.otpAttempts).toBe(0);
        expect((await setting(ALICE)).passphraseHash).not.toBeNull();

        // Once the MFA half holds, the same code goes through.
        await prisma.userSession.update({
          where: { id: sid },
          data: { stepUpUntil: new Date(Date.now() + 60_000) },
        });
        await expect(
          passphrase.completeReset(
            sid,
            ALICE,
            { code, passphrase: NEW_PASS },
            {},
          ),
        ).resolves.toBeTruthy();
      });

      it('reset with method totp: a REAL authenticator verification keeps the emailed code, so the replayed reset succeeds', async () => {
        await withPassphrase(ALICE);
        const sid = await mfaSession('totp');
        const { code } = await sendReset(sid);

        await expect(
          passphrase.completeReset(
            sid,
            ALICE,
            { code, passphrase: NEW_PASS },
            {},
          ),
        ).rejects.toMatchObject({
          status: 403,
          response: { code: 'STEP_UP_REQUIRED', need: ['mfa'] },
        });
        expect((await row(sid)).otpHash).not.toBeNull();

        // The MFA challenge itself, not a DB write.
        await expect(
          mfa.verifyTotpCode(sid, ALICE, currentTotpCode('JBSWY3DPEHPK3PXP')),
        ).resolves.toMatchObject({ purpose: 'step_up' });
        const afterMfa = await row(sid);
        expect(afterMfa.otpHash).not.toBeNull();
        expect(afterMfa.otpExpiresAt).not.toBeNull();

        await expect(
          passphrase.completeReset(
            sid,
            ALICE,
            { code, passphrase: NEW_PASS },
            {},
          ),
        ).resolves.toMatchObject({ set: true });
        expect((await row(sid)).otpHash).toBeNull();
      });

      it('reset with method totp: a real authenticator verification does not hand a pending emailed code fresh guesses', async () => {
        await withPassphrase(ALICE);
        const sid = await mfaSession('totp');
        const { code } = await sendReset(sid);
        // MFA half held (precondition) so wrong reset-code guesses are counted.
        await prisma.userSession.update({
          where: { id: sid },
          data: { stepUpUntil: new Date(Date.now() + 60_000) },
        });
        const wrong = code === '000000' ? '111111' : '000000';
        for (let i = 0; i < 3; i += 1) {
          await expect(
            passphrase.completeReset(
              sid,
              ALICE,
              { code: wrong, passphrase: NEW_PASS },
              {},
            ),
          ).rejects.toMatchObject({ status: 400 });
        }
        expect((await row(sid)).otpAttempts).toBe(3);

        await mfa.verifyTotpCode(
          sid,
          ALICE,
          currentTotpCode('JBSWY3DPEHPK3PXP'),
        );
        const after = await row(sid);
        expect(after.otpHash).not.toBeNull();
        // 3 wrong reset guesses + the authenticator check's own attempt: not
        // reset to 0.
        expect(after.otpAttempts).toBe(4);
      });

      // No passkey variant: this spec has no virtual authenticator, and a
      // passkey verification cannot be driven without one. The fix is the
      // same markVerified option the TOTP test above exercises.

      it('reset with method passkey: the emailed code alone -> 403 need [mfa]', async () => {
        await withPassphrase(ALICE);
        const sid = await mfaSession('passkey');
        const { code } = await sendReset(sid);
        await expect(
          passphrase.completeReset(
            sid,
            ALICE,
            { code, passphrase: NEW_PASS },
            {},
          ),
        ).rejects.toMatchObject({
          status: 403,
          response: { need: ['mfa'] },
        });
      });

      it('an expired MFA half does not count for a totp reset', async () => {
        await withPassphrase(ALICE);
        const sid = await mfaSession('totp');
        const { code } = await sendReset(sid);
        await prisma.userSession.update({
          where: { id: sid },
          data: { stepUpUntil: new Date(Date.now() - 1000) },
        });
        await expect(
          passphrase.completeReset(
            sid,
            ALICE,
            { code, passphrase: NEW_PASS },
            {},
          ),
        ).rejects.toMatchObject({ status: 403 });
      });

      it('validates the new passphrase before touching the code', async () => {
        const sid = await stepUpSession(ALICE);
        const { code } = await sendReset(sid);
        await expect(
          passphrase.completeReset(
            sid,
            ALICE,
            { code, passphrase: 'short' },
            {},
          ),
        ).rejects.toMatchObject({ status: 400 });
        const after = await row(sid);
        expect(after.otpAttempts).toBe(0);
        expect(after.otpHash).not.toBeNull();
      });

      it('counts wrong codes atomically and locks the code after 5, even for the right one', async () => {
        const sid = await stepUpSession(ALICE);
        const { code } = await sendReset(sid);
        const wrong = code === '000000' ? '111111' : '000000';
        for (let i = 0; i < OTP_MAX_ATTEMPTS; i += 1) {
          await expect(
            passphrase.completeReset(
              sid,
              ALICE,
              { code: wrong, passphrase: NEW_PASS },
              {},
            ),
          ).rejects.toThrow();
        }
        await expect(
          passphrase.completeReset(
            sid,
            ALICE,
            { code, passphrase: NEW_PASS },
            {},
          ),
        ).rejects.toThrow();
        expect(
          await passphrase.verifyStepUp(sid, ALICE, PASS, {}),
        ).toBeTruthy();
        expect(
          (await activity.list(ALICE)).filter((e) => e.type === 'mfa_failed'),
        ).toHaveLength(OTP_MAX_ATTEMPTS);
      });

      it('counts parallel guesses atomically', async () => {
        const sid = await stepUpSession(ALICE);
        const { code } = await sendReset(sid);
        const wrong = code === '000000' ? '111111' : '000000';
        const results = await Promise.allSettled(
          Array.from({ length: 10 }, () =>
            passphrase.completeReset(
              sid,
              ALICE,
              { code: wrong, passphrase: NEW_PASS },
              {},
            ),
          ),
        );
        expect(results.every((r) => r.status === 'rejected')).toBe(true);
        const attempts = (await row(sid)).otpAttempts;
        expect(attempts).toBeGreaterThanOrEqual(OTP_MAX_ATTEMPTS);
        expect(attempts).toBeLessThanOrEqual(10);
      });

      it('rejects an expired code and a reset with no code requested', async () => {
        const sid = await stepUpSession(ALICE);
        await expect(
          passphrase.completeReset(
            sid,
            ALICE,
            { code: '123456', passphrase: NEW_PASS },
            {},
          ),
        ).rejects.toMatchObject({ status: 400 });
        const { code } = await sendReset(sid);
        await prisma.userSession.update({
          where: { id: sid },
          data: { otpExpiresAt: new Date(Date.now() - 1000) },
        });
        await expect(
          passphrase.completeReset(
            sid,
            ALICE,
            { code, passphrase: NEW_PASS },
            {},
          ),
        ).rejects.toMatchObject({ status: 400 });
        expect((await setting(ALICE)).passphraseHash).not.toBeNull();
      });

      it('a code requested on another session is useless here', async () => {
        const first = await stepUpSession(ALICE);
        const second = await sessions.createSession(ALICE, {});
        const { code } = await sendReset(first);
        await sendReset(second.sessionId);
        await expect(
          passphrase.completeReset(
            second.sessionId,
            ALICE,
            { code, passphrase: NEW_PASS },
            {},
          ),
        ).rejects.toMatchObject({ status: 400 });
      });
    });

    describe('settings and admin reset', () => {
      it('getSettings reports passphrase status, recovery-code count and never the hash', async () => {
        const sid = await stepUpSession(ALICE);
        await prisma.userRecoveryCode.createMany({
          data: [
            { email: ALICE, codeHash: 'a1' },
            { email: ALICE, codeHash: 'a2' },
            { email: ALICE, codeHash: 'a3', usedAt: new Date() },
            { email: BOB, codeHash: 'b1' },
          ],
        });
        const result = await settings.getSettings(ALICE, sid);
        expect(result.passphrase).toEqual({
          set: true,
          updatedAt: expect.any(Date),
        });
        expect(result.mfa.recoveryCodesRemaining).toBe(2);
        expect(JSON.stringify(result)).not.toContain('argon2');

        const fresh = await settings.getSettings(BOB, undefined);
        expect(fresh.passphrase).toEqual({ set: false, updatedAt: null });
        expect(fresh.mfa.recoveryCodesRemaining).toBe(1);
      });

      it('sendOtp reports expiresInSeconds 600', async () => {
        await enableOtp(ALICE);
        const created = await sessions.createSession(ALICE, {});
        await expect(
          mfa.sendOtp(created.sessionId, ALICE),
        ).resolves.toMatchObject({ expiresInSeconds: 600 });
      });

      it('adminReset clears the passphrase and recovery codes (only that account)', async () => {
        await prisma.userSecuritySetting.createMany({
          data: [
            {
              email: ALICE,
              mfaMethod: 'email_otp',
              passphraseHash: await hashPassword(PASS),
              passphraseUpdatedAt: new Date(),
            },
            {
              email: BOB,
              passphraseHash: await hashPassword(PASS),
              passphraseUpdatedAt: new Date(),
            },
          ],
        });
        await prisma.userRecoveryCode.createMany({
          data: [
            { email: ALICE, codeHash: 'a1' },
            { email: BOB, codeHash: 'b1' },
          ],
        });
        await mfa.adminReset(ALICE);
        await expect(passphrase.status(ALICE)).resolves.toEqual({
          set: false,
          updatedAt: null,
        });
        expect(
          await prisma.userRecoveryCode.count({ where: { email: ALICE } }),
        ).toBe(0);
        await expect(passphrase.status(BOB)).resolves.toMatchObject({
          set: true,
        });
        expect(
          await prisma.userRecoveryCode.count({ where: { email: BOB } }),
        ).toBe(1);
      });
    });
  });

  describe('preferences, export and deletion', () => {
    async function seedStudent(email: string, nim: string) {
      return prisma.thesisStudent.create({
        data: { nim, name: `Student ${nim}`, email },
      });
    }

    it('defaults both notification toggles on and persists changes', async () => {
      await seedStudent(ALICE, '121450001');
      expect(await settings.getSettings(ALICE, undefined)).toMatchObject({
        isStudent: true,
        notifyEmail: true,
        notifyReminder: true,
        passwordLogin: false,
        emailVerified: true,
      });

      await settings.updatePreferences(ALICE, { notifyReminder: false });
      expect(await settings.getSettings(ALICE, undefined)).toMatchObject({
        notifyEmail: true,
        notifyReminder: false,
      });
    });

    it('security notification switches default on and persist via upsert', async () => {
      await seedStudent(ALICE, '121450001');
      expect(
        (await settings.getSettings(ALICE, undefined)).securityNotifications,
      ).toEqual({
        enabled: true,
        newLogin: true,
        failedAttempts: true,
        securityChanges: true,
      });
      expect(
        await prisma.userSecuritySetting.findUnique({
          where: { email: ALICE },
        }),
      ).toBeNull();
      await settings.updatePreferences(ALICE, {
        notifyNewLogin: false,
        notifySecurityChanges: false,
      });
      expect(
        (await settings.getSettings(ALICE, undefined)).securityNotifications,
      ).toEqual({
        enabled: true,
        newLogin: false,
        failedAttempts: true,
        securityChanges: false,
      });
      // Bob's row is untouched.
      expect(
        await prisma.userSecuritySetting.findUnique({ where: { email: BOB } }),
      ).toBeNull();
    });

    it("only ever changes the caller's own row", async () => {
      await seedStudent(ALICE, '121450001');
      await seedStudent(BOB, '121450002');
      await settings.updatePreferences(ALICE, { notifyEmail: false });
      const bob = await prisma.thesisStudent.findUniqueOrThrow({
        where: { email: BOB },
      });
      expect(bob.notifyEmailEnabled).toBe(true);
    });

    it('rejects preferences for an email that is not a registered student', async () => {
      await expect(
        settings.updatePreferences('stranger@gmail.com', {
          notifyEmail: false,
        }),
      ).rejects.toThrow('belum terdaftar');
      await expect(settings.updatePreferences(ALICE, {})).rejects.toThrow();
    });

    it('files one pending deletion request, idempotently, and can cancel it', async () => {
      await seedStudent(ALICE, '121450001');
      const first = await settings.requestDeletion(ALICE, '  pindah kampus ');
      const second = await settings.requestDeletion(ALICE, 'again');

      expect(second.id).toBe(first.id);
      expect(await prisma.accountDeletionRequest.count()).toBe(1);
      expect(
        (await prisma.accountDeletionRequest.findFirstOrThrow()).reason,
      ).toBe('pindah kampus');
      // A request never touches the supervision records themselves.
      expect(await prisma.thesisStudent.count()).toBe(1);

      expect(
        (await settings.getSettings(ALICE, undefined)).deletionRequest,
      ).not.toBeNull();
      await settings.cancelDeletion(ALICE);
      expect(
        (await settings.getSettings(ALICE, undefined)).deletionRequest,
      ).toBeNull();
    });
  });

  describe('Riwayat Keamanan (UserActivityService)', () => {
    const CHROME_MAC =
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';
    const FIREFOX_WIN =
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:128.0) Gecko/20100101 Firefox/128.0';

    it('records a login for a no-MFA session and flags its first device as new', async () => {
      await sessions.createSession(ALICE, {
        userAgent: CHROME_MAC,
        ipAddress: '1.2.3.4',
      });
      await activity.record(
        ALICE,
        'login_success',
        { userAgent: CHROME_MAC },
        'Google',
      );

      const [event] = await activity.list(ALICE);
      expect(event).toMatchObject({
        type: 'login_success',
        detail: 'Google',
        browser: 'Chrome',
        os: 'macOS',
        newDevice: true,
      });
    });

    it('does not flag a second login from an already-seen device as new', async () => {
      await activity.record(
        ALICE,
        'login_success',
        { userAgent: CHROME_MAC },
        'Google',
      );
      await activity.record(
        ALICE,
        'login_success',
        { userAgent: CHROME_MAC },
        'Google',
      );

      const events = await activity.list(ALICE);
      expect(events.map((event) => event.newDevice)).toEqual([false, true]);
    });

    it('flags a login from a different browser/OS as a new device', async () => {
      await activity.record(
        ALICE,
        'login_success',
        { userAgent: CHROME_MAC },
        'Google',
      );
      await activity.record(
        ALICE,
        'login_success',
        { userAgent: FIREFOX_WIN },
        'Google',
      );

      const events = await activity.list(ALICE);
      expect(
        events.map((event) => ({ os: event.os, newDevice: event.newDevice })),
      ).toEqual([
        { os: 'Windows', newDevice: true },
        { os: 'macOS', newDevice: true },
      ]);
    });

    it('scopes events to one email', async () => {
      await activity.record(ALICE, 'login_success', {}, 'Google');
      await activity.record(BOB, 'login_success', {}, 'Google');
      expect(await activity.list(ALICE)).toHaveLength(1);
    });

    it('records a failed OTP guess and the eventual successful login', async () => {
      await enableOtp(ALICE);
      const created = await sessions.createSession(ALICE, {});
      await mfa.sendOtp(created.sessionId, ALICE);
      await expect(
        mfa.verifyOtp(created.sessionId, ALICE, '000000'),
      ).rejects.toThrow('Kode salah');
      await mfa.verifyOtp(created.sessionId, ALICE, sentCodes.at(-1)!.code);

      const events = await activity.list(ALICE);
      expect(events.map((event) => [event.type, event.detail])).toEqual([
        ['login_success', 'Email OTP'],
        ['mfa_failed', 'Email OTP'],
      ]);
    });

    it('records a method change and a revoked session', async () => {
      const sid = await stepUpSession(ALICE);
      await mfa.setMethod(sid, ALICE, 'email_otp');
      await sessions.revoke(ALICE, sid);
      await activity.record(ALICE, 'session_revoked', {});

      const types = (await activity.list(ALICE)).map((event) => event.type);
      expect(types).toEqual([
        'session_revoked',
        'mfa_method_changed',
        'recovery_codes_generated',
        'passphrase_set',
      ]);
    });

    it('records account deletion requests and cancellations', async () => {
      await prisma.thesisStudent.create({
        data: { nim: '12345', email: ALICE, name: 'Alice' },
      });
      await settings.requestDeletion(ALICE, 'pindah kampus');
      await settings.cancelDeletion(ALICE);

      const types = (await activity.list(ALICE)).map((event) => event.type);
      expect(types).toEqual(['deletion_cancelled', 'deletion_requested']);
    });
  });

  describe('TOTP ("Aplikasi Authenticator")', () => {
    async function thisSession(id: string) {
      return prisma.userSession.findUniqueOrThrow({ where: { id } });
    }

    /** setup -> confirm with the code it would show right now -> totp
     * selected as the active method. Returns the secret (so a test can
     * compute further codes) and the now-active session id. */
    async function enrollTotp(email: string) {
      const created = { sessionId: await stepUpSession(email) };
      const { secret } = await mfa.totpSetup(created.sessionId, email);
      // Confirms with the *previous* step's code (still within the ±1-step
      // window `totpConfirm` itself checks) so it claims that earlier step,
      // not "now" — leaving the code a test generates for "now" free to use,
      // the same way a real login happens some time after enrolling.
      await mfa.totpConfirm(
        created.sessionId,
        email,
        secret,
        currentTotpCode(secret, Date.now() - 30_000),
      );
      await mfa.setMethod(created.sessionId, email, 'totp');
      return { secret, sid: created.sessionId };
    }

    it('setup returns a secret, an otpauth URI and a scannable QR — not yet enrolled', async () => {
      const sid = await stepUpSession(ALICE);
      const { secret, otpauthUri, qrDataUrl } = await mfa.totpSetup(sid, ALICE);
      expect(secret).toMatch(/^[A-Z2-7]{32}$/);
      expect(otpauthUri).toContain(encodeURIComponent(ALICE));
      expect(otpauthUri).toContain(`secret=${secret}`);
      expect(qrDataUrl).toMatch(/^data:image\/png;base64,/);
      expect((await mfa.getState(ALICE)).totpEnabled).toBe(false);
    });

    it('refuses to confirm the wrong code, and nothing is enrolled', async () => {
      const sid = await stepUpSession(ALICE);
      const { secret } = await mfa.totpSetup(sid, ALICE);
      await expect(
        mfa.totpConfirm(sid, ALICE, secret, '000000'),
      ).rejects.toThrow('salah');
      expect((await mfa.getState(ALICE)).totpEnabled).toBe(false);
    });

    it('confirm enrols the account and lets it become the active method', async () => {
      await enrollTotp(ALICE);
      const state = await mfa.getState(ALICE);
      expect(state.totpEnabled).toBe(true);
      expect(state.method).toBe('totp');
    });

    it('logs in with a valid code from the enrolled device', async () => {
      const { secret } = await enrollTotp(ALICE);
      const created = await sessions.createSession(ALICE, {});
      expect(
        sessions.classify(await thisSession(created.sessionId), ALICE),
      ).toBe('mfa_pending');

      await mfa.verifyTotpCode(
        created.sessionId,
        ALICE,
        currentTotpCode(secret),
      );
      expect(
        sessions.classify(await thisSession(created.sessionId), ALICE),
      ).toBe('active');
    });

    it('refuses a code that was already used (replay)', async () => {
      const { secret } = await enrollTotp(ALICE);
      const code = currentTotpCode(secret);
      const first = await sessions.createSession(ALICE, {});
      await mfa.verifyTotpCode(first.sessionId, ALICE, code);

      const second = await sessions.createSession(ALICE, {});
      await expect(
        mfa.verifyTotpCode(second.sessionId, ALICE, code),
      ).rejects.toThrow('sudah dipakai');
    });

    it('refuses a wrong code and records the failure', async () => {
      await enrollTotp(ALICE);
      const created = await sessions.createSession(ALICE, {});
      await expect(
        mfa.verifyTotpCode(created.sessionId, ALICE, '000000'),
      ).rejects.toThrow('Kode salah');
      const events = await activity.list(ALICE);
      expect(events[0]).toMatchObject({
        type: 'mfa_failed',
        detail: 'Authenticator App',
      });
    });

    it('locks the session out after too many wrong guesses', async () => {
      await enrollTotp(ALICE);
      const created = await sessions.createSession(ALICE, {});
      for (let i = 0; i < OTP_MAX_ATTEMPTS; i++) {
        await expect(
          mfa.verifyTotpCode(created.sessionId, ALICE, '000000'),
        ).rejects.toThrow();
      }
      await expect(
        mfa.verifyTotpCode(created.sessionId, ALICE, '000000'),
      ).rejects.toThrow('Terlalu banyak percobaan');
    });

    it('refuses setMethod("totp") until an authenticator is enrolled', async () => {
      const sid = await stepUpSession(ALICE);
      await expect(mfa.setMethod(sid, ALICE, 'totp')).rejects.toThrow(
        'Atur aplikasi authenticator',
      );
    });

    it('refuses reset while totp is the active method', async () => {
      const { secret, sid } = await enrollTotp(ALICE);
      await mfa.verifyTotpCode(sid, ALICE, currentTotpCode(secret));
      await expect(mfa.totpReset(sid, ALICE)).rejects.toThrow(
        'Pilih metode lain',
      );
      expect((await mfa.getState(ALICE)).totpEnabled).toBe(true);
    });

    it('allows reset after switching away, and the old code stops working', async () => {
      const { secret, sid } = await enrollTotp(ALICE);
      // setMethod('none') is leaving an enabled method, so it needs a fresh
      // verification first — exactly like turning off email OTP or passkey.
      await mfa.verifyTotpCode(sid, ALICE, currentTotpCode(secret));
      await mfa.setMethod(sid, ALICE, 'none');
      await mfa.totpReset(sid, ALICE);
      expect((await mfa.getState(ALICE)).totpEnabled).toBe(false);

      // Re-enabling now needs a fresh enrolment, not the old secret.
      await expect(mfa.setMethod(sid, ALICE, 'totp')).rejects.toThrow(
        'Atur aplikasi authenticator',
      );
      // And since the account's method is back to "none", even a (still
      // mathematically valid) code from the old secret is refused outright.
      const freshLogin = await sessions.createSession(ALICE, {});
      await expect(
        mfa.verifyTotpCode(
          freshLogin.sessionId,
          ALICE,
          currentTotpCode(secret),
        ),
      ).rejects.toThrow('tidak aktif');
    });

    it("keeps accounts isolated: one email's code does not verify another's", async () => {
      const alice = await enrollTotp(ALICE);
      await enrollTotp(BOB);
      const bobLogin = await sessions.createSession(BOB, {});
      await expect(
        mfa.verifyTotpCode(
          bobLogin.sessionId,
          BOB,
          currentTotpCode(alice.secret),
        ),
      ).rejects.toThrow('Kode salah');
    });
  });

  describe('recovery codes (student)', () => {
    const rowOf = (sid: string) =>
      prisma.userSession.findUniqueOrThrow({ where: { id: sid } });
    const digest = (code: string, owner = ALICE) =>
      recoveryCodeDigest('user', owner, normalizeRecoveryCode(code)!);

    /** Turns email OTP on from a session holding the passphrase half and
     * hands back the codes. */
    async function enableWithCodes() {
      const sid = await stepUpSession(ALICE);
      const state = await mfa.setMethod(sid, ALICE, 'email_otp');
      return { sid, codes: state.recoveryCodes! };
    }

    const pendingLogin = async () =>
      (await sessions.createSession(ALICE, {})).sessionId;

    /** Clears both step-up halves, then gives back the passphrase half. */
    async function lapseStepUp(sid: string) {
      await prisma.userSession.update({
        where: { id: sid },
        data: { passphraseStepUpUntil: null, stepUpUntil: null },
      });
    }

    it('enabling MFA from none returns 10 codes once; DB holds only digests (no plaintext match)', async () => {
      const { sid, codes } = await enableWithCodes();
      expect(codes).toHaveLength(10);
      expect(new Set(codes).size).toBe(10);
      for (const code of codes)
        expect(code).toMatch(/^[2-9A-Z]{5}-[2-9A-Z]{5}$/);

      const rows = await prisma.userRecoveryCode.findMany({
        where: { email: ALICE },
      });
      expect(rows).toHaveLength(10);
      const hashes = rows.map((r) => r.codeHash).sort();
      expect(hashes).toEqual(codes.map((c) => digest(c)).sort());
      for (const code of codes) {
        expect(hashes).not.toContain(code);
        expect(hashes).not.toContain(normalizeRecoveryCode(code));
      }
      expect((await activity.list(ALICE)).map((e) => e.type)).toContain(
        'recovery_codes_generated',
      );
      // Part of the none -> method switch: marked so no separate "regenerated"
      // alert goes out next to the method-change one.
      await expect(
        prisma.userSecurityEvent.findFirstOrThrow({
          where: { email: ALICE, type: 'recovery_codes_generated' },
        }),
      ).resolves.toMatchObject({ detail: 'initial' });
      const state = await mfa.getState(ALICE, sid);
      expect(state.recoveryCodesRemaining).toBe(10);
      expect('recoveryCodes' in state).toBe(false);
    });

    it('replaces leftover codes when MFA is enabled again', async () => {
      await prisma.userRecoveryCode.create({
        data: { email: ALICE, codeHash: 'leftover' },
      });
      await enableWithCodes();
      const rows = await prisma.userRecoveryCode.findMany({
        where: { email: ALICE },
      });
      expect(rows).toHaveLength(10);
      expect(rows.some((r) => r.codeHash === 'leftover')).toBe(false);
    });

    it('switching between two enabled methods returns no codes and keeps the old ones', async () => {
      const { sid, codes } = await enableWithCodes();
      await prisma.userPasskey.create({
        data: { email: ALICE, credentialId: 'cred-1', publicKey: 'pk' },
      });
      await lapseStepUp(sid);
      await passphrase.verifyStepUp(sid, ALICE, PASS, {});
      await otpStepUp(sid, ALICE);

      const result = await mfa.setMethod(sid, ALICE, 'passkey');
      expect(result.method).toBe('passkey');
      expect('recoveryCodes' in result).toBe(false);
      const rows = await prisma.userRecoveryCode.findMany({
        where: { email: ALICE },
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
        mfa.verifyRecoveryCode(sid, ALICE, codes[0]),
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
      // The passphrase half is never granted by a code.
      expect(after.passphraseStepUpUntil).toBeNull();
      expect((await sessions.findSession(sid, ALICE)).state).toBe('active');

      const events = await activity.list(ALICE);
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
      await passphrase.verifyStepUp(sid, ALICE, PASS, {});
      expect((await mfa.setMethod(sid, ALICE, 'none')).method).toBe('none');
    });

    it('works as the MFA half of a step-up on an active session', async () => {
      const { sid: first, codes } = await enableWithCodes();
      await lapseStepUp(first);
      await passphrase.verifyStepUp(first, ALICE, PASS, {});
      await expect(mfa.setMethod(first, ALICE, 'none')).rejects.toMatchObject({
        status: 403,
        response: { need: ['mfa'] },
      });
      await expect(
        mfa.verifyRecoveryCode(first, ALICE, codes[1]),
      ).resolves.toEqual({ purpose: 'step_up', remaining: 9 });
      expect((await mfa.setMethod(first, ALICE, 'none')).method).toBe('none');
      // A step-up use records recovery_code_used but no login_success.
      const types = (await activity.list(ALICE)).map((e) => e.type);
      expect(types).toContain('recovery_code_used');
      expect(types).not.toContain('login_success');
    });

    it('a used code is refused the second time', async () => {
      const { codes } = await enableWithCodes();
      const first = await pendingLogin();
      await mfa.verifyRecoveryCode(first, ALICE, codes[0]);

      const second = await pendingLogin();
      await expect(
        mfa.verifyRecoveryCode(second, ALICE, codes[0]),
      ).rejects.toMatchObject({ status: 400 });
      expect((await rowOf(second)).mfaVerifiedAt).toBeNull();
      expect((await mfa.getState(ALICE)).recoveryCodesRemaining).toBe(9);
      expect((await activity.list(ALICE)).map((e) => e.detail)).toContain(
        'Recovery code',
      );
    });

    it('parallel verify of the same code: exactly one fulfils', async () => {
      const { codes } = await enableWithCodes();
      const [a, b] = await Promise.all([pendingLogin(), pendingLogin()]);
      const results = await Promise.allSettled([
        mfa.verifyRecoveryCode(a, ALICE, codes[0]),
        mfa.verifyRecoveryCode(b, ALICE, codes[0]),
      ]);
      expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
      expect(results.filter((r) => r.status === 'rejected')).toHaveLength(1);
      expect((await mfa.getState(ALICE)).recoveryCodesRemaining).toBe(9);
      const verified = await prisma.userSession.count({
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
          mfa.verifyRecoveryCode(sid, ALICE, wrong),
        ).rejects.toMatchObject({ status: 400 });
        expect((await rowOf(sid)).otpAttempts).toBe(i);
      }
      // Even a real code is turned away uncompared once the limit is passed.
      await expect(
        mfa.verifyRecoveryCode(sid, ALICE, codes[0]),
      ).rejects.toMatchObject({
        status: 429,
        response: { message: 'Terlalu banyak percobaan. Login ulang.' },
      });
      expect((await mfa.getState(ALICE)).recoveryCodesRemaining).toBe(10);
      expect((await rowOf(sid)).mfaVerifiedAt).toBeNull();
      const failures = (await activity.list(ALICE)).filter(
        (e) => e.type === 'mfa_failed',
      );
      expect(failures).toHaveLength(OTP_MAX_ATTEMPTS);
      expect(failures.every((e) => e.detail === 'Recovery code')).toBe(true);
    });

    it('malformed input also costs an attempt', async () => {
      await enableWithCodes();
      const sid = await pendingLogin();
      await expect(
        mfa.verifyRecoveryCode(sid, ALICE, 'not a code'),
      ).rejects.toMatchObject({ status: 400 });
      expect((await rowOf(sid)).otpAttempts).toBe(1);
    });

    it("normalised input ('abcde fghjk' lowercase of a real code) is accepted", async () => {
      const { codes } = await enableWithCodes();
      const sid = await pendingLogin();
      const typed = codes[0].toLowerCase().replace('-', ' ');
      expect(typed).toMatch(/^[2-9a-z]{5} [2-9a-z]{5}$/);
      await expect(
        mfa.verifyRecoveryCode(sid, ALICE, typed),
      ).resolves.toMatchObject({ purpose: 'login', remaining: 9 });
    });

    it('regenerate needs full step-up; old codes stop working, 10 new ones work', async () => {
      const { sid, codes: oldCodes } = await enableWithCodes();
      await lapseStepUp(sid);
      await expect(
        mfa.regenerateRecoveryCodes(sid, ALICE),
      ).rejects.toMatchObject({
        status: 403,
        response: { code: 'STEP_UP_REQUIRED', need: ['passphrase', 'mfa'] },
      });

      await passphrase.verifyStepUp(sid, ALICE, PASS, {});
      await otpStepUp(sid, ALICE);
      const result = await mfa.regenerateRecoveryCodes(sid, ALICE);
      expect(result.recoveryCodes).toHaveLength(10);
      expect(result.state.recoveryCodesRemaining).toBe(10);
      expect(result.state.stepUp.satisfied).toBe(true);
      expect(result.recoveryCodes.some((c) => oldCodes.includes(c))).toBe(
        false,
      );
      expect((await activity.list(ALICE))[0]).toMatchObject({
        type: 'recovery_codes_generated',
      });
      // A regeneration is not the initial batch: its alert still goes out.
      await expect(
        prisma.userSecurityEvent.findFirstOrThrow({
          where: {
            email: ALICE,
            type: 'recovery_codes_generated',
            detail: null,
          },
        }),
      ).resolves.toBeTruthy();

      const stale = await pendingLogin();
      await expect(
        mfa.verifyRecoveryCode(stale, ALICE, oldCodes[0]),
      ).rejects.toMatchObject({ status: 400 });
      const fresh = await pendingLogin();
      await expect(
        mfa.verifyRecoveryCode(fresh, ALICE, result.recoveryCodes[0]),
      ).resolves.toMatchObject({ remaining: 9 });
    });

    it('regenerate refuses a pending login and an account without MFA', async () => {
      await enableWithCodes();
      const pending = await pendingLogin();
      await expect(mfa.regenerateRecoveryCodes(pending, ALICE)).rejects.toThrow(
        'Sesi tidak valid',
      );

      const sid = await stepUpSession(BOB);
      await expect(mfa.regenerateRecoveryCodes(sid, BOB)).rejects.toMatchObject(
        { status: 400 },
      );
      expect(
        await prisma.userRecoveryCode.count({ where: { email: BOB } }),
      ).toBe(0);
    });

    it('turning MFA off deletes all codes; remaining = 0', async () => {
      const { sid } = await enableWithCodes();
      await lapseStepUp(sid);
      await passphrase.verifyStepUp(sid, ALICE, PASS, {});
      await otpStepUp(sid, ALICE);
      const state = await mfa.setMethod(sid, ALICE, 'none');
      expect(state.recoveryCodesRemaining).toBe(0);
      expect(
        await prisma.userRecoveryCode.count({ where: { email: ALICE } }),
      ).toBe(0);
    });

    it("another student's code is refused", async () => {
      await enableWithCodes();
      const theirs = generateRecoveryCodes(1)[0];
      await prisma.userRecoveryCode.create({
        data: { email: BOB, codeHash: digest(theirs, BOB) },
      });
      const sid = await pendingLogin();
      await expect(
        mfa.verifyRecoveryCode(sid, ALICE, theirs),
      ).rejects.toMatchObject({ status: 400 });
      expect(
        await prisma.userRecoveryCode.count({
          where: { email: BOB, usedAt: null },
        }),
      ).toBe(1);
    });

    it('refuses a session that is not valid', async () => {
      const { codes } = await enableWithCodes();
      const sid = await pendingLogin();
      await sessions.end(ALICE, sid);
      await expect(
        mfa.verifyRecoveryCode(sid, ALICE, codes[0]),
      ).rejects.toThrow('Sesi tidak valid');
      expect((await mfa.getState(ALICE)).recoveryCodesRemaining).toBe(10);
    });

    it('is refused when the account has no MFA method', async () => {
      const created = await sessions.createSession(ALICE, {});
      await prisma.userRecoveryCode.create({
        data: { email: ALICE, codeHash: digest('ABCDE-FGHJK') },
      });
      await expect(
        mfa.verifyRecoveryCode(created.sessionId, ALICE, 'ABCDE-FGHJK'),
      ).rejects.toThrow('tidak aktif');
    });
  });

  describe('describeUserAgent', () => {
    it.each([
      [
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36',
        { browser: 'Chrome', os: 'macOS', device: 'desktop' },
      ],
      [
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36 Edg/126.0',
        { browser: 'Edge', os: 'Windows', device: 'desktop' },
      ],
      [
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
        { browser: 'Safari', os: 'iOS', device: 'mobile' },
      ],
      [
        'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36',
        { browser: 'Chrome', os: 'Android', device: 'mobile' },
      ],
      [
        undefined,
        {
          browser: 'Browser',
          os: 'Perangkat tidak dikenal',
          device: 'desktop',
        },
      ],
    ])('labels %s', (ua, expected) => {
      expect(describeUserAgent(ua)).toEqual(expected);
    });
  });
});
