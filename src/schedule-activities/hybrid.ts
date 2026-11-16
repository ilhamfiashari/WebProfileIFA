// Pure rules for "hybrid" Bimbingan sessions: one session where each student
// picks either a Sync Luring seat or an Async seat, each with its own quota.
// No Prisma or Nest imports on purpose, so every service can share these.

export const SEAT_MODES = ['sync_luring', 'async'] as const;
export type SeatMode = (typeof SEAT_MODES)[number];

export function isHybrid(mode: string | null | undefined): boolean {
  return mode === 'hybrid';
}

// The exception overrides each quota independently; null falls through to the
// series value. `luring` is the activity's regular `quota`.
export function effectiveQuotas(
  activity: { quota: number | null; asyncQuota: number | null },
  exception?: { quota: number | null; asyncQuota: number | null },
): { luring: number | null; async: number | null } {
  return {
    luring: exception?.quota ?? activity.quota,
    async: exception?.asyncQuota ?? activity.asyncQuota,
  };
}

// A seat that counts toward the regular self-booking quota: not auto-cancelled,
// not cancelled by the dosen, and not added by hand outside the regular quota.
export function isActiveSeat(b: {
  noShowAt: Date | null;
  cancelledAt: Date | null;
  addedByDosenAt: Date | null;
}): boolean {
  return !b.noShowAt && !b.cancelledAt && !b.addedByDosenAt;
}

// A live seat added manually by the dosen (outside the regular quota, not
// cancelled or auto-cancelled). Each live extra seat expands the effective
// displayed quota of its session without freeing new regular self-booking slots.
export function isLiveExtraSeat(b: {
  noShowAt: Date | null;
  cancelledAt: Date | null;
  addedByDosenAt: Date | null;
}): boolean {
  return !b.noShowAt && !b.cancelledAt && Boolean(b.addedByDosenAt);
}

// Only a hybrid session has a per-booking mode. A missing or unrecognised
// stored value falls back to sync_luring; a stale seatMode on an activity that
// is no longer hybrid is ignored (null).
export function bookingSeatMode(
  activityMode: string | null,
  seatMode: string | null,
): SeatMode | null {
  if (!isHybrid(activityMode)) return null;
  return seatMode === 'async' ? 'async' : 'sync_luring';
}

// When a booking took its seat in its current mode: a switch re-takes the seat,
// so a hybrid booking ranks from `seatModeChangedAt` (falling back to
// `createdAt` if it never switched). Every other mode ranks by `createdAt`.
export function seatTakenAt(
  activityMode: string | null,
  b: { createdAt: Date; seatModeChangedAt: Date | null },
): Date {
  return isHybrid(activityMode)
    ? (b.seatModeChangedAt ?? b.createdAt)
    : b.createdAt;
}

// The mode a booking effectively runs in: the seat mode for hybrid, otherwise
// the activity's own mode.
export function effectiveBookingMode(
  activityMode: string | null,
  seatMode: string | null,
): string | null {
  return isHybrid(activityMode)
    ? bookingSeatMode(activityMode, seatMode)
    : activityMode;
}

// Active seats on one date (YYYY-MM-DD, UTC). With `seatMode`, only seats of
// that mode count; for a non-hybrid activity that is always 0.
export function countActiveSeats(
  bookings: {
    date: Date;
    seatMode: string | null;
    noShowAt: Date | null;
    cancelledAt: Date | null;
    addedByDosenAt: Date | null;
  }[],
  dayKey: string,
  activityMode: string | null,
  seatMode?: SeatMode,
): number {
  return bookings.filter(
    (b) =>
      b.date.toISOString().slice(0, 10) === dayKey &&
      isActiveSeat(b) &&
      (seatMode === undefined ||
        bookingSeatMode(activityMode, b.seatMode) === seatMode),
  ).length;
}

// Live extra seats on one date (YYYY-MM-DD, UTC). With `seatMode`, only seats
// of that mode count; for a non-hybrid activity that is always 0.
export function countLiveExtraSeats(
  bookings: {
    date: Date;
    seatMode: string | null;
    noShowAt: Date | null;
    cancelledAt: Date | null;
    addedByDosenAt: Date | null;
  }[],
  dayKey: string,
  activityMode: string | null,
  seatMode?: SeatMode,
): number {
  return bookings.filter(
    (b) =>
      b.date.toISOString().slice(0, 10) === dayKey &&
      isLiveExtraSeat(b) &&
      (seatMode === undefined ||
        bookingSeatMode(activityMode, b.seatMode) === seatMode),
  ).length;
}

// Effective quotas displayed for an occurrence: base quota plus live manually
// added students (unlimited/null stays unlimited).
export function effectiveQuotasWithExtra(
  base: { luring: number | null; async: number | null },
  extra: { luring: number; async: number },
  activityMode: string | null,
): { luring: number | null; async: number | null } {
  return {
    luring: base.luring !== null ? base.luring + extra.luring : null,
    async: isHybrid(activityMode)
      ? base.async !== null
        ? base.async + extra.async
        : null
      : null,
  };
}

// Open for booking: hybrid needs both quotas set, every other mode only the
// regular (luring) quota.
export function isSlotOpen(
  activityMode: string | null,
  q: { luring: number | null; async: number | null },
): boolean {
  return isHybrid(activityMode)
    ? q.luring !== null && q.async !== null
    : q.luring !== null;
}
