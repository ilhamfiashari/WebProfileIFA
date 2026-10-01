import { ExecutionContext, HttpException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaClient } from '@prisma/client';
import { execFileSync } from 'child_process';
import { mkdtempSync, rmSync } from 'fs';
import { SignJWT } from 'jose';
import { tmpdir } from 'os';
import { join } from 'path';
import { currentTotpCode } from '../common/totp';
import type { PrismaService } from '../prisma/prisma.service';
import { describeUserAgent } from './user-agent';
import { ActiveSessionGuard, SessionPolicy } from './active-session.guard';
import { UserAccountMailer } from './user-account-mailer';
import { UserActivityService } from './user-activity.service';
import { UserMfaService } from './user-mfa.service';
import {
  SERVICE_TOKEN_AUDIENCE,
  SERVICE_TOKEN_ISSUER,
  UserServiceGuard,
} from './user-service.guard';
import { UserSessionsService } from './user-sessions.service';
import { UserSettingsService } from './user-settings.service';
import { OTP_MAX_ATTEMPTS } from './user-account.constants';

// Real SQLite + the real migrations: the guarantees worth testing here
// (atomic attempt counting, single-use challenges, per-email scoping) live in
// the queries, which a mocked Prisma client would only echo back.
const SECRET = 'test-secret-that-is-at-least-32-characters-long';
const ALICE = 'alice@student.itera.ac.id';
const BOB = 'bob@student.itera.ac.id';

describe('user-account', () => {
  let workDir: string;
  let prisma: PrismaClient;
  let sessions: UserSessionsService;
  let mfa: UserMfaService;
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
      'accountDeletionRequest',
      'thesisStudent',
    ] as const) {
      await (
        prisma[table] as unknown as { deleteMany: () => Promise<unknown> }
      ).deleteMany();
    }
    const db = prisma as unknown as PrismaService;
    sessions = new UserSessionsService(db);
    activity = new UserActivityService(db);
    mfa = new UserMfaService(
      db,
      sessions,
      mailer as unknown as UserAccountMailer,
      activity,
    );
    settings = new UserSettingsService(
      db,
      mfa,
      sessions,
      mailer as unknown as UserAccountMailer,
      activity,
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
    it('lets a session with no MFA turn email OTP on without a step-up', async () => {
      const created = await sessions.createSession(ALICE, {});
      const state = await mfa.setMethod(created.sessionId, ALICE, 'email_otp');
      expect(state.method).toBe('email_otp');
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
      const created = await sessions.createSession(ALICE, {});
      await expect(
        mfa.setMethod(created.sessionId, ALICE, 'passkey'),
      ).rejects.toThrow('Daftarkan passkey');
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
      const created = await sessions.createSession(ALICE, {});
      const options = await mfa.passkeyRegistrationOptions(
        created.sessionId,
        ALICE,
      );

      expect(options.rp.id).toBe('localhost');
      expect(options.authenticatorSelection?.userVerification).toBe('required');
      const row = await prisma.userSession.findUniqueOrThrow({
        where: { id: created.sessionId },
      });
      expect(row.webauthnChallenge).toBe(options.challenge);
    });

    it('burns the challenge on a failed attempt, so it cannot be retried', async () => {
      const created = await sessions.createSession(ALICE, {});
      await mfa.passkeyRegistrationOptions(created.sessionId, ALICE);

      await expect(
        mfa.passkeyRegistrationVerify(
          created.sessionId,
          ALICE,
          { id: 'x', rawId: 'x', type: 'public-key', response: {} },
          undefined,
        ),
      ).rejects.toThrow('gagal diverifikasi');
      await expect(
        mfa.passkeyRegistrationVerify(created.sessionId, ALICE, {}, undefined),
      ).rejects.toThrow('kedaluwarsa');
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
      const created = await sessions.createSession(ALICE, {});
      const bobs = await prisma.userPasskey.findFirstOrThrow();
      await expect(
        mfa.deletePasskey(created.sessionId, ALICE, bobs.id),
      ).rejects.toThrow('tidak ditemukan');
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
      const created = await sessions.createSession(ALICE, {});
      await mfa.setMethod(created.sessionId, ALICE, 'email_otp');
      await sessions.revoke(ALICE, created.sessionId);
      await activity.record(ALICE, 'session_revoked', {});

      const types = (await activity.list(ALICE)).map((event) => event.type);
      expect(types).toEqual(['session_revoked', 'mfa_method_changed']);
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
      const created = await sessions.createSession(email, {});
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
      const created = await sessions.createSession(ALICE, {});
      const { secret, otpauthUri, qrDataUrl } = await mfa.totpSetup(
        created.sessionId,
        ALICE,
      );
      expect(secret).toMatch(/^[A-Z2-7]{32}$/);
      expect(otpauthUri).toContain(encodeURIComponent(ALICE));
      expect(otpauthUri).toContain(`secret=${secret}`);
      expect(qrDataUrl).toMatch(/^data:image\/png;base64,/);
      expect((await mfa.getState(ALICE)).totpEnabled).toBe(false);
    });

    it('refuses to confirm the wrong code, and nothing is enrolled', async () => {
      const created = await sessions.createSession(ALICE, {});
      const { secret } = await mfa.totpSetup(created.sessionId, ALICE);
      await expect(
        mfa.totpConfirm(created.sessionId, ALICE, secret, '000000'),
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
      const created = await sessions.createSession(ALICE, {});
      await expect(
        mfa.setMethod(created.sessionId, ALICE, 'totp'),
      ).rejects.toThrow('Atur aplikasi authenticator');
    });

    it('refuses reset while totp is the active method', async () => {
      const { sid } = await enrollTotp(ALICE);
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
