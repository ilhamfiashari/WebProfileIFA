import { Logger } from '@nestjs/common';
import { isIP } from 'node:net';

export type LocationData = {
  countryCode: string | null;
  country: string | null;
  region: string | null;
  city: string | null;
  latitude: number | null;
  longitude: number | null;
  timezone: string | null;
};

export const EMPTY_LOCATION: LocationData = {
  countryCode: null,
  country: null,
  region: null,
  city: null,
  latitude: null,
  longitude: null,
  timezone: null,
};

type GeoResponse = {
  success?: boolean;
  country_code?: string;
  country?: string;
  region?: string;
  city?: string;
  latitude?: number;
  longitude?: number;
  timezone?: { id?: string };
};

export function normalizeIp(value?: string): string | null {
  const candidate =
    value
      ?.trim()
      .replace(/^::ffff:/, '')
      .split('%')[0] ?? '';
  return isIP(candidate) ? candidate : null;
}

export function isPublicIp(value: string): boolean {
  const family = isIP(value);
  if (family === 4) {
    const [a, b] = value.split('.').map(Number);
    if (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 198 && (b === 18 || b === 19)) ||
      a >= 224
    ) {
      return false;
    }
    return true;
  }

  if (family === 6) {
    const normalized = value.toLowerCase();
    return !(
      normalized === '::' ||
      normalized === '::1' ||
      normalized.startsWith('fc') ||
      normalized.startsWith('fd') ||
      /^fe[89ab]/.test(normalized) ||
      normalized.startsWith('2001:db8:')
    );
  }

  return false;
}

function cleanOptional(value?: string, maxLength = 1000) {
  const cleaned = value?.trim().slice(0, maxLength);
  return cleaned || null;
}

/**
 * Resolves an IP to a rough location via a free external lookup (no API
 * key). Callers should check their own storage for a cached result on this
 * IP first — this always makes a fresh network call. Never throws: returns
 * EMPTY_LOCATION on any failure so a flaky lookup never blocks the caller.
 */
export async function fetchGeoLocation(
  ipAddress: string,
  logger?: Logger,
): Promise<LocationData> {
  if (process.env.GEOIP_LOOKUP_ENABLED === 'false') return EMPTY_LOCATION;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 2500);
  try {
    const baseUrl = (process.env.GEOIP_LOOKUP_URL || 'https://ipwho.is').replace(
      /\/$/,
      '',
    );
    const url = new URL(`${baseUrl}/${encodeURIComponent(ipAddress)}`);
    url.searchParams.set(
      'fields',
      'success,country_code,country,region,city,latitude,longitude,timezone',
    );
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) return EMPTY_LOCATION;

    const data = (await response.json()) as GeoResponse;
    if (data.success === false) return EMPTY_LOCATION;
    return {
      countryCode: cleanOptional(data.country_code, 8),
      country: cleanOptional(data.country, 120),
      region: cleanOptional(data.region, 120),
      city: cleanOptional(data.city, 120),
      latitude: typeof data.latitude === 'number' ? data.latitude : null,
      longitude: typeof data.longitude === 'number' ? data.longitude : null,
      timezone: cleanOptional(data.timezone?.id, 100),
    };
  } catch (error) {
    logger?.warn(
      `Geo-IP lookup failed for ${ipAddress}: ${error instanceof Error ? error.message : 'unknown error'}`,
    );
    return EMPTY_LOCATION;
  } finally {
    clearTimeout(timeout);
  }
}
