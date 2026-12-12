// Shared by the material file routes (server) and the "Buka Materi" link and
// dialog (client), so both sides agree on the header, the reasons and the
// query flag. Nothing here is secret — it only names why a file won't open.

/** Sent by the link's pre-flight fetch: answer JSON, don't stream the file. */
export const MATERIAL_CHECK_HEADER = "x-material-check";

/** The query flag the routes redirect back with (same one as ?download=restricted). */
export const MATERIAL_UNAVAILABLE_PARAM = "download";

export const MATERIAL_UNAVAILABLE_REASONS = [
  "notfound",
  "unreleased",
  "needs-code",
  "unavailable",
] as const;

export type MaterialUnavailableReason = (typeof MATERIAL_UNAVAILABLE_REASONS)[number];

/** Every reason the check mode can answer with — "restricted" has its own dialog. */
export type MaterialCheckReason = MaterialUnavailableReason | "restricted";

/** `download`: the file comes back as an attachment rather than a page to show. */
export type MaterialCheckResult =
  | { ok: true; download: boolean }
  | { ok: false; reason: MaterialCheckReason; message: string };

export function isMaterialUnavailableReason(value: unknown): value is MaterialUnavailableReason {
  return (MATERIAL_UNAVAILABLE_REASONS as readonly unknown[]).includes(value);
}
