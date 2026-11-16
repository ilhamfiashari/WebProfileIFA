import {
  activeBlock,
  bookingClosesAt,
  classifyBooking,
  consecutiveMisses,
  decideBlock,
  dueFillReminder,
  dueSessionReminder,
  fillDeadline,
  HOUR_MS,
  type BookingOutcome,
} from './bimbingan-rules';

const start = new Date('2026-11-20T02:00:00.000Z'); // 09:00 WIB
const end = new Date(start.getTime() + 5 * HOUR_MS);
const at = (hoursBefore: number) =>
  new Date(start.getTime() - hoursBefore * HOUR_MS);
const booking = (
  over: Partial<Parameters<typeof dueFillReminder>[0]> = {},
) => ({
  createdAt: at(120),
  fillDeadlineHours: 24,
  fillReminder48SentAt: null,
  fillReminder27SentAt: null,
  ...over,
});

describe('fill deadline', () => {
  it('is 24 hours before the session under the current rule', () => {
    expect(fillDeadline(booking(), start)).toEqual(at(24));
  });

  it('stays 1 hour for a booking made under the old rule', () => {
    expect(fillDeadline(booking({ fillDeadlineHours: 1 }), start)).toEqual(
      at(1),
    );
  });

  it('gives a booking added inside the last 24 hours 3 hours from when it was added', () => {
    const added = at(10);
    expect(fillDeadline(booking({ createdAt: added }), start)).toEqual(
      new Date(added.getTime() + 3 * HOUR_MS),
    );
  });

  it('closes self-booking exactly 24 hours before the session', () => {
    expect(bookingClosesAt(start, end, 'sync_luring')).toEqual(at(24));
    expect(bookingClosesAt(start, end, 'hybrid')).toEqual(at(24));
    expect(bookingClosesAt(start, end, null)).toEqual(at(24));
  });

  it('keeps an async session open until it ends', () => {
    expect(bookingClosesAt(start, end, 'async')).toEqual(end);
  });

  it('supports flexible fillDeadlineHours for deadline and booking close', () => {
    expect(fillDeadline(booking({ fillDeadlineHours: 12 }), start)).toEqual(
      at(12),
    );
    expect(bookingClosesAt(start, end, 'sync_luring', 12)).toEqual(at(12));
    // Short deadline: 3h grace is capped at sessionStart so it never drifts past start.
    expect(
      fillDeadline(
        booking({ fillDeadlineHours: 2, createdAt: at(1.5) }),
        start,
      ),
    ).toEqual(start);
  });
});

describe('fill reminders', () => {
  it('sends nothing earlier than 48 hours before', () => {
    expect(dueFillReminder(booking(), start, at(49))).toBeNull();
  });

  it('sends the first reminder from 48 hours before', () => {
    expect(dueFillReminder(booking(), start, at(48))).toBe('first');
    expect(dueFillReminder(booking(), start, at(30))).toBe('first');
  });

  it('sends the second reminder from 27 hours before', () => {
    expect(dueFillReminder(booking(), start, at(27))).toBe('second');
    expect(dueFillReminder(booking(), start, at(25))).toBe('second');
  });

  it('never sends the same reminder twice', () => {
    expect(
      dueFillReminder(booking({ fillReminder48SentAt: at(47) }), start, at(40)),
    ).toBeNull();
    expect(
      dueFillReminder(booking({ fillReminder27SentAt: at(26) }), start, at(25)),
    ).toBeNull();
  });

  it('still sends the second reminder when the first one was sent', () => {
    expect(
      dueFillReminder(booking({ fillReminder48SentAt: at(47) }), start, at(27)),
    ).toBe('second');
  });

  it('sends nothing at or after the deadline', () => {
    expect(dueFillReminder(booking(), start, at(24))).toBeNull();
    expect(dueFillReminder(booking(), start, at(10))).toBeNull();
  });

  it('skips the 48-hour reminder for a booking made after that point', () => {
    expect(
      dueFillReminder(booking({ createdAt: at(40) }), start, at(39)),
    ).toBeNull();
  });

  it('still sends the 27-hour reminder to a booking made after the 48-hour point', () => {
    expect(dueFillReminder(booking({ createdAt: at(40) }), start, at(27))).toBe(
      'second',
    );
  });

  it('leaves bookings from the old rule to their own reminder', () => {
    expect(
      dueFillReminder(booking({ fillDeadlineHours: 1 }), start, at(30)),
    ).toBeNull();
  });

  it('fires once at custom fillReminderHours when configured', () => {
    const custom = (over: object = {}) =>
      booking({ fillDeadlineHours: 12, fillReminderHours: 36, ...over });
    expect(dueFillReminder(custom(), start, at(37))).toBeNull();
    expect(dueFillReminder(custom(), start, at(36))).toBe('first');
    expect(
      dueFillReminder(custom({ fillReminder48SentAt: at(35) }), start, at(20)),
    ).toBeNull();
    expect(dueFillReminder(custom(), start, at(12))).toBeNull();
    // Booked after H-36 (at H-20): doesn't fire immediately, fires once >1h passes.
    expect(
      dueFillReminder(custom({ createdAt: at(20) }), start, at(19.5)),
    ).toBeNull();
    expect(dueFillReminder(custom({ createdAt: at(20) }), start, at(18))).toBe(
      'first',
    );
  });

  it('scales automatic reminders relative to a flexible fillDeadlineHours when fillReminderHours is null', () => {
    const flex = booking({ fillDeadlineHours: 12, fillReminderHours: null });
    expect(dueFillReminder(flex, start, at(37))).toBeNull();
    expect(dueFillReminder(flex, start, at(36))).toBe('first'); // 12 + 24
    expect(dueFillReminder(flex, start, at(15))).toBe('second'); // 12 + 3
    expect(dueFillReminder(flex, start, at(12))).toBeNull();
  });
});

describe('block state', () => {
  const none = {
    bimbinganBlockedAt: null,
    bimbinganBlockedUntil: null,
    bimbinganBlockPermanent: false,
  };
  const now = new Date('2026-11-12T00:00:00.000Z');

  it('is null when nothing was ever blocked', () => {
    expect(activeBlock(none, now)).toBeNull();
  });

  it('is temporary until its end time, then lapses by itself', () => {
    const blocked = {
      ...none,
      bimbinganBlockedAt: new Date('2026-11-10'),
      bimbinganBlockedUntil: new Date('2026-11-17'),
    };
    expect(activeBlock(blocked, now)).toEqual({
      kind: 'temporary',
      since: blocked.bimbinganBlockedAt,
      until: blocked.bimbinganBlockedUntil,
    });
    expect(
      activeBlock(blocked, new Date('2026-11-17T00:00:00.000Z')),
    ).toBeNull();
  });

  it('is permanent until lifted, whatever the end time says', () => {
    const blocked = {
      ...none,
      bimbinganBlockedAt: new Date('2026-11-10'),
      bimbinganBlockedUntil: new Date('2026-11-11'),
      bimbinganBlockPermanent: true,
    };
    expect(activeBlock(blocked, now)?.kind).toBe('permanent');
  });
});

describe('streak of misses', () => {
  const plain = {
    cancelledAt: null,
    autoCancelledAt: null,
    lateFillGrantedAt: null,
    noShowAt: null,
  };

  it('counts a booking voided by the sweep as a miss', () => {
    const voided = {
      ...plain,
      autoCancelledAt: new Date(),
      noShowAt: new Date(),
    };
    expect(classifyBooking(voided, false, null)).toBe('miss');
  });

  it('does not count what the dosen cancelled', () => {
    expect(
      classifyBooking(
        { ...plain, cancelledAt: new Date(), noShowAt: new Date() },
        false,
        null,
      ),
    ).toBe('ignore');
  });

  it('does not count a miss the dosen forgave with a late-fill grant', () => {
    const forgiven = {
      ...plain,
      autoCancelledAt: new Date(),
      noShowAt: new Date(),
      lateFillGrantedAt: new Date(),
    };
    expect(classifyBooking(forgiven, true, null)).toBe('attended');
  });

  it('does not count misses from before a block was lifted', () => {
    const old = {
      ...plain,
      autoCancelledAt: new Date('2026-11-01'),
      noShowAt: new Date('2026-11-01'),
    };
    expect(classifyBooking(old, false, new Date('2026-11-05'))).toBe(
      'attended',
    );
  });

  it('leaves older voided rows without a recorded miss out of the count', () => {
    expect(
      classifyBooking(
        { ...plain, noShowAt: new Date('2026-09-01') },
        false,
        null,
      ),
    ).toBe('ignore');
  });

  it('treats a filled riwayat as a session that went ahead', () => {
    expect(classifyBooking(plain, true, null)).toBe('attended');
    expect(classifyBooking(plain, false, null)).toBe('ignore');
  });

  const count = (...outcomes: BookingOutcome[]) => consecutiveMisses(outcomes);

  it('counts misses in a row', () => {
    expect(count('miss')).toBe(1);
    expect(count('miss', 'miss')).toBe(2);
  });

  it('stops at the first session that went ahead', () => {
    expect(count('miss', 'attended', 'miss')).toBe(1);
  });

  it('looks past bookings that count either way', () => {
    expect(count('miss', 'ignore', 'miss')).toBe(2);
  });
});

describe('block decision', () => {
  const now = new Date('2026-11-12T00:00:00.000Z');

  it('makes a first miss a temporary block of 7 days', () => {
    expect(decideBlock(1, now)).toEqual({
      kind: 'temporary',
      until: new Date('2026-11-19T00:00:00.000Z'),
    });
  });

  it('makes two misses in a row permanent', () => {
    expect(decideBlock(2, now)).toEqual({ kind: 'permanent' });
    expect(decideBlock(3, now)).toEqual({ kind: 'permanent' });
  });

  it('blocks nobody without a miss', () => {
    expect(decideBlock(0, now)).toBeNull();
  });
});

describe('post-fill session reminders', () => {
  it('defaults to H-1 for legacy rows with null sessionReminderHours', () => {
    expect(dueSessionReminder({}, start, at(2))).toBeNull();
    expect(dueSessionReminder({}, start, at(1))).toEqual({
      hoursBefore: 1,
      markSent: [1],
    });
    expect(
      dueSessionReminder({ filledReminderSentAt: at(0.9) }, start, at(0.5)),
    ).toBeNull();
  });

  it('sends multiple configured reminders sequentially and avoids duplicates', () => {
    const config = { sessionReminderHours: JSON.stringify([12, 3, 1]) };
    expect(dueSessionReminder(config, start, at(13))).toBeNull();

    expect(dueSessionReminder(config, start, at(12))).toEqual({
      hoursBefore: 12,
      markSent: [12],
    });
    const after12 = {
      ...config,
      sessionRemindersSent: JSON.stringify([12]),
    };
    expect(dueSessionReminder(after12, start, at(6))).toBeNull();

    expect(dueSessionReminder(after12, start, at(3))).toEqual({
      hoursBefore: 3,
      markSent: [12, 3],
    });
    const after3 = {
      ...config,
      sessionRemindersSent: JSON.stringify([12, 3]),
    };
    expect(dueSessionReminder(after3, start, at(1))).toEqual({
      hoursBefore: 1,
      markSent: [12, 3, 1],
    });
    const afterAll = {
      ...config,
      sessionRemindersSent: JSON.stringify([12, 3, 1]),
    };
    expect(dueSessionReminder(afterAll, start, at(0.5))).toBeNull();
  });

  it('skips missed earlier stages instead of sending stale reminders', () => {
    const config = { sessionReminderHours: JSON.stringify([12, 3, 1]) };
    expect(dueSessionReminder(config, start, at(2))).toEqual({
      hoursBefore: 3,
      markSent: [12, 3],
    });
  });

  it('sends nothing when disabled ([]) or once the session has started', () => {
    expect(
      dueSessionReminder(
        { sessionReminderHours: '[]' },
        start,
        at(1),
      ),
    ).toBeNull();
    expect(
      dueSessionReminder(
        { sessionReminderHours: '[1]' },
        start,
        start,
      ),
    ).toBeNull();
  });
});
