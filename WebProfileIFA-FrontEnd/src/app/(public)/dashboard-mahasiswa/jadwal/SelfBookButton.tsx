"use client";

import { useLocale, useT } from "@/i18n/client";
import { type Locale, intlTag } from "@/i18n/config";
import { msg } from "@/i18n/translate";
import type { SeatMode } from "@/lib/bimbingan-mode";
import { AlertTriangle, Ban, Layers, UserPlus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useState } from "react";

type Teammate = { nim: string; name: string | null };

const MAX_INVITES = 4;

function formatDate(locale: Locale, value: string) {
  return new Intl.DateTimeFormat(intlTag(locale), {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${value}T00:00:00Z`));
}

function parseNims(input: string): string[] {
  return Array.from(
    new Set(
      input
        .split(/[,\s]+/)
        .map((value) => value.trim())
        .filter(Boolean),
    ),
  ).slice(0, MAX_INVITES);
}

const SEAT_MODE_LABELS: Record<SeatMode, string> = {
  sync_luring: msg("Sync Luring"),
  async: msg("Async"),
};

/** Which seat kinds of a hybrid session are already taken up. */
export type HybridSeats = { luringFull: boolean; asyncFull: boolean };

type InviteResult = { sent: string[]; skipped: { nim: string; reason: string }[] } | null;

function BookedNotice({
  date,
  fillDeadlineHours = 24,
  invites,
  onClose,
  onFillNow,
}: {
  date: string;
  fillDeadlineHours?: number;
  invites: InviteResult;
  onClose: () => void;
  onFillNow: () => void;
}) {
  const t = useT();
  const locale = useLocale();
  return (
    <div className="fixed inset-0 z-9999 flex items-center justify-center bg-black/40 p-4">
      <div className="relative w-full max-w-sm rounded-2xl border border-border bg-background p-5 shadow-lg">
        <button
          type="button"
          onClick={onClose}
          aria-label={t("Tutup")}
          className="absolute right-3 top-3 rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
        <div className="flex items-start gap-3 pr-6">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-600 dark:bg-amber-950 dark:text-amber-400">
            <AlertTriangle className="h-4.5 w-4.5" />
          </span>
          <div>
            <p className="font-heading text-base text-foreground">
              {t("Jadwal berhasil didaftarkan")}
            </p>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              {t("Kamu wajib mengisi Riwayat Bimbingan untuk jadwal")}{" "}
              <strong className="text-foreground">{formatDate(locale, date)}</strong>
              {t(" ini. Kalau belum diisi sampai")}{" "}
              <strong className="text-foreground">
                {t("{hours} jam sebelum jadwal dimulai", { hours: fillDeadlineHours })}
              </strong>
              {t(
                ", jadwal ini otomatis dibatalkan, pendaftaran bimbingan kamu diblokir sementara, dan dua pembatalan berturut-turut memblokir kamu sampai dosen membukanya.",
              )}
            </p>
          </div>
        </div>

        {invites && invites.sent.length > 0 && (
          <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
            {t("Undangan terkirim ke NIM: {list}", { list: invites.sent.join(", ") })}
          </div>
        )}

        {/* A skipped invite (most often "NIM tidak ditemukan") needs to read
         * as a clear notification the moment the student presses Daftar —
         * not folded quietly into a neutral gray line they might skim past. */}
        {invites && invites.skipped.length > 0 && (
          <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
            <p className="flex items-center gap-1.5 font-semibold">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              {t("{count} undangan tidak terkirim", { count: invites.skipped.length })}
            </p>
            <ul className="mt-1 list-inside list-disc">
              {invites.skipped.map((item) => (
                <li key={item.nim}>
                  {t("NIM {nim}: {reason}", { nim: item.nim, reason: t(item.reason) })}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={onFillNow}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90"
          >
            {t("Oke, isi riwayat sekarang")}
          </button>
        </div>
      </div>
    </div>
  );
}

function SeatModeDialog({
  date,
  seats,
  busy,
  error,
  confirmLabel,
  onCancel,
  onConfirm,
}: {
  date: string;
  seats: HybridSeats;
  busy: boolean;
  error: string;
  confirmLabel: string;
  onCancel: () => void;
  onConfirm: (seatMode: SeatMode) => void;
}) {
  const t = useT();
  const locale = useLocale();
  const [picked, setPicked] = useState<SeatMode | null>(null);
  const titleId = useId();
  const fullByMode: Record<SeatMode, boolean> = {
    sync_luring: seats.luringFull,
    async: seats.asyncFull,
  };
  const chosen = picked && !fullByMode[picked] ? picked : null;

  return (
    <div className="fixed inset-0 z-9999 flex items-center justify-center bg-black/40 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative w-full max-w-sm rounded-2xl border border-border bg-background p-5 shadow-lg"
      >
        <button
          type="button"
          onClick={onCancel}
          disabled={busy}
          aria-label={t("Tutup")}
          className="absolute right-3 top-3 rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
        <div className="flex items-start gap-3 pr-6">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-cyan-100 text-cyan-700 dark:bg-cyan-950 dark:text-cyan-300">
            <Layers className="h-4.5 w-4.5" />
          </span>
          <div>
            <p id={titleId} className="font-heading text-base text-foreground">
              {t("Pilih mode bimbingan")}
            </p>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              {t("Untuk jadwal")}{" "}
              <strong className="text-foreground">{formatDate(locale, date)}</strong>
              {t(
                ". Sesi ini Hybrid: ikut secara Sync Luring (tatap muka di ruangan) atau Async. Mode masih bisa diganti sampai sesi dimulai.",
              )}
            </p>
          </div>
        </div>

        <fieldset className="mt-4" disabled={busy}>
          <legend className="mb-1 text-xs text-muted-foreground">{t("Mode bimbingan")}</legend>
          <div className="flex flex-wrap gap-2">
            {(["sync_luring", "async"] as const).map((seatMode) => {
              const isChosen = chosen === seatMode;
              return (
                <button
                  key={seatMode}
                  type="button"
                  onClick={() => setPicked(seatMode)}
                  disabled={fullByMode[seatMode]}
                  aria-pressed={isChosen}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                    isChosen
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border text-foreground hover:bg-muted"
                  }`}
                >
                  {t(SEAT_MODE_LABELS[seatMode])}
                  {fullByMode[seatMode] ? ` · ${t("Penuh")}` : ""}
                </button>
              );
            })}
          </div>
        </fieldset>

        {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="rounded-lg border border-border px-3 py-2 text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-50"
          >
            {t("Batal")}
          </button>
          <button
            type="button"
            onClick={() => chosen && onConfirm(chosen)}
            disabled={!chosen || busy}
            className="rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
          >
            {busy ? t("Memproses…") : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

function InviteDialog({
  date,
  seatMode,
  busy,
  error,
  onCancel,
  onConfirm,
}: {
  date: string;
  /** The host's chosen seat on a hybrid session; teammates take the same kind. */
  seatMode?: SeatMode;
  busy: boolean;
  error: string;
  onCancel: () => void;
  onConfirm: (inviteNims: string[]) => void;
}) {
  const t = useT();
  const locale = useLocale();
  const [input, setInput] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  // null = still loading; [] is a legitimate "no other Capstone students yet".
  const [teammates, setTeammates] = useState<Teammate[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/schedule/capstone-teammates")
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (!cancelled) setTeammates(Array.isArray(data) ? data : []);
      })
      .catch(() => {
        if (!cancelled) setTeammates([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const toggle = (nim: string) => {
    setSelected((prev) => (prev.includes(nim) ? prev.filter((v) => v !== nim) : [...prev, nim]));
  };

  return (
    <div className="fixed inset-0 z-9999 flex items-center justify-center bg-black/40 p-4">
      <div className="relative w-full max-w-sm rounded-2xl border border-border bg-background p-5 shadow-lg">
        <button
          type="button"
          onClick={onCancel}
          disabled={busy}
          aria-label={t("Tutup")}
          className="absolute right-3 top-3 rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
        <div className="flex items-start gap-3 pr-6">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-100 text-blue-600 dark:bg-blue-950 dark:text-blue-400">
            <UserPlus className="h-4.5 w-4.5" />
          </span>
          <div>
            <p className="font-heading text-base text-foreground">
              {t("Undang Teman Satu Tim (opsional)")}
            </p>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              {t("Untuk jadwal")}{" "}
              <strong className="text-foreground">{formatDate(locale, date)}</strong>
              {t(
                ". Pilih rekan Capstone yang ikut bimbingan sesi ini bersamamu — mereka akan menerima email undangan untuk menyetujui. Menyetujui akan memakai kuota jadwal ini, sama seperti mendaftar langsung.",
              )}
            </p>
            {seatMode && (
              <p className="mt-1 text-xs text-muted-foreground">
                {t("Rekan yang menyetujui ikut sebagai {mode}, sama sepertimu.", {
                  mode: t(SEAT_MODE_LABELS[seatMode]),
                })}
              </p>
            )}
          </div>
        </div>

        {teammates === null ? (
          <p className="mt-3 text-xs text-muted-foreground">{t("Memuat daftar rekan Capstone…")}</p>
        ) : teammates.length > 0 ? (
          <div className="mt-3 max-h-32 overflow-y-auto rounded-lg border border-border">
            {teammates.map((mate) => (
              <label
                key={mate.nim}
                className="flex cursor-pointer items-center gap-2 border-b border-border px-3 py-2 text-sm last:border-0 hover:bg-muted/40"
              >
                <input
                  type="checkbox"
                  checked={selected.includes(mate.nim)}
                  onChange={() => toggle(mate.nim)}
                  disabled={busy}
                />
                <span className="truncate text-foreground">
                  {mate.name || mate.nim}{" "}
                  <span className="text-muted-foreground">· {mate.nim}</span>
                </span>
              </label>
            ))}
          </div>
        ) : (
          <p className="mt-3 text-xs text-muted-foreground">
            {t("Belum ada mahasiswa Capstone lain yang terdaftar.")}
          </p>
        )}

        <p className="mt-3 text-xs text-muted-foreground">
          {t("Atau ketik NIM lain yang belum ada di daftar di atas:")}
        </p>
        <textarea
          value={input}
          onChange={(event) => setInput(event.target.value)}
          disabled={busy}
          placeholder={t("Contoh: 121140001, 121140002")}
          rows={2}
          className="mt-1.5 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground"
        />
        <p className="mt-1 text-xs text-muted-foreground">
          {t("Maksimal {n} NIM (dipilih dan/atau diketik).", { n: MAX_INVITES })}
        </p>
        {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => onConfirm([])}
            disabled={busy}
            className="rounded-lg border border-border px-3 py-2 text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-50"
          >
            {t("Daftar Tanpa Undangan")}
          </button>
          <button
            type="button"
            onClick={() =>
              onConfirm(
                Array.from(new Set([...selected, ...parseNims(input)])).slice(0, MAX_INVITES),
              )
            }
            disabled={busy}
            className="rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
          >
            {busy ? t("Memproses…") : t("Daftar")}
          </button>
        </div>
      </div>
    </div>
  );
}

export function SelfBookButton({
  activityId,
  date,
  scheme,
  hybridSeats,
  blocked,
  fillDeadlineHours = 24,
}: {
  activityId: string;
  date: string;
  /** Only a Capstone student gets the teammate-invite step; anyone else
   * books directly, same as before this feature existed. */
  scheme?: string | null;
  /** Set only for a hybrid session: the student picks Sync Luring or Async
   * first, and the booking request then carries that `seatMode`. */
  hybridSeats?: HybridSeats | null;
  /** The student is blocked from booking (see the banner on the page): the button stays, but is switched off. */
  blocked?: boolean;
  /** Hours before session start by which Riwayat Bimbingan must be filled (default 24). */
  fillDeadlineHours?: number;
}) {
  const t = useT();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [booked, setBooked] = useState(false);
  const [invites, setInvites] = useState<InviteResult>(null);
  const [showInvite, setShowInvite] = useState(false);
  const [showSeatMode, setShowSeatMode] = useState(false);
  const [seatMode, setSeatMode] = useState<SeatMode | undefined>(undefined);
  const isCapstone = scheme === "Capstone";

  const submitBooking = async (inviteNims: string[], chosenSeatMode?: SeatMode) => {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/schedule/${activityId}/self-booking`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date,
          ...(inviteNims.length ? { inviteNims } : {}),
          ...(hybridSeats && chosenSeatMode ? { seatMode: chosenSeatMode } : {}),
        }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(t(data?.message || "Gagal mendaftar jadwal."));
      }
      setInvites(data?.invites ?? null);
      setShowInvite(false);
      setShowSeatMode(false);
      setBooked(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("Gagal mendaftar jadwal."));
      setBusy(false);
    }
  };

  if (blocked) {
    return (
      <button
        type="button"
        disabled
        title={t(
          "Pendaftaran jadwal bimbingan kamu sedang diblokir. Lihat keterangan di bagian atas halaman.",
        )}
        className="inline-flex cursor-not-allowed items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-600 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-400"
      >
        <Ban className="h-3.5 w-3.5" aria-hidden="true" />
        {t("Diblokir")}
      </button>
    );
  }

  return (
    <div className="flex flex-col gap-1">
      <button
        type="button"
        onClick={() =>
          hybridSeats ? setShowSeatMode(true) : isCapstone ? setShowInvite(true) : submitBooking([])
        }
        disabled={busy}
        className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
      >
        {busy ? t("Memproses…") : t("Pilih")}
      </button>
      {error && !showInvite && !showSeatMode && (
        <p className="max-w-40 text-xs text-red-600">{error}</p>
      )}
      {showSeatMode && hybridSeats && (
        <SeatModeDialog
          date={date}
          seats={hybridSeats}
          busy={busy}
          error={error}
          confirmLabel={isCapstone ? t("Lanjut") : t("Daftar")}
          onCancel={() => {
            setShowSeatMode(false);
            setError("");
          }}
          onConfirm={(picked) => {
            setSeatMode(picked);
            if (isCapstone) {
              setShowSeatMode(false);
              setShowInvite(true);
            } else {
              void submitBooking([], picked);
            }
          }}
        />
      )}
      {showInvite && (
        <InviteDialog
          date={date}
          seatMode={hybridSeats ? seatMode : undefined}
          busy={busy}
          error={error}
          onCancel={() => {
            setShowInvite(false);
            setError("");
          }}
          onConfirm={(inviteNims) => submitBooking(inviteNims, seatMode)}
        />
      )}
      {booked && (
        <BookedNotice
          date={date}
          fillDeadlineHours={fillDeadlineHours}
          invites={invites}
          onClose={() => router.refresh()}
          onFillNow={() => router.push("/dashboard-mahasiswa/riwayat")}
        />
      )}
    </div>
  );
}
