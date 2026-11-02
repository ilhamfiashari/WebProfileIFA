import * as bcrypt from 'bcryptjs';
import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { hashPassword, verifyPassword } from '../common/password-hash';
import {
  AuthService,
  hashPasswordResetToken,
  UNKNOWN_USER_HASH,
} from './auth.service';

describe('AuthService security', () => {
  const prisma = {
    adminUser: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
  };
  const jwt = { signAsync: jest.fn() };
  const mailer = { sendResetLink: jest.fn() };
  const adminSessions = {
    create: jest.fn(),
    revokeOthers: jest.fn(),
    revokeAll: jest.fn(),
    end: jest.fn(),
    countStepUpAttempt: jest.fn(),
    findSession: jest.fn(),
    resetStepUpAttempts: jest.fn(),
  };
  const adminActivity = { record: jest.fn() };
  const service = new AuthService(
    prisma as never,
    jwt as never,
    mailer,
    adminSessions as never,
    adminActivity as never,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.ADMIN_EMAIL = 'firman@example.com';
    process.env.PASSWORD_RESET_URL_BASE = 'https://example.com';
    adminSessions.create.mockResolvedValue({
      session: { id: 'sess-1' },
      mfaRequired: false,
      mfaMethod: 'none',
    });
    adminSessions.revokeOthers.mockResolvedValue({ revoked: 2 });
    adminSessions.revokeAll.mockResolvedValue({ revoked: 3 });
    adminSessions.countStepUpAttempt.mockResolvedValue(1);
  });

  afterAll(() => {
    delete process.env.ADMIN_EMAIL;
    delete process.env.PASSWORD_RESET_URL_BASE;
  });

  it('uses a valid Argon2id hash for unknown-user timing equalization', async () => {
    expect(UNKNOWN_USER_HASH.startsWith('$argon2id$')).toBe(true);
    await expect(verifyPassword('anything', UNKNOWN_USER_HASH)).resolves.toBe(
      false,
    );
    prisma.adminUser.findUnique.mockResolvedValue(null);

    await expect(
      service.login('missing', 'wrong-password'),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('binds a new JWT to the current token version and its tracked session', async () => {
    const passwordHash = await bcrypt.hash('correct-password', 4);
    prisma.adminUser.findUnique.mockResolvedValue({
      id: 'admin-1',
      username: 'admin',
      passwordHash,
      tokenVersion: 7,
    });
    jwt.signAsync.mockResolvedValue('signed-token');

    await service.login('admin', 'correct-password');

    expect(jwt.signAsync).toHaveBeenCalledWith({
      sub: 'admin-1',
      username: 'admin',
      tokenVersion: 7,
      sid: 'sess-1',
    });
  });

  it('migrates a legacy bcrypt hash to Argon2id on successful login', async () => {
    const passwordHash = await bcrypt.hash('correct-password', 4);
    prisma.adminUser.findUnique.mockResolvedValue({
      id: 'admin-1',
      username: 'admin',
      passwordHash,
      tokenVersion: 1,
    });
    jwt.signAsync.mockResolvedValue('signed-token');

    await service.login('admin', 'correct-password');

    expect(prisma.adminUser.update).toHaveBeenCalledTimes(1);
    const [updateArgs] = prisma.adminUser.update.mock.calls[0] as unknown as [
      { where: { id: string }; data: { passwordHash: string } },
    ];
    expect(updateArgs.where).toEqual({ id: 'admin-1' });
    expect(updateArgs.data.passwordHash.startsWith('$argon2id$')).toBe(true);
    await expect(
      verifyPassword('correct-password', updateArgs.data.passwordHash),
    ).resolves.toBe(true);
  });

  it('does not re-hash an account already on Argon2id', async () => {
    const passwordHash = await hashPassword('correct-password');
    prisma.adminUser.findUnique.mockResolvedValue({
      id: 'admin-1',
      username: 'admin',
      passwordHash,
      tokenVersion: 1,
    });
    jwt.signAsync.mockResolvedValue('signed-token');

    await service.login('admin', 'correct-password');

    expect(prisma.adminUser.update).not.toHaveBeenCalled();
  });

  it('records a wrong password against the real account only', async () => {
    const passwordHash = await bcrypt.hash('correct-password', 4);
    prisma.adminUser.findUnique.mockResolvedValueOnce({
      id: 'admin-1',
      username: 'admin',
      passwordHash,
      tokenVersion: 1,
    });
    await expect(
      service.login('admin', 'wrong-password', { ipAddress: '1.2.3.4' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(adminActivity.record).toHaveBeenCalledWith(
      'admin-1',
      'login_failed',
      { ipAddress: '1.2.3.4' },
      'Invalid password',
    );

    adminActivity.record.mockClear();
    prisma.adminUser.findUnique.mockResolvedValueOnce(null);
    await expect(service.login('nobody', 'x')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(adminActivity.record).not.toHaveBeenCalled();
    expect(adminSessions.create).not.toHaveBeenCalled();
  });

  it('hands back a pending session, without a login event, when MFA is on', async () => {
    const passwordHash = await bcrypt.hash('correct-password', 4);
    prisma.adminUser.findUnique.mockResolvedValue({
      id: 'admin-1',
      username: 'admin',
      passwordHash,
      tokenVersion: 1,
    });
    jwt.signAsync.mockResolvedValue('signed-token');
    adminSessions.create.mockResolvedValue({
      session: { id: 'sess-2' },
      mfaRequired: true,
      mfaMethod: 'passkey',
    });

    const result = await service.login('admin', 'correct-password');

    expect(result).toMatchObject({
      accessToken: 'signed-token',
      mfaRequired: true,
      mfaMethod: 'passkey',
    });
    // login_success is written once the second factor completes, not now.
    expect(adminActivity.record).not.toHaveBeenCalled();
  });

  it('changes the password without voiding the current login, and signs the others out', async () => {
    const passwordHash = await bcrypt.hash('current-password', 4);
    prisma.adminUser.findUnique.mockResolvedValue({
      id: 'admin-1',
      username: 'admin',
      passwordHash,
      tokenVersion: 2,
    });
    prisma.adminUser.update.mockResolvedValue({});

    const result = await service.changePassword(
      'admin-1',
      'current-password',
      'a-new-secure-password',
      { currentSid: 'sid-1' },
    );

    const [updateArgs] = prisma.adminUser.update.mock.calls[0] as unknown as [
      { where: { id: string }; data: Record<string, unknown> },
    ];
    expect(updateArgs.where).toEqual({ id: 'admin-1' });
    expect(updateArgs.data.tokenVersion).toBeUndefined();
    expect(adminSessions.revokeOthers).toHaveBeenCalledWith('admin-1', 'sid-1');
    expect(result.signedOutSessions).toBe(2);
    expect(adminActivity.record).toHaveBeenCalledWith(
      'admin-1',
      'password_changed',
      undefined,
      '2 other session(s) signed out',
    );
  });

  it('with MFA on and no fresh MFA check, refuses before counting a password attempt', async () => {
    prisma.adminUser.findUnique.mockResolvedValue({
      id: 'admin-1',
      username: 'admin',
      passwordHash: await bcrypt.hash('current-password', 4),
      mfaMethod: 'email_otp',
    });
    adminSessions.findSession.mockResolvedValue({
      session: { id: 'sid-1', stepUpUntil: null, passphraseStepUpUntil: null },
      state: 'active',
    });

    await expect(
      service.changePassword('admin-1', 'current-password', 'new-password-1', {
        currentSid: 'sid-1',
      }),
    ).rejects.toMatchObject({
      status: 403,
      response: { code: 'STEP_UP_REQUIRED', need: ['mfa'] },
    });
    expect(adminSessions.countStepUpAttempt).not.toHaveBeenCalled();
    expect(prisma.adminUser.update).not.toHaveBeenCalled();
  });

  it('with MFA on and a fresh MFA check, proceeds to the current-password half', async () => {
    prisma.adminUser.findUnique.mockResolvedValue({
      id: 'admin-1',
      username: 'admin',
      passwordHash: await bcrypt.hash('current-password', 4),
      mfaMethod: 'email_otp',
    });
    adminSessions.findSession.mockResolvedValue({
      session: {
        id: 'sid-1',
        stepUpUntil: new Date(Date.now() + 60_000),
        passphraseStepUpUntil: null,
      },
      state: 'active',
    });
    prisma.adminUser.update.mockResolvedValue({});

    await expect(
      service.changePassword('admin-1', 'current-password', 'new-password-1', {
        currentSid: 'sid-1',
      }),
    ).resolves.toMatchObject({ success: true });
    expect(adminSessions.countStepUpAttempt).toHaveBeenCalledTimes(1);
  });

  it('with MFA off, never looks at the MFA half', async () => {
    prisma.adminUser.findUnique.mockResolvedValue({
      id: 'admin-1',
      username: 'admin',
      passwordHash: await bcrypt.hash('current-password', 4),
      mfaMethod: 'none',
    });
    prisma.adminUser.update.mockResolvedValue({});
    await service.changePassword(
      'admin-1',
      'current-password',
      'new-password-1',
      { currentSid: 'sid-1' },
    );
    expect(adminSessions.findSession).not.toHaveBeenCalled();
  });

  it('leaves other logins alone only when explicitly asked to', async () => {
    const passwordHash = await bcrypt.hash('current-password', 4);
    prisma.adminUser.findUnique.mockResolvedValue({
      id: 'admin-1',
      username: 'admin',
      passwordHash,
      tokenVersion: 2,
    });
    prisma.adminUser.update.mockResolvedValue({});

    await service.changePassword(
      'admin-1',
      'current-password',
      'a-new-secure-password',
      { currentSid: 'sid-1', logoutOtherSessions: false },
    );

    expect(adminSessions.revokeOthers).not.toHaveBeenCalled();
  });

  it('returns a generic response without querying users for an unknown email', async () => {
    const result = await service.requestPasswordReset('unknown@example.com');

    expect(result.message).toContain('Jika email terdaftar');
    expect(prisma.adminUser.findFirst).not.toHaveBeenCalled();
    expect(mailer.sendResetLink).not.toHaveBeenCalled();
  });

  it('stores only a token hash and sends a time-limited reset link', async () => {
    prisma.adminUser.findFirst.mockResolvedValue({
      id: 'admin-1',
      createdAt: new Date(),
    });
    prisma.adminUser.update.mockResolvedValue({});
    mailer.sendResetLink.mockResolvedValue(undefined);

    await service.requestPasswordReset(' FIRMAN@example.com ');

    expect(prisma.adminUser.update).toHaveBeenCalledTimes(1);
    const updateArgs = prisma.adminUser.update.mock.calls[0][0];
    expect(updateArgs.data.passwordResetTokenHash).toMatch(/^[a-f0-9]{64}$/);
    expect(updateArgs.data.passwordResetExpiresAt).toBeInstanceOf(Date);
    expect(mailer.sendResetLink).toHaveBeenCalledTimes(1);

    const [recipient, resetUrl] = mailer.sendResetLink.mock.calls[0];
    expect(recipient).toBe('firman@example.com');
    const parsedResetUrl = new URL(resetUrl);
    expect(parsedResetUrl.pathname).toBe('/api/admin/reset-password/start');
    const rawToken = parsedResetUrl.searchParams.get('token');
    expect(rawToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(hashPasswordResetToken(rawToken as string)).toBe(
      updateArgs.data.passwordResetTokenHash,
    );
    expect(resetUrl).not.toContain(updateArgs.data.passwordResetTokenHash);
  });

  it('consumes the reset token and revokes existing sessions', async () => {
    prisma.adminUser.findFirst.mockResolvedValue({ id: 'admin-1' });
    prisma.adminUser.updateMany.mockResolvedValue({ count: 1 });

    await service.resetPassword('a'.repeat(43), 'a-new-secure-password');

    const updateArgs = prisma.adminUser.updateMany.mock.calls[0][0];
    expect(updateArgs.where.passwordResetTokenHash).toBe(
      hashPasswordResetToken('a'.repeat(43)),
    );
    expect(updateArgs.data.passwordResetTokenHash).toBeNull();
    expect(updateArgs.data.passwordResetExpiresAt).toBeNull();
    expect(updateArgs.data.tokenVersion).toEqual({ increment: 1 });
    expect(updateArgs.data.passwordHash.startsWith('$argon2id$')).toBe(true);
    expect(adminSessions.revokeAll).toHaveBeenCalledWith('admin-1');
    expect(adminActivity.record).toHaveBeenCalledWith(
      'admin-1',
      'password_reset',
    );
  });

  it('rejects an invalid, expired, or already-used reset token', async () => {
    prisma.adminUser.updateMany.mockResolvedValue({ count: 0 });

    await expect(
      service.resetPassword('b'.repeat(43), 'a-new-secure-password'),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
