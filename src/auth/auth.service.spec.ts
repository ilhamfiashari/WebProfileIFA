import * as bcrypt from 'bcryptjs';
import { BadRequestException, UnauthorizedException } from '@nestjs/common';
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
  const service = new AuthService(
    prisma as never,
    jwt as never,
    mailer as never,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.ADMIN_EMAIL = 'firman@example.com';
    process.env.PASSWORD_RESET_URL_BASE = 'https://example.com';
  });

  afterAll(() => {
    delete process.env.ADMIN_EMAIL;
    delete process.env.PASSWORD_RESET_URL_BASE;
  });

  it('uses a valid cost-12 hash for unknown-user timing equalization', async () => {
    expect(bcrypt.getRounds(UNKNOWN_USER_HASH)).toBe(12);
    prisma.adminUser.findUnique.mockResolvedValue(null);

    await expect(
      service.login('missing', 'wrong-password'),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('binds a new JWT to the current token version', async () => {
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
    });
  });

  it('increments tokenVersion when changing the password', async () => {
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
    );

    expect(prisma.adminUser.update).toHaveBeenCalledTimes(1);
    const [updateArgs] = prisma.adminUser.update.mock.calls[0] as unknown as [
      {
        where: { id: string };
        data: { tokenVersion: { increment: number } };
      },
    ];
    expect(updateArgs.where).toEqual({ id: 'admin-1' });
    expect(updateArgs.data.tokenVersion).toEqual({ increment: 1 });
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
    prisma.adminUser.updateMany.mockResolvedValue({ count: 1 });

    await service.resetPassword('a'.repeat(43), 'a-new-secure-password');

    const updateArgs = prisma.adminUser.updateMany.mock.calls[0][0];
    expect(updateArgs.where.passwordResetTokenHash).toBe(
      hashPasswordResetToken('a'.repeat(43)),
    );
    expect(updateArgs.data.passwordResetTokenHash).toBeNull();
    expect(updateArgs.data.passwordResetExpiresAt).toBeNull();
    expect(updateArgs.data.tokenVersion).toEqual({ increment: 1 });
    expect(bcrypt.getRounds(updateArgs.data.passwordHash)).toBe(12);
  });

  it('rejects an invalid, expired, or already-used reset token', async () => {
    prisma.adminUser.updateMany.mockResolvedValue({ count: 0 });

    await expect(
      service.resetPassword('b'.repeat(43), 'a-new-secure-password'),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
