/**
 * The rules around filling the riwayat before a bimbingan session and what a
 * missed one costs the student. Pure functions and constants only, so every
 * rule can be tested without a database or a clock.
 */
export const HOUR_MS = 60 * 60 * 1000;
export const DAY_MS = 24 * HOUR_MS;

/** Riwayat must be filled this many hours before the session starts. */
export const FILL_DEADLINE_HOURS = 24;
/** Reminders for a student who has not filled it yet, in hours before the session. */
export const FILL_REMINDER_FIRST_HOURS = 48;
export const FILL_REMINDER_SECOND_HOURS = 27;
/** The "you are all set, see you soon" email still goes out this long before the session. */
export const SESSION_READY_HOURS = 1;
/**
 * A booking the dosen adds by hand inside the last 24 hours cannot meet the
 * deadline, so it gets this long from the moment it was added instead.
 */
export const LATE_ADDED_GRACE_MS = 3 * HOUR_MS;
/** A first miss blocks booking for this long. */
export const TEMPORARY_BLOCK_DAYS = 7;
/** This many misses in a row block booking until the dosen lifts it. */
export const PERMANENT_BLOCK_STREAK = 2;

/**
 * The instant by which the riwayat must exist. `hours` is the booking's own
 * `fillDeadlineHours`: 24 under the current rule, 1 for a booking that was
 * made under the old one. Only the new rule has the late-added grace.
 */
export function fillDeadline(
  booking: { fillDeadlineHours: number; createdAt: Date },
  sessionStart: Date,
): Date {
  const dueBySession =
    sessionStart.getTime() - booking.fillDeadlineHours * HOUR_MS;
  if (booking.fillDeadlineHours < FILL_DEADLINE_HOURS)
    return new Date(dueBySession);
  return new Date(
    Math.max(dueBySession, booking.createdAt.getTime() + LATE_ADDED_GRACE_MS),
  );
}

/**
 * Self-booking closes 24 hours before a session: after that, the riwayat could
 * no longer be filled in time. An async session has no meeting time to prepare
 * for, so it stays open until the session window ends (a booking made late
 * gets the usual 3 hours from the moment it was made to fill the riwayat).
 */
export function bookingClosesAt(
  sessionStart: Date,
  sessionEnd: Date,
  activityMode: string | null | undefined,
): Date {
  if (activityMode === 'async') return sessionEnd;
  return new Date(sessionStart.getTime() - FILL_DEADLINE_HOURS * HOUR_MS);
}

export type FillReminderStage = 'first' | 'second';

/**
 * Which reminder, if any, is due now for a booking whose riwayat is not filled.
 * `first` (48h) only goes to a student who already held the booking at that
 * point; `second` (27h) goes to everyone still unfilled until the deadline.
 * Neither fires once its own time has passed into the next stage, or after the
 * deadline, so a late sweep never sends a stale 48h nudge.
 */
export function dueFillReminder(
  booking: {
    createdAt: Date;
    fillDeadlineHours: number;
    fillReminder48SentAt: Date | null;
    fillReminder27SentAt: Date | null;
  },
  sessionStart: Date,
  now: Date,
): FillReminderStage | null {
  // Bookings from before the 24-hour rule keep their one old reminder.
  if (booking.fillDeadlineHours < FILL_DEADLINE_HOURS) return null;
  const at = (hours: number) => sessionStart.getTime() - hours * HOUR_MS;
  const t = now.getTime();
  const deadline = fillDeadline(booking, sessionStart).getTime();
  if (t >= deadline) return null;
  if (t >= at(FILL_REMINDER_SECOND_HOURS)) {
    return booking.fillReminder27SentAt ? null : 'second';
  }
  if (t >= at(FILL_REMINDER_FIRST_HOURS)) {
    const heldThen =
      booking.createdAt.getTime() <= at(FILL_REMINDER_FIRST_HOURS) + HOUR_MS;
    return booking.fillReminder48SentAt || !heldThen ? null : 'first';
  }
  return null;
}

// ---------------------------------------------------------------------------
// Blocking
// ---------------------------------------------------------------------------

export type BlockFields = {
  bimbinganBlockedAt: Date | null;
  bimbinganBlockedUntil: Date | null;
  bimbinganBlockPermanent: boolean;
};
export type ActiveBlock =
  | { kind: 'permanent'; since: Date; until: null }
  | { kind: 'temporary'; since: Date; until: Date };

/** The block that applies right now, or null. A temporary block lapses on its own. */
export function activeBlock(
  student: BlockFields,
  now = new Date(),
): ActiveBlock | null {
  const since = student.bimbinganBlockedAt;
  if (!since) return null;
  if (student.bimbinganBlockPermanent)
    return { kind: 'permanent', since, until: null };
  const until = student.bimbinganBlockedUntil;
  if (until && until.getTime() > now.getTime())
    return { kind: 'temporary', since, until };
  return null;
}

/** What a past booking says about the student, newest first when counting a streak. */
export type BookingOutcome = 'miss' | 'attended' | 'ignore';

export function classifyBooking(
  booking: {
    cancelledAt: Date | null;
    autoCancelledAt: Date | null;
    lateFillGrantedAt: Date | null;
    noShowAt: Date | null;
  },
  progressFilled: boolean,
  streakResetAt: Date | null,
): BookingOutcome {
  // The dosen cancelled it: neither the student's doing nor a miss.
  if (booking.cancelledAt) return 'ignore';
  if (booking.autoCancelledAt) {
    // Before a block was lifted, or forgiven with a late-fill grant: the slate is clean.
    if (streakResetAt && booking.autoCancelledAt <= streakResetAt)
      return 'attended';
    if (booking.lateFillGrantedAt) return 'attended';
    return 'miss';
  }
  // Voided by something else (older sweeps, a removal): not counted either way.
  if (booking.noShowAt) return 'ignore';
  // The riwayat was filled, so the session went ahead.
  return progressFilled ? 'attended' : 'ignore';
}

/** Misses in a row, counting from the newest outcome and stopping at the first session that went ahead. */
export function consecutiveMisses(
  outcomesNewestFirst: BookingOutcome[],
): number {
  let count = 0;
  for (const outcome of outcomesNewestFirst) {
    if (outcome === 'miss') count += 1;
    else if (outcome === 'attended') break;
  }
  return count;
}

export type BlockDecision =
  { kind: 'permanent' } | { kind: 'temporary'; until: Date };

/** What the latest miss means for the student: a few days off, or off until the dosen decides. */
export function decideBlock(streak: number, now: Date): BlockDecision | null {
  if (streak >= PERMANENT_BLOCK_STREAK) return { kind: 'permanent' };
  if (streak >= 1) {
    return {
      kind: 'temporary',
      until: new Date(now.getTime() + TEMPORARY_BLOCK_DAYS * DAY_MS),
    };
  }
  return null;
}

/** The block as the admin table and the student's own pages show it. */
export function blockPayload(student: BlockFields, now = new Date()) {
  const block = activeBlock(student, now);
  if (!block) return null;
  return {
    kind: block.kind,
    since: block.since.toISOString(),
    until: block.until ? block.until.toISOString() : null,
  };
}
