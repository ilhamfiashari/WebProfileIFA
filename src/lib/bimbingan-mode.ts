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
export const DEFAULT_SESSION_REMINDER_HOURS = [1];
export const MAX_SESSION_REMINDERS = 10;

export function normalizeSessionReminderHours(hours: readonly number[]): number[] {
  const unique = new Set<number>();
  for (const value of hours) {
    if (Number.isInteger(value) && value >= 1) {
      unique.add(value);
    }
  }
  return [...unique].sort((a, b) => b - a);
}

export function parseSessionReminderValue(
  raw: string | readonly number[] | null | undefined,
  fallback: number[] = DEFAULT_SESSION_REMINDER_HOURS,
): number[] {
  if (raw === null || raw === undefined) return [...fallback];
  if (Array.isArray(raw)) return normalizeSessionReminderHours(raw);
  if (typeof raw !== "string") return [...fallback];
  const trimmed = raw.trim();
  if (!trimmed) return [...fallback];
  if (trimmed.startsWith("[")) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return normalizeSessionReminderHours(
          parsed.filter((item): item is number => typeof item === "number"),
        );
      }
    } catch {
      return [...fallback];
    }
  }
  const tokens = trimmed.split(/[\s,;]+/).filter(Boolean);
  const nums: number[] = [];
  for (const token of tokens) {
    if (/^\d+$/.test(token)) nums.push(Number(token));
  }
  return normalizeSessionReminderHours(nums);
}

export function formatSessionReminderInput(
  hours: readonly number[] | null | undefined,
): string {
  if (!hours || hours.length === 0) return "";
  return normalizeSessionReminderHours(hours).join(", ");
}

export function toggleSessionReminderHour(rawInput: string, hour: number): string {
  const current = parseSessionReminderValue(rawInput, []);
  const next = current.includes(hour)
    ? current.filter((item) => item !== hour)
    : [...current, hour];
  return formatSessionReminderInput(next);
}

export type BimbinganTimingValidationResult =
  | {
      ok: true;
      fillDeadlineHours: number;
      sessionReminderHours: number[];
    }
  | {
      ok: false;
      errorKey: string;
      errorParams?: Record<string, string | number>;
    };

/**
 * Validates and normalizes Bimbingan riwayat deadline and post-fill session
 * reminder timings against the backend DTO constraints:
 * - fillDeadlineHours: 1-168h before session start
 * - sessionReminderHours: 0..10 whole-hour integers, each 1 <= h < fillDeadlineHours
 */
export function parseBimbinganTiming(
  rawDeadline: string,
  rawReminder: string,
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
      sessionReminderHours: [],
    };
  }

  const tokens = reminderTrimmed.split(/[\s,;]+/).filter(Boolean);
  const parsed: number[] = [];
  for (const token of tokens) {
    if (!/^\d+$/.test(token)) {
      return {
        ok: false,
        errorKey:
          "Waktu reminder harus berupa daftar bilangan bulat (pisahkan dengan koma, contoh: 12, 3, 1).",
      };
    }
    const value = Number(token);
    if (value < 1 || value >= fillDeadlineHours) {
      return {
        ok: false,
        errorKey: "Waktu reminder harus lebih kecil dari batas isi riwayat ({hours} jam).",
        errorParams: { hours: fillDeadlineHours },
      };
    }
    parsed.push(value);
  }

  const sessionReminderHours = normalizeSessionReminderHours(parsed);
  if (sessionReminderHours.length > MAX_SESSION_REMINDERS) {
    return {
      ok: false,
      errorKey: "Maksimal 10 jadwal reminder per sesi.",
    };
  }

  return {
    ok: true,
    fillDeadlineHours,
    sessionReminderHours,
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
