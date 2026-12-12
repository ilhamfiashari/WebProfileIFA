import { SiteUsersService, roleOf } from './site-users.service';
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
    userSession: { findMany: jest.fn(), updateMany: jest.fn() },
  };
  const activityLog = {
    recent: jest.fn().mockResolvedValue([]),
    record: jest.fn(),
  };
  const sessions = { activeEmailSet: jest.fn().mockResolvedValue(new Set()) };
  const service = new SiteUsersService(
    prisma as never,
    activityLog as never,
    sessions as never,
  );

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

  it('logs a successful login on the Activity Logs page, actor = the email', async () => {
    mockedVerify.mockResolvedValue({
      email: 'Someone@Example.com',
      emailVerified: true,
    });

    await service.recordLogin({ idToken: 'token', userAgent: 'ua' });

    expect(activityLog.record).toHaveBeenCalledWith(
      expect.objectContaining({
        category: 'auth',
        action: 'auth.login_success',
        actor: 'someone@example.com',
        userAgent: 'ua',
      }),
    );
  });

  it('does not log anything for a token that fails verification', async () => {
    mockedVerify.mockRejectedValue(new Error('bad signature'));

    await service.recordLogin({ idToken: 'garbage' });

    expect(activityLog.record).not.toHaveBeenCalled();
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

  it('records a logout by lowercased email, and logs it too', async () => {
    await service.recordLogout('Someone@Example.com');

    expect(prisma.siteUser.updateMany).toHaveBeenCalledWith({
      where: { email: 'someone@example.com' },
      data: { lastLogoutAt: expect.any(Date) },
    });
    expect(activityLog.record).toHaveBeenCalledWith(
      expect.objectContaining({
        category: 'auth',
        action: 'auth.logout',
        actor: 'someone@example.com',
      }),
    );
  });

  describe('roles', () => {
    afterEach(() => {
      delete process.env.ADMIN_EMAIL;
    });

    it('follows the account domain, with the owner as admin', () => {
      process.env.ADMIN_EMAIL = 'Owner@if.itera.ac.id';
      expect(roleOf('owner@if.itera.ac.id')).toBe('admin');
      expect(roleOf('dosen@if.itera.ac.id')).toBe('dosen');
      expect(roleOf('Ada.121450123@student.itera.ac.id')).toBe('mahasiswa');
      expect(roleOf('someone@gmail.com')).toBe('lainnya');
      // look-alike domains are not campus accounts
      expect(roleOf('x@student.itera.ac.id.evil.com')).toBe('lainnya');
    });
  });

  it('marks a visitor active only while they have a live session right now', async () => {
    prisma.siteUser.findMany.mockResolvedValue([
      { email: 'a@if.itera.ac.id', lastLoginAt: new Date() },
      // Logged in a minute ago is not "active" without a live session —
      // e.g. they already logged out, or the session idled out.
      { email: 'b@gmail.com', lastLoginAt: new Date() },
    ]);
    sessions.activeEmailSet.mockResolvedValue(new Set(['a@if.itera.ac.id']));

    const users = await service.list();

    expect(users.map((user) => [user.role, user.active])).toEqual([
      ['dosen', true],
      ['lainnya', false],
    ]);
  });

  it('counts users per role and new ones over the last month', async () => {
    const day = 24 * 60 * 60 * 1000;
    prisma.siteUser.findMany.mockResolvedValue([
      { email: 'a@student.itera.ac.id', firstLoginAt: new Date() },
      {
        email: 'b@student.itera.ac.id',
        firstLoginAt: new Date(Date.now() - 90 * day),
      },
      { email: 'c@if.itera.ac.id', firstLoginAt: new Date() },
    ]);
    prisma.userSession.findMany.mockResolvedValue([]);
    const overview = await service.securityOverview();
    expect(overview.stats.mahasiswa).toEqual({ value: 2, newThisMonth: 1 });
    expect(overview.stats.dosen).toEqual({ value: 1, newThisMonth: 1 });
    expect(overview.stats.total.value).toBe(3);
  });

  it('lists only real sessions: not revoked, not expired, second factor done', async () => {
    prisma.siteUser.findMany.mockResolvedValue([]);
    prisma.userSession.findMany.mockResolvedValue([]);
    await service.securityOverview();
    const where = prisma.userSession.findMany.mock.calls[0][0].where as {
      revokedAt: null;
      OR: unknown[];
    };
    expect(where.revokedAt).toBeNull();
    expect(where.OR).toHaveLength(2);
  });

  it('revokes a session once', async () => {
    prisma.userSession.updateMany.mockResolvedValue({ count: 1 });
    await expect(service.revokeSession('s1')).resolves.toEqual({ revoked: 1 });
    expect(prisma.userSession.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 's1', revokedAt: null } }),
    );
  });
});
