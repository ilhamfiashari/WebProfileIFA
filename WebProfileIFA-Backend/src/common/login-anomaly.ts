import { describeUserAgent } from '../user-account/user-agent';

type AnomalyInput = {
  type: string;
  userAgent: string | null;
  city: string | null;
  countryCode: string | null;
};

type AnomalyFields = {
  newDevice: boolean;
  newLocation: boolean;
  /** The account's very first login_success ever — onboarding, not an anomaly. */
  isFirstLogin: boolean;
};

/**
 * Scans login_success events oldest-first and flags, for each one, whether
 * its device (browser+OS) or location (city+country) never appeared earlier
 * on a successful login in the account's retained history. Shared by UserActivityService and
 * AdminActivityService, which have identical event shapes.
 */
export function flagLoginAnomalies<T extends AnomalyInput>(
  eventsOldestFirst: T[],
): (T & AnomalyFields)[] {
  const seenDevices = new Set<string>();
  const seenLocations = new Set<string>();
  let sawFirstLogin = false;

  return eventsOldestFirst.map((event) => {
    const isLogin = event.type === 'login_success';
    const device = event.userAgent ? describeUserAgent(event.userAgent) : null;
    const deviceKey = device ? `${device.browser}|${device.os}` : null;
    const locationKey =
      event.city || event.countryCode
        ? `${event.city ?? ''}|${event.countryCode ?? ''}`
        : null;

    const newDevice =
      isLogin && deviceKey !== null && !seenDevices.has(deviceKey);
    const newLocation =
      isLogin && locationKey !== null && !seenLocations.has(locationKey);
    const isFirstLogin = isLogin && !sawFirstLogin;
    if (isLogin) sawFirstLogin = true;

    // Only a successful login makes a device or place "known": a failed
    // attempt (or any other event) from a new device must not let the next
    // successful login from it pass as familiar.
    if (isLogin && deviceKey) seenDevices.add(deviceKey);
    if (isLogin && locationKey) seenLocations.add(locationKey);

    return { ...event, newDevice, newLocation, isFirstLogin };
  });
}
