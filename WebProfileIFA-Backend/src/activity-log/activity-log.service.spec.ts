import { ActivityLogService } from './activity-log.service';

function setup() {
  const prisma = {
    activityLog: {
      create: jest.fn().mockResolvedValue({}),
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
      findUnique: jest.fn(),
    },
  };
  return { prisma, service: new ActivityLogService(prisma as never) };
}

describe('ActivityLogService', () => {
  it('records best-effort: a failing write does not throw', async () => {
    const { prisma, service } = setup();
    prisma.activityLog.create.mockRejectedValue(new Error('db down'));
    await expect(
      service.record({
        actor: 'admin',
        category: 'content',
        action: 'post.created',
      }),
    ).resolves.toBeUndefined();
  });

  it('truncates what it stores', async () => {
    const { prisma, service } = setup();
    await service.record({
      actor: 'admin',
      category: 'content',
      action: 'post.created',
      detail: 'd'.repeat(999),
      userAgent: 'u'.repeat(999),
    });
    const data = prisma.activityLog.create.mock.calls[0][0].data as {
      detail: string;
      userAgent: string;
    };
    expect(data.detail).toHaveLength(200);
    expect(data.userAgent).toHaveLength(300);
  });

  it('filters by WIB day range and category, and compares with the previous period', async () => {
    const { prisma, service } = setup();
    await service.list({
      from: '2026-09-10',
      to: '2026-09-19',
      category: 'auth',
    });
    const listWhere = prisma.activityLog.findMany.mock.calls[0][0].where as {
      createdAt: { gte: Date; lt: Date };
      category: string;
    };
    expect(listWhere.category).toBe('auth');
    // 10 Sep 00:00 WIB .. 20 Sep 00:00 WIB
    expect(listWhere.createdAt.gte.toISOString()).toBe(
      '2026-09-09T17:00:00.000Z',
    );
    expect(listWhere.createdAt.lt.toISOString()).toBe(
      '2026-09-19T17:00:00.000Z',
    );
    // the previous period is the 10 days right before
    const previousCall = prisma.activityLog.count.mock.calls.find(
      ([arg]) =>
        (arg.where.createdAt.lt as Date).toISOString() ===
        '2026-09-09T17:00:00.000Z',
    );
    expect(previousCall).toBeDefined();
  });

  it('ignores a category it does not know instead of querying it', async () => {
    const { prisma, service } = setup();
    await service.list({ category: 'nonsense' });
    const where = prisma.activityLog.findMany.mock.calls[0][0].where as object;
    expect(where).not.toHaveProperty('category');
  });

  it('caps the page size and searches across the text columns', async () => {
    const { prisma, service } = setup();
    await service.list({ pageSize: 9999, q: ' admin ' });
    const args = prisma.activityLog.findMany.mock.calls[0][0] as {
      take: number;
      where: { OR: unknown[] };
    };
    expect(args.take).toBe(50);
    expect(args.where.OR).toHaveLength(5);
  });
});
