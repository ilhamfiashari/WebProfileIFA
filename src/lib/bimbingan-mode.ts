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
