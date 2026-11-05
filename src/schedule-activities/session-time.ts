// Wall-clock helpers for bimbingan sessions. Pure (no Prisma or Nest imports),
// so both the schedule and the thesis-students services can share them
// without importing each other.

/** A session's real start or end instant: bookings and riwayat store the
 * calendar date at UTC midnight, while the activity's time of day is a WIB
 * (+07:00) wall-clock string such as "09:00". */
export function sessionInstant(day: Date | string, time: string): Date {
  const key = typeof day === 'string' ? day.slice(0, 10) : dayKey(day);
  return new Date(`${key}T${time}:00+07:00`);
}

/** The last instant of a calendar date in WIB, for when no session time is
 * known (e.g. a riwayat whose booking was removed). */
export function endOfWibDay(day: Date | string): Date {
  const key = typeof day === 'string' ? day.slice(0, 10) : dayKey(day);
  return new Date(`${key}T23:59:59.999+07:00`);
}

function dayKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

/** True for a real calendar date written as YYYY-MM-DD (rejects 2026-02-31,
 * 2026-13-01, ...), which a plain regex lets through. */
export function isCalendarDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}
