import { isPublicIp, VisitorsService } from './visitors.service';

describe('VisitorsService', () => {
  const prisma = {
    visitorVisit: {
      findFirst: jest.fn(),
      create: jest.fn(),
      count: jest.fn(),
      groupBy: jest.fn(),
      findMany: jest.fn(),
    },
  };
  const service = new VisitorsService(prisma as never);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('recognizes public and private addresses', () => {
    expect(isPublicIp('8.8.8.8')).toBe(true);
    expect(isPublicIp('10.10.0.1')).toBe(false);
    expect(isPublicIp('127.0.0.1')).toBe(false);
    expect(isPublicIp('192.168.1.1')).toBe(false);
    expect(isPublicIp('::1')).toBe(false);
    expect(isPublicIp('2606:4700:4700::1111')).toBe(true);
  });

  it('does not record private addresses or bots', async () => {
    await expect(
      service.track({
        ipAddress: '127.0.0.1',
        userAgent: 'Mozilla/5.0',
        path: '/',
      }),
    ).resolves.toEqual({ tracked: false, reason: 'non-public-ip' });

    await expect(
      service.track({
        ipAddress: '8.8.8.8',
        userAgent: 'Googlebot/2.1',
        path: '/',
      }),
    ).resolves.toEqual({ tracked: false, reason: 'automated-client' });
    expect(prisma.visitorVisit.create).not.toHaveBeenCalled();
  });

  it('records a public visit and reuses a known location', async () => {
    const location = {
      countryCode: 'ID',
      country: 'Indonesia',
      region: 'Lampung',
      city: 'Bandar Lampung',
      latitude: -5.4,
      longitude: 105.3,
      timezone: 'Asia/Jakarta',
    };
    prisma.visitorVisit.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(location);
    prisma.visitorVisit.create.mockResolvedValue({
      id: 'visit-1',
      visitedAt: new Date('2026-08-31T10:00:00Z'),
    });

    const result = await service.track({
      ipAddress: '::ffff:8.8.8.8',
      userAgent: 'Mozilla/5.0',
      path: '/courses?ignored=true',
      referrer: 'https://example.com/reset-password?token=secret-token',
    });

    expect(result.tracked).toBe(true);
    expect(prisma.visitorVisit.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          ipAddress: '8.8.8.8',
          path: '/courses',
          referrer: 'https://example.com/reset-password',
          ...location,
        }),
      }),
    );
  });

  it('builds daily, unique-visitor, and top-page analytics', async () => {
    const periodVisits = [
      {
        ipAddress: '8.8.8.8',
        path: '/',
        visitedAt: new Date('2026-08-30T18:00:00Z'),
      },
      {
        ipAddress: '8.8.8.8',
        path: '/courses',
        visitedAt: new Date('2026-08-31T01:00:00Z'),
      },
      {
        ipAddress: '1.1.1.1',
        path: '/',
        visitedAt: new Date('2026-08-31T02:00:00Z'),
      },
    ];
    prisma.visitorVisit.count.mockResolvedValue(9);
    prisma.visitorVisit.groupBy.mockResolvedValue([
      { ipAddress: '8.8.8.8' },
      { ipAddress: '1.1.1.1' },
    ]);
    prisma.visitorVisit.findMany
      .mockResolvedValueOnce(periodVisits)
      .mockResolvedValueOnce([]);

    const result = await service.analytics(7, 25);

    expect(result.summary.totalVisits).toBe(9);
    expect(result.summary.uniqueVisitors).toBe(2);
    expect(result.summary.periodVisits).toBe(3);
    expect(result.summary.uniquePeriodVisitors).toBe(2);
    expect(result.topPages[0]).toEqual({ path: '/', visits: 2 });
    expect(result.daily).toHaveLength(7);
  });
});
