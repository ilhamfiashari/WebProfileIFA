import { Injectable, Logger } from '@nestjs/common';
import { ActivityLogService } from '../activity-log/activity-log.service';
import {
  MAX_ACTIVE_ADMIN_SESSIONS,
  adminSessionLifetimeMs,
} from '../admin-security/admin-security.constants';
import { PrismaService } from '../prisma/prisma.service';
import { describeUserAgent } from '../user-account/user-agent';
import { UserSessionsService } from '../user-account/user-sessions.service';
import { verifyGoogleIdToken } from '../auth/google-token-verifier';
import {
  fetchGeoLocation,
  isPublicIp,
  normalizeIp,
  type LocationData,
} from '../common/geo-lookup';

const DAY_MS = 24 * 60 * 60 * 1000;

export type SiteRole = 'admin' | 'dosen' | 'mahasiswa' | 'lainnya';

/**
 * A visitor's role follows from the account they sign in with: the site owner,
 * lecturers (@if.itera.ac.id), students (@student.itera.ac.id), or anyone else.
 * These are the same domains that gate course-material downloads.
 */
export function roleOf(email: string): SiteRole {
  const normalized = email.trim().toLowerCase();
  const owner = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (owner && normalized === owner) return 'admin';
  if (normalized.endsWith('@if.itera.ac.id')) return 'dosen';
  if (normalized.endsWith('@student.itera.ac.id')) return 'mahasiswa';
  return 'lainnya';
}

type RecordLoginInput = {
  idToken: string;
  ipAddress?: string;
  userAgent?: string;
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

  constructor(
    private prisma: PrismaService,
    private activityLog: ActivityLogService,
    private sessions: UserSessionsService,
  ) {}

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

    // So "Log Aktivitas" isn't admin-only: every dosen/mahasiswa/other Google
    // sign-in shows up there too, the same way an admin's own login does.
    void this.activityLog.record({
      category: 'auth',
      action: 'auth.login_success',
      actor: email,
      ipAddress: ipAddress ?? undefined,
      userAgent: input.userAgent,
    });

    return { recorded: true };
  }

  async recordLogout(email: string) {
    const normalized = email.trim().toLowerCase();
    await this.prisma.siteUser.updateMany({
      where: { email: normalized },
      data: { lastLogoutAt: new Date() },
    });
    void this.activityLog.record({
      category: 'auth',
      action: 'auth.logout',
      actor: normalized,
    });
    return { recorded: true };
  }

  async list() {
    const [users, activeEmails] = await Promise.all([
      this.prisma.siteUser.findMany({ orderBy: { lastLoginAt: 'desc' } }),
      this.sessions.activeEmailSet(),
    ]);
    return users.map((user) => ({
      ...user,
      role: roleOf(user.email),
      // Real-time: does this email have a session right now that's signed
      // in and hasn't logged out, expired, or idled out — not just "signed
      // in recently".
      active: activeEmails.has(user.email),
    }));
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

  /** Numbers, live sessions and recent security events for the admin's
   * Security & Access page. */
  async securityOverview() {
    const now = new Date();
    const monthAgo = new Date(now.getTime() - 30 * DAY_MS);
    const [users, sessions, recent, attempts] = await Promise.all([
      this.prisma.siteUser.findMany({
        select: { email: true, firstLoginAt: true },
      }),
      this.prisma.userSession.findMany({
        where: {
          revokedAt: null,
          expiresAt: { gt: now },
          // A login still waiting on its second factor isn't a session yet.
          OR: [{ mfaRequired: false }, { mfaVerifiedAt: { not: null } }],
        },
        orderBy: { lastSeenAt: 'desc' },
        take: 100,
      }),
      this.activityLog.recent(['auth', 'security'], 5),
      this.activityLog.recent(['auth', 'security'], 50),
    ]);

    const count = (role: SiteRole | null, since?: Date) =>
      users.filter(
        (user) =>
          (role === null || roleOf(user.email) === role) &&
          (!since || user.firstLoginAt >= since),
      ).length;

    return {
      stats: {
        total: { value: count(null), newThisMonth: count(null, monthAgo) },
        admin: {
          value: count('admin'),
          newThisMonth: count('admin', monthAgo),
        },
        dosen: {
          value: count('dosen'),
          newThisMonth: count('dosen', monthAgo),
        },
        mahasiswa: {
          value: count('mahasiswa'),
          newThisMonth: count('mahasiswa', monthAgo),
        },
      },
      sessions: sessions.map((session) => {
        const device = session.userAgent
          ? describeUserAgent(session.userAgent)
          : null;
        return {
          id: session.id,
          email: session.email,
          role: roleOf(session.email),
          ipAddress: session.ipAddress,
          browser: device?.browser ?? null,
          os: device?.os ?? null,
          createdAt: session.createdAt.toISOString(),
          lastSeenAt: session.lastSeenAt.toISOString(),
        };
      }),
      recentActivity: recent,
      loginAttempts: attempts,
      policy: {
        adminSessionMs: adminSessionLifetimeMs(),
        maxAdminSessions: MAX_ACTIVE_ADMIN_SESSIONS,
        activityRetentionDays: 180,
      },
    };
  }

  /** Ends a visitor's login from the admin side. */
  async revokeSession(id: string) {
    const result = await this.prisma.userSession.updateMany({
      where: { id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return { revoked: result.count };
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
