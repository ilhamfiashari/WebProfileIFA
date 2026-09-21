import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import {
  fetchGeoLocation,
  isPublicIp,
  normalizeIp,
} from '../common/geo-lookup';
import { PrismaService } from '../prisma/prisma.service';
import { describeUserAgent } from '../user-account/user-agent';
import {
  ACTIVITY_CATEGORIES,
  DATA_CHANGE_CATEGORIES,
  type ActivityCategory,
  type ActivityDescriptor,
} from './activity-map';

const RETENTION_MS = 180 * 24 * 60 * 60_000;
const DAY_MS = 24 * 60 * 60_000;
const WIB = '+07:00';

export type ActivityQuery = {
  from?: string;
  to?: string;
  category?: string;
  action?: string;
  actor?: string;
  q?: string;
  sort?: 'newest' | 'oldest';
  page?: number;
  pageSize?: number;
};

type RecordInput = Partial<ActivityDescriptor> & {
  actor: string;
  action: string;
  category: ActivityCategory;
  detail?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
};

const todayWib = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(
    new Date(),
  );

/** Start of a WIB calendar day, or of the day after `end`. */
function boundary(dateKey: string, end: boolean): Date {
  const start = new Date(`${dateKey}T00:00:00.000${WIB}`);
  return end ? new Date(start.getTime() + DAY_MS) : start;
}

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

@Injectable()
export class ActivityLogService {
  private readonly logger = new Logger(ActivityLogService.name);

  constructor(private readonly prisma: PrismaService) {}

  /** Best-effort: an audit write must never break the action it describes. */
  async record(input: RecordInput): Promise<void> {
    try {
      await this.prisma.activityLog.create({
        data: {
          category: input.category,
          action: input.action.slice(0, 80),
          actor: input.actor.slice(0, 80),
          targetType: input.targetType ?? null,
          targetId: input.targetId ?? null,
          detail: input.detail?.slice(0, 200) ?? null,
          success: input.success ?? true,
          ipAddress: input.ipAddress?.slice(0, 64) || null,
          userAgent: input.userAgent?.slice(0, 300) || null,
        },
      });
    } catch (error) {
      this.logger.warn(
        `Could not record activity "${input.action}": ${(error as Error).message}`,
      );
    }
  }

  /** Inclusive [from, to] in WIB days; defaults to the last 30 days. */
  private range(query: ActivityQuery) {
    const today = todayWib();
    const to = query.to && DATE_KEY.test(query.to) ? query.to : today;
    const fromDefault = new Date(boundary(to, false).getTime() - 29 * DAY_MS);
    const from =
      query.from && DATE_KEY.test(query.from)
        ? query.from
        : new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(
            fromDefault,
          );
    let start = boundary(from, false);
    const end = boundary(to, true);
    if (start >= end) start = new Date(end.getTime() - DAY_MS);
    return { start, end };
  }

  private where(query: ActivityQuery, start: Date, end: Date) {
    const term = query.q?.trim();
    return {
      createdAt: { gte: start, lt: end },
      ...(query.category &&
      (ACTIVITY_CATEGORIES as readonly string[]).includes(query.category)
        ? { category: query.category }
        : {}),
      ...(query.action ? { action: query.action } : {}),
      ...(query.actor ? { actor: query.actor } : {}),
      ...(term
        ? {
            OR: [
              { action: { contains: term } },
              { actor: { contains: term } },
              { targetId: { contains: term } },
              { detail: { contains: term } },
              { ipAddress: { contains: term } },
            ],
          }
        : {}),
    };
  }

  private async counts(start: Date, end: Date) {
    const inRange = { createdAt: { gte: start, lt: end } };
    const [total, loginSuccess, loginFailed, dataChanges] = await Promise.all([
      this.prisma.activityLog.count({ where: inRange }),
      this.prisma.activityLog.count({
        where: { ...inRange, action: 'auth.login_success' },
      }),
      this.prisma.activityLog.count({
        where: { ...inRange, action: 'auth.login_failed' },
      }),
      this.prisma.activityLog.count({
        where: { ...inRange, category: { in: DATA_CHANGE_CATEGORIES } },
      }),
    ]);
    return { total, loginSuccess, loginFailed, dataChanges };
  }

  /** The latest few entries of the given categories, for small dashboards. */
  async recent(categories: ActivityCategory[], limit = 5) {
    const rows = await this.prisma.activityLog.findMany({
      where: { category: { in: categories } },
      orderBy: { createdAt: 'desc' },
      take: Math.min(Math.max(limit, 1), 50),
    });
    return rows.map((row) => this.present(row));
  }

  async list(query: ActivityQuery) {
    const { start, end } = this.range(query);
    const pageSize = Math.min(Math.max(query.pageSize ?? 10, 1), 50);
    const page = Math.max(query.page ?? 1, 1);
    const where = this.where(query, start, end);
    const previousStart = new Date(
      start.getTime() - (end.getTime() - start.getTime()),
    );

    const [rows, total, current, previous, actors, actions] = await Promise.all(
      [
        this.prisma.activityLog.findMany({
          where,
          orderBy: { createdAt: query.sort === 'oldest' ? 'asc' : 'desc' },
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
        this.prisma.activityLog.count({ where }),
        this.counts(start, end),
        this.counts(previousStart, start),
        this.prisma.activityLog.findMany({
          where: { createdAt: { gte: start, lt: end } },
          distinct: ['actor'],
          select: { actor: true },
          orderBy: { actor: 'asc' },
          take: 50,
        }),
        this.prisma.activityLog.findMany({
          where: { createdAt: { gte: start, lt: end } },
          distinct: ['action'],
          select: { action: true },
          orderBy: { action: 'asc' },
          take: 100,
        }),
      ],
    );

    return {
      items: rows.map((row) => this.present(row)),
      total,
      page,
      pageSize,
      range: {
        from: start.toISOString(),
        to: new Date(end.getTime() - 1).toISOString(),
      },
      stats: { current, previous },
      actors: actors.map((item) => item.actor),
      actions: actions.map((item) => item.action),
    };
  }

  private present(row: {
    id: string;
    category: string;
    action: string;
    actor: string;
    targetType: string | null;
    targetId: string | null;
    detail: string | null;
    success: boolean;
    ipAddress: string | null;
    userAgent: string | null;
    createdAt: Date;
  }) {
    const device = row.userAgent ? describeUserAgent(row.userAgent) : null;
    return {
      id: row.id,
      category: row.category,
      action: row.action,
      actor: row.actor,
      targetType: row.targetType,
      targetId: row.targetId,
      detail: row.detail,
      success: row.success,
      ipAddress: row.ipAddress,
      browser: device?.browser ?? null,
      os: device?.os ?? null,
      userAgent: row.userAgent,
      createdAt: row.createdAt.toISOString(),
    };
  }

  /** One entry, with the approximate location of its IP looked up on demand. */
  async findOne(id: string) {
    const row = await this.prisma.activityLog.findUnique({ where: { id } });
    if (!row) return null;
    const ip = normalizeIp(row.ipAddress ?? undefined);
    let location: string | null = null;
    if (ip && isPublicIp(ip)) {
      const geo = await fetchGeoLocation(ip, this.logger);
      location = [geo.city, geo.country].filter(Boolean).join(', ') || null;
    }
    return { ...this.present(row), location };
  }

  /** Everything the filters match, capped, for the CSV export. */
  async exportRows(query: ActivityQuery) {
    const { start, end } = this.range(query);
    const rows = await this.prisma.activityLog.findMany({
      where: this.where(query, start, end),
      orderBy: { createdAt: 'desc' },
      take: 5000,
    });
    return rows.map((row) => this.present(row));
  }

  @Cron(CronExpression.EVERY_DAY_AT_3AM)
  async purgeOld() {
    try {
      const result = await this.prisma.activityLog.deleteMany({
        where: { createdAt: { lt: new Date(Date.now() - RETENTION_MS) } },
      });
      if (result.count > 0) {
        this.logger.log(`Purged ${result.count} old activity log entries.`);
      }
    } catch (error) {
      this.logger.error('Failed to purge activity logs', error as Error);
    }
  }
}
