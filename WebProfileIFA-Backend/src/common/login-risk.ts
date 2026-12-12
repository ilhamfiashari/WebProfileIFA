export type LoginRiskLevel = 'low' | 'medium' | 'high';

/**
 * Both a new device and a new location at once is the strongest signal of a
 * stolen credential rather than the account owner on a new laptop or trip.
 */
export function computeLoginRiskLevel(flags: {
  newDevice: boolean;
  newLocation: boolean;
}): LoginRiskLevel {
  if (flags.newDevice && flags.newLocation) return 'high';
  if (flags.newDevice || flags.newLocation) return 'medium';
  return 'low';
}
