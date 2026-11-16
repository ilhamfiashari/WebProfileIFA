// Shared Bimbingan mode types. Deliberately free of `server-only` imports so
// client components, BFF routes and src/lib/adminApi.ts can all use them.

/** Mode of a Bimbingan activity (slot series). */
export type BimbinganMode = "async" | "sync_luring" | "sync_daring" | "hybrid";

/**
 * Seat mode of a single booking. Only non-null for bookings on a hybrid
 * session: Sync Luring seats count against `quota`, Async seats against
 * `asyncQuota`.
 */
export type SeatMode = "sync_luring" | "async";

export function isSeatMode(value: unknown): value is SeatMode {
  return value === "sync_luring" || value === "async";
}

/**
 * Mode filter shared by the admin Bimbingan tables. A hybrid row is matched by
 * its seat mode, any other row by its session mode, so "Sync Luring" covers
 * both a hybrid Luring seat and a plain Sync Luring session. `hybrid_async` is
 * the Async *seat* on a hybrid session and `async` is the non-hybrid
 * Asynchronous mode; the two share a raw value, hence the distinct filter key.
 */
export type ModeFilter = "all" | "sync_luring" | "hybrid_async" | "sync_daring" | "async";

export function matchesModeFilter(
  row: { bimbinganMode: BimbinganMode | null; seatMode: SeatMode | null },
  filter: ModeFilter,
): boolean {
  if (filter === "all") return true;
  if (row.bimbinganMode === "hybrid") {
    return filter === "hybrid_async"
      ? row.seatMode === "async"
      : filter === "sync_luring" && row.seatMode === "sync_luring";
  }
  return filter !== "hybrid_async" && row.bimbinganMode === filter;
}

export const DEFAULT_FILL_DEADLINE_HOURS = 24;
export const MIN_FILL_DEADLINE_HOURS = 1;
export const MAX_FILL_DEADLINE_HOURS = 168;
export const MIN_FILL_REMINDER_HOURS = 1;
export const MAX_FILL_REMINDER_HOURS = 336;

export type BimbinganTimingValidationResult =
  | {
      ok: true;
      fillDeadlineHours: number;
      fillReminderHours: number | null | undefined;
    }
  | {
      ok: false;
      errorKey: string;
    };

/**
 * Validates and normalizes Bimbingan riwayat deadline and reminder timing inputs
 * against the backend DTO constraints (deadline: 1-168h, reminder: 1-336h and > deadline).
 */
export function parseBimbinganTiming(
  rawDeadline: string,
  rawReminder: string,
  options?: { emptyReminderAsNull?: boolean },
): BimbinganTimingValidationResult {
  const deadlineTrimmed = rawDeadline.trim();
  let fillDeadlineHours = DEFAULT_FILL_DEADLINE_HOURS;
  if (deadlineTrimmed !== "") {
    if (!/^\d+$/.test(deadlineTrimmed)) {
      return {
        ok: false,
        errorKey: "Batas isi riwayat harus bilangan bulat antara 1 sampai 168 jam sebelum jadwal.",
      };
    }
    fillDeadlineHours = Number(deadlineTrimmed);
    if (
      fillDeadlineHours < MIN_FILL_DEADLINE_HOURS ||
      fillDeadlineHours > MAX_FILL_DEADLINE_HOURS
    ) {
      return {
        ok: false,
        errorKey: "Batas isi riwayat harus bilangan bulat antara 1 sampai 168 jam sebelum jadwal.",
      };
    }
  }

  const reminderTrimmed = rawReminder.trim();
  if (reminderTrimmed === "") {
    return {
      ok: true,
      fillDeadlineHours,
      fillReminderHours: options?.emptyReminderAsNull ? null : undefined,
    };
  }

  if (!/^\d+$/.test(reminderTrimmed)) {
    return {
      ok: false,
      errorKey: "Waktu email reminder harus bilangan bulat antara 1 sampai 336 jam sebelum jadwal.",
    };
  }
  const fillReminderHours = Number(reminderTrimmed);
  if (fillReminderHours < MIN_FILL_REMINDER_HOURS || fillReminderHours > MAX_FILL_REMINDER_HOURS) {
    return {
      ok: false,
      errorKey: "Waktu email reminder harus bilangan bulat antara 1 sampai 336 jam sebelum jadwal.",
    };
  }
  if (fillReminderHours <= fillDeadlineHours) {
    return {
      ok: false,
      errorKey:
        "Waktu reminder harus lebih besar dari batas pengumpulan laporan (dalam jam sebelum bimbingan).",
    };
  }

  return {
    ok: true,
    fillDeadlineHours,
    fillReminderHours,
  };
}

export function resolveFillDeadlineHours(hours?: number | null): number {
  return typeof hours === "number" &&
    Number.isInteger(hours) &&
    hours >= MIN_FILL_DEADLINE_HOURS &&
    hours <= MAX_FILL_DEADLINE_HOURS
    ? hours
    : DEFAULT_FILL_DEADLINE_HOURS;
}
