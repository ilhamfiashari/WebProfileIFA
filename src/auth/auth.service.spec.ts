import * as bcrypt from 'bcryptjs';
import { UnauthorizedException } from '@nestjs/common';
import { AuthService, UNKNOWN_USER_HASH } from './auth.service';

describe('AuthService security', () => {
  const prisma = {
    adminUser: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
  };
  const jwt = { signAsync: jest.fn() };
  const service = new AuthService(prisma as never, jwt as never);

  beforeEach(() => jest.clearAllMocks());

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
});
