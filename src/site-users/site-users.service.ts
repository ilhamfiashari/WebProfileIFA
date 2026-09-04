import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { verifyGoogleIdToken } from '../auth/google-token-verifier';
import {
  fetchGeoLocation,
  isPublicIp,
  normalizeIp,
  type LocationData,
} from '../common/geo-lookup';

const DAY_MS = 24 * 60 * 60 * 1000;

type RecordLoginInput = {
  idToken: string;
  ipAddress?: string;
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

function locationFields(location: LocationData | null) {
  if (!location) return {};
  return {
    lastCountryCode: location.countryCode,
    lastCountry: location.country,
    lastRegion: location.region,
    lastCity: location.city,
    lastLatitude: location.latitude,
    lastLongitude: location.longitude,
    lastTimezone: location.timezone,
  };
}

@Injectable()
export class SiteUsersService {
  private readonly logger = new Logger(SiteUsersService.name);

  constructor(private prisma: PrismaService) {}

  /**
   * Records a public login. Verifies the Google id_token independently
   * (never trusts claims already parsed by the frontend) — every field
   * stored here comes from the token itself, not the request body.
   */
  async recordLogin(input: RecordLoginInput) {
    let identity: Awaited<ReturnType<typeof verifyGoogleIdToken>>;
    try {
      identity = await verifyGoogleIdToken(input.idToken);
    } catch (error) {
      this.logger.warn(
        `Site user login token verification failed: ${error instanceof Error ? error.message : 'unknown error'}`,
      );
      return { recorded: false, reason: 'invalid-token' };
    }

    if (!identity.emailVerified) {
      return { recorded: false, reason: 'email-not-verified' };
    }

    const email = identity.email.trim().toLowerCase();
    const rawIp = normalizeIp(input.ipAddress);
    // Only store/geolocate a public IP — a private or loopback address (e.g.
    // from a misconfigured proxy hop) isn't the visitor's real address and
    // would just show up as noise in the admin list.
    const ipAddress = rawIp && isPublicIp(rawIp) ? rawIp : null;
    const location = ipAddress ? await this.locationFor(ipAddress) : null;

    await this.prisma.siteUser.upsert({
      where: { email },
      create: {
        email,
        name: identity.name ?? null,
        picture: identity.picture ?? null,
        lastIp: ipAddress,
        ...locationFields(location),
      },
      update: {
        name: identity.name ?? null,
        picture: identity.picture ?? null,
        loginCount: { increment: 1 },
        lastLoginAt: new Date(),
        lastIp: ipAddress ?? undefined,
        ...locationFields(location),
      },
    });

    return { recorded: true };
  }

  async recordLogout(email: string) {
    await this.prisma.siteUser.updateMany({
      where: { email: email.trim().toLowerCase() },
      data: { lastLogoutAt: new Date() },
    });
    return { recorded: true };
  }

  list() {
    return this.prisma.siteUser.findMany({ orderBy: { lastLoginAt: 'desc' } });
  }

  async summary() {
    const now = new Date();
    const todayStart = new Date(`${jakartaDateKey(now)}T00:00:00+07:00`);
    const weekStart = new Date(todayStart.getTime() - 6 * DAY_MS);

    const [totalUsers, newUsersToday, newUsersThisWeek] = await Promise.all([
      this.prisma.siteUser.count(),
      this.prisma.siteUser.count({
        where: { firstLoginAt: { gte: todayStart } },
      }),
      this.prisma.siteUser.count({
        where: { firstLoginAt: { gte: weekStart } },
      }),
    ]);

    return { totalUsers, newUsersToday, newUsersThisWeek };
  }

  private async locationFor(ipAddress: string): Promise<LocationData> {
    const existing = await this.prisma.siteUser.findFirst({
      where: { lastIp: ipAddress, lastCountry: { not: null } },
      orderBy: { lastLoginAt: 'desc' },
      select: {
        lastCountryCode: true,
        lastCountry: true,
        lastRegion: true,
        lastCity: true,
        lastLatitude: true,
        lastLongitude: true,
        lastTimezone: true,
      },
    });
    if (existing) {
      return {
        countryCode: existing.lastCountryCode,
        country: existing.lastCountry,
        region: existing.lastRegion,
        city: existing.lastCity,
        latitude: existing.lastLatitude,
        longitude: existing.lastLongitude,
        timezone: existing.lastTimezone,
      };
    }

    return fetchGeoLocation(ipAddress, this.logger);
  }
}
