import {
  bookingSeatMode,
  countActiveSeats,
  countLiveExtraSeats,
  effectiveBookingMode,
  effectiveQuotas,
  effectiveQuotasWithExtra,
  isActiveSeat,
  isHybrid,
  isLiveExtraSeat,
  isSlotOpen,
  seatTakenAt,
} from './hybrid';

const day = (key: string) => new Date(`${key}T00:00:00.000Z`);

function seat(
  over: Partial<Parameters<typeof countActiveSeats>[0][number]> = {},
) {
  return {
    date: day('2026-11-10'),
    seatMode: null as string | null,
    noShowAt: null as Date | null,
    cancelledAt: null as Date | null,
    addedByDosenAt: null as Date | null,
    ...over,
  };
}

describe('hybrid rules', () => {
  describe('isHybrid', () => {
    it('is true only for "hybrid"', () => {
      expect(isHybrid('hybrid')).toBe(true);
      expect(isHybrid('async')).toBe(false);
      expect(isHybrid(null)).toBe(false);
      expect(isHybrid(undefined)).toBe(false);
    });
  });

  describe('effectiveQuotas', () => {
    it('lets the exception override each field independently', () => {
      expect(
        effectiveQuotas(
          { quota: 6, asyncQuota: 4 },
          { quota: null, asyncQuota: 2 },
        ),
      ).toEqual({ luring: 6, async: 2 });
    });

    it('falls back to the activity without an exception', () => {
      expect(effectiveQuotas({ quota: 6, asyncQuota: null })).toEqual({
        luring: 6,
        async: null,
      });
    });

    it('keeps an explicit 0 from the exception', () => {
      expect(
        effectiveQuotas(
          { quota: 6, asyncQuota: 4 },
          { quota: 0, asyncQuota: 0 },
        ),
      ).toEqual({ luring: 0, async: 0 });
    });
  });

  describe('isActiveSeat', () => {
    it('is true for a plain booking', () => {
      expect(isActiveSeat(seat())).toBe(true);
    });
    it('is false for noShowAt, cancelledAt and addedByDosenAt', () => {
      expect(isActiveSeat(seat({ noShowAt: new Date() }))).toBe(false);
      expect(isActiveSeat(seat({ cancelledAt: new Date() }))).toBe(false);
      expect(isActiveSeat(seat({ addedByDosenAt: new Date() }))).toBe(false);
    });
  });

  describe('seatTakenAt', () => {
    const createdAt = new Date('2026-08-30T00:00:00.000Z');
    const changed = new Date('2026-09-02T00:00:00.000Z');

    it('uses the switch time for a hybrid booking, else createdAt', () => {
      expect(
        seatTakenAt('hybrid', { createdAt, seatModeChangedAt: changed }),
      ).toBe(changed);
      expect(
        seatTakenAt('hybrid', { createdAt, seatModeChangedAt: null }),
      ).toBe(createdAt);
    });

    it('always uses createdAt for a non-hybrid booking', () => {
      expect(
        seatTakenAt('async', { createdAt, seatModeChangedAt: changed }),
      ).toBe(createdAt);
    });
  });

  describe('bookingSeatMode', () => {
    it('defaults a hybrid booking to sync_luring', () => {
      expect(bookingSeatMode('hybrid', null)).toBe('sync_luring');
    });
    it('returns the stored seat mode for hybrid', () => {
      expect(bookingSeatMode('hybrid', 'async')).toBe('async');
      expect(bookingSeatMode('hybrid', 'sync_luring')).toBe('sync_luring');
    });
    it('treats an unknown stored value as sync_luring', () => {
      expect(bookingSeatMode('hybrid', 'garbage')).toBe('sync_luring');
    });
    it('is null for a non-hybrid activity regardless of seatMode', () => {
      expect(bookingSeatMode('sync_luring', 'async')).toBeNull();
      expect(bookingSeatMode(null, 'async')).toBeNull();
    });
  });

  describe('effectiveBookingMode', () => {
    it('ignores seatMode for non-hybrid activities', () => {
      expect(effectiveBookingMode('async', 'sync_luring')).toBe('async');
      expect(effectiveBookingMode(null, 'async')).toBeNull();
    });
    it('uses the seat mode for hybrid', () => {
      expect(effectiveBookingMode('hybrid', 'async')).toBe('async');
      expect(effectiveBookingMode('hybrid', null)).toBe('sync_luring');
    });
  });

  describe('countActiveSeats', () => {
    const bookings = [
      seat({ seatMode: 'sync_luring' }),
      seat({ seatMode: 'sync_luring' }),
      seat({ seatMode: null }),
      seat({ seatMode: 'async' }),
      seat({ seatMode: 'async', noShowAt: new Date() }),
      seat({ seatMode: 'sync_luring', cancelledAt: new Date() }),
      seat({ seatMode: 'async', addedByDosenAt: new Date() }),
      seat({ seatMode: 'async', date: day('2026-11-17') }),
    ];

    it('filters by date key and activity, counting all modes', () => {
      expect(countActiveSeats(bookings, '2026-11-10', 'hybrid')).toBe(4);
      expect(countActiveSeats(bookings, '2026-11-17', 'hybrid')).toBe(1);
      expect(countActiveSeats(bookings, '2026-11-24', 'hybrid')).toBe(0);
    });

    it('filters by seat mode for hybrid (null counts as luring)', () => {
      expect(
        countActiveSeats(bookings, '2026-11-10', 'hybrid', 'sync_luring'),
      ).toBe(3);
      expect(countActiveSeats(bookings, '2026-11-10', 'hybrid', 'async')).toBe(
        1,
      );
    });

    it('ignores seatMode on a non-hybrid activity', () => {
      expect(countActiveSeats(bookings, '2026-11-10', 'sync_luring')).toBe(4);
      expect(
        countActiveSeats(bookings, '2026-11-10', 'sync_luring', 'async'),
      ).toBe(0);
    });
  });

  describe('isSlotOpen', () => {
    it('hybrid needs both quotas set', () => {
      expect(isSlotOpen('hybrid', { luring: 6, async: null })).toBe(false);
      expect(isSlotOpen('hybrid', { luring: null, async: 3 })).toBe(false);
      expect(isSlotOpen('hybrid', { luring: 0, async: 0 })).toBe(true);
    });
    it('non-hybrid needs only the luring quota', () => {
      expect(isSlotOpen('sync_luring', { luring: 3, async: null })).toBe(true);
      expect(isSlotOpen('sync_luring', { luring: null, async: null })).toBe(
        false,
      );
    });
  });

  describe('live extra seats & effectiveQuotasWithExtra', () => {
    const bookings = [
      seat({ seatMode: null }),
      seat({ seatMode: null, addedByDosenAt: new Date() }),
      seat({ seatMode: null, addedByDosenAt: new Date() }),
      seat({
        seatMode: null,
        addedByDosenAt: new Date(),
        cancelledAt: new Date(),
      }),
      seat({ seatMode: 'async', addedByDosenAt: new Date() }),
    ];

    it('identifies and counts only non-cancelled live extra seats', () => {
      expect(isLiveExtraSeat(seat({ addedByDosenAt: new Date() }))).toBe(true);
      expect(
        isLiveExtraSeat(
          seat({ addedByDosenAt: new Date(), noShowAt: new Date() }),
        ),
      ).toBe(false);
      expect(countLiveExtraSeats(bookings, '2026-11-10', 'sync_luring')).toBe(
        3,
      );
      expect(
        countLiveExtraSeats(bookings, '2026-11-10', 'hybrid', 'sync_luring'),
      ).toBe(2);
      expect(
        countLiveExtraSeats(bookings, '2026-11-10', 'hybrid', 'async'),
      ).toBe(1);
    });

    it('expands numeric quotas by live extra count while keeping null unlimited', () => {
      expect(
        effectiveQuotasWithExtra(
          { luring: 4, async: null },
          { luring: 2, async: 0 },
          'sync_luring',
        ),
      ).toEqual({ luring: 6, async: null });
      expect(
        effectiveQuotasWithExtra(
          { luring: null, async: null },
          { luring: 2, async: 0 },
          'sync_luring',
        ),
      ).toEqual({ luring: null, async: null });
      expect(
        effectiveQuotasWithExtra(
          { luring: 4, async: 3 },
          { luring: 2, async: 1 },
          'hybrid',
        ),
      ).toEqual({ luring: 6, async: 4 });
    });
  });
});
