import { SiteUsersService } from './site-users.service';
import { verifyGoogleIdToken } from '../auth/google-token-verifier';

jest.mock('../auth/google-token-verifier', () => ({
  verifyGoogleIdToken: jest.fn(),
}));

const mockedVerify = verifyGoogleIdToken as jest.Mock;

describe('SiteUsersService', () => {
  const prisma = {
    siteUser: {
      upsert: jest.fn(),
      updateMany: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
      count: jest.fn(),
    },
  };
  const service = new SiteUsersService(prisma as never);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('rejects an invalid or unverifiable token without touching the database', async () => {
    mockedVerify.mockRejectedValue(new Error('bad signature'));

    const result = await service.recordLogin({ idToken: 'garbage' });

    expect(result).toEqual({ recorded: false, reason: 'invalid-token' });
    expect(prisma.siteUser.upsert).not.toHaveBeenCalled();
  });

  it('rejects a verified token whose email is not marked verified by Google', async () => {
    mockedVerify.mockResolvedValue({
      email: 'x@example.com',
      emailVerified: false,
    });

    const result = await service.recordLogin({ idToken: 'token' });

    expect(result).toEqual({ recorded: false, reason: 'email-not-verified' });
    expect(prisma.siteUser.upsert).not.toHaveBeenCalled();
  });

  it('upserts by lowercased email and reuses a cached location for a known IP', async () => {
    mockedVerify.mockResolvedValue({
      email: 'Firman.Ashari@IF.ITERA.AC.ID',
      emailVerified: true,
      name: 'Ilham',
      picture: 'https://example.com/pic.jpg',
    });
    prisma.siteUser.findFirst.mockResolvedValue({
      lastCountryCode: 'ID',
      lastCountry: 'Indonesia',
      lastRegion: 'Lampung',
      lastCity: 'Bandar Lampung',
      lastLatitude: -5.4,
      lastLongitude: 105.3,
      lastTimezone: 'Asia/Jakarta',
    });

    await service.recordLogin({ idToken: 'token', ipAddress: '8.8.8.8' });

    expect(prisma.siteUser.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { email: 'firman.ashari@if.itera.ac.id' },
        create: expect.objectContaining({
          email: 'firman.ashari@if.itera.ac.id',
          name: 'Ilham',
          picture: 'https://example.com/pic.jpg',
          lastIp: '8.8.8.8',
          lastCountry: 'Indonesia',
          lastCity: 'Bandar Lampung',
        }),
        update: expect.objectContaining({
          loginCount: { increment: 1 },
          lastIp: '8.8.8.8',
          lastCountry: 'Indonesia',
        }),
      }),
    );
  });

  it('does not attempt a geo lookup for a private IP', async () => {
    mockedVerify.mockResolvedValue({
      email: 'x@example.com',
      emailVerified: true,
    });

    await service.recordLogin({ idToken: 'token', ipAddress: '127.0.0.1' });

    expect(prisma.siteUser.findFirst).not.toHaveBeenCalled();
    expect(prisma.siteUser.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({ lastIp: null }),
      }),
    );
  });

  it('records a logout by lowercased email', async () => {
    await service.recordLogout('Someone@Example.com');

    expect(prisma.siteUser.updateMany).toHaveBeenCalledWith({
      where: { email: 'someone@example.com' },
      data: { lastLogoutAt: expect.any(Date) },
    });
  });
});
