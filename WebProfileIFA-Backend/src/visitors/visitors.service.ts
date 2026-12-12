import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  fetchGeoLocation,
  isPublicIp,
  normalizeIp,
  type LocationData,
} from '../common/geo-lookup';

export { isPublicIp };

const DAY_MS = 24 * 60 * 60 * 1000;
const DUPLICATE_WINDOW_MS = 10_000;
const BOT_PATTERN =
  /bot|crawler|spider|slurp|bingpreview|facebookexternalhit|whatsapp|telegrambot|discordbot|headless|lighthouse|pagespeed/i;

type TrackInput = {
  ipAddress?: string;
  userAgent?: string;
  path: string;
  referrer?: string;
};

function jakartaDateKey(date: Date) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

function cleanOptional(value?: string, maxLength = 1000) {
  const cleaned = value?.trim().slice(0, maxLength);
  return cleaned || null;
}

function cleanReferrer(value?: string) {
  const cleaned = cleanOptional(value);
  if (!cleaned) return null;

  try {
    const url = new URL(cleaned);
    return `${url.origin}${url.pathname}`.slice(0, 1000);
  } catch {
    return cleaned.split('?')[0].split('#')[0].slice(0, 1000) || null;
  }
}

@Injectable()
export class VisitorsService {
  private readonly logger = new Logger(VisitorsService.name);

  constructor(private prisma: PrismaService) {}

  async track(input: TrackInput) {
    const ipAddress = normalizeIp(input.ipAddress);
    if (!ipAddress || !isPublicIp(ipAddress)) {
      return { tracked: false, reason: 'non-public-ip' };
    }

    const userAgent = cleanOptional(input.userAgent, 512);
    if (!userAgent || BOT_PATTERN.test(userAgent)) {
      return { tracked: false, reason: 'automated-client' };
    }

    const path = input.path.split('?')[0].split('#')[0].slice(0, 500);
    if (
      !path.startsWith('/') ||
      path.startsWith('/admin-ifa') ||
      path.startsWith('/api/') ||
      path.startsWith('/_next/')
    ) {
      return { tracked: false, reason: 'excluded-path' };
    }

    const duplicate = await this.prisma.visitorVisit.findFirst({
      where: {
        ipAddress,
        path,
        visitedAt: { gte: new Date(Date.now() - DUPLICATE_WINDOW_MS) },
      },
      select: { id: true },
    });
    if (duplicate) return { tracked: false, reason: 'duplicate' };

    const location = await this.locationFor(ipAddress);
    const visit = await this.prisma.visitorVisit.create({
      data: {
        ipAddress,
        ...location,
        path,
        referrer: cleanReferrer(input.referrer),
        userAgent,
      },
      select: { id: true, visitedAt: true },
    });

    return { tracked: true, id: visit.id, visitedAt: visit.visitedAt };
  }

  async analytics(days: number, limit: number) {
    const now = new Date();
    const todayKey = jakartaDateKey(now);
    const periodStart = new Date(`${todayKey}T00:00:00+07:00`);
    periodStart.setTime(periodStart.getTime() - (days - 1) * DAY_MS);

    const [totalVisits, uniqueGroups, periodVisits, recentVisits] =
      await Promise.all([
        this.prisma.visitorVisit.count(),
        this.prisma.visitorVisit.groupBy({ by: ['ipAddress'] }),
        this.prisma.visitorVisit.findMany({
          where: { visitedAt: { gte: periodStart } },
          select: { ipAddress: true, path: true, visitedAt: true },
          orderBy: { visitedAt: 'asc' },
        }),
        this.prisma.visitorVisit.findMany({
          take: limit,
          orderBy: { visitedAt: 'desc' },
          select: {
            id: true,
            ipAddress: true,
            countryCode: true,
            country: true,
            region: true,
            city: true,
            latitude: true,
            longitude: true,
            timezone: true,
            path: true,
            referrer: true,
            userAgent: true,
            visitedAt: true,
          },
        }),
      ]);

    const daily = new Map<string, { visits: number; visitors: Set<string> }>();
    for (let offset = 0; offset < days; offset += 1) {
      const date = new Date(periodStart.getTime() + offset * DAY_MS);
      daily.set(jakartaDateKey(date), { visits: 0, visitors: new Set() });
    }

    const periodVisitors = new Set<string>();
    const pageCounts = new Map<string, number>();
    for (const visit of periodVisits) {
      const key = jakartaDateKey(visit.visitedAt);
      const bucket = daily.get(key);
      if (bucket) {
        bucket.visits += 1;
        bucket.visitors.add(visit.ipAddress);
      }
      periodVisitors.add(visit.ipAddress);
      pageCounts.set(visit.path, (pageCounts.get(visit.path) ?? 0) + 1);
    }

    const today = daily.get(todayKey);
    return {
      periodDays: days,
      summary: {
        totalVisits,
        uniqueVisitors: uniqueGroups.length,
        periodVisits: periodVisits.length,
        uniquePeriodVisitors: periodVisitors.size,
        todayVisits: today?.visits ?? 0,
        uniqueTodayVisitors: today?.visitors.size ?? 0,
      },
      daily: Array.from(daily, ([date, value]) => ({
        date,
        visits: value.visits,
        uniqueVisitors: value.visitors.size,
      })),
      topPages: Array.from(pageCounts, ([path, visits]) => ({ path, visits }))
        .sort((a, b) => b.visits - a.visits || a.path.localeCompare(b.path))
        .slice(0, 20),
      recentVisits,
    };
  }

  private async locationFor(ipAddress: string): Promise<LocationData> {
    const existing = await this.prisma.visitorVisit.findFirst({
      where: { ipAddress, country: { not: null } },
      orderBy: { visitedAt: 'desc' },
      select: {
        countryCode: true,
        country: true,
        region: true,
        city: true,
        latitude: true,
        longitude: true,
        timezone: true,
      },
    });
    if (existing) return existing;

    return fetchGeoLocation(ipAddress, this.logger);
  }
}
