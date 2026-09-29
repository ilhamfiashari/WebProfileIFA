"use client";

import { AlertTriangle, UserPlus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { type Locale, intlTag } from "@/i18n/config";
import { useLocale, useT } from "@/i18n/client";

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

type InviteResult = { sent: string[]; skipped: { nim: string; reason: string }[] } | null;

function BookedNotice({
  date,
  invites,
  onClose,
  onFillNow,
}: {
  date: string;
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
              <strong className="text-foreground">{t("1 jam sebelum jadwal dimulai")}</strong>
              {t(
                ", jadwal ini otomatis dianggap tidak diikuti dan kamu tidak bisa mendaftar ulang untuk tanggal yang sama.",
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

function InviteDialog({
  date,
  busy,
  error,
  onCancel,
  onConfirm,
}: {
  date: string;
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
              {t("Untuk jadwal")} <strong className="text-foreground">{formatDate(locale, date)}</strong>
              {t(
                ". Pilih rekan Capstone yang ikut bimbingan sesi ini bersamamu — mereka akan menerima email undangan untuk menyetujui. Menyetujui akan memakai kuota jadwal ini, sama seperti mendaftar langsung.",
              )}
            </p>
          </div>
        </div>

        {teammates === null ? (
          <p className="mt-3 text-xs text-muted-foreground">
            {t("Memuat daftar rekan Capstone…")}
          </p>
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
}: {
  activityId: string;
  date: string;
  /** Only a Capstone student gets the teammate-invite step; anyone else
   * books directly, same as before this feature existed. */
  scheme?: string | null;
}) {
  const t = useT();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [booked, setBooked] = useState(false);
  const [invites, setInvites] = useState<InviteResult>(null);
  const [showInvite, setShowInvite] = useState(false);

  const submitBooking = async (inviteNims: string[]) => {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/schedule/${activityId}/self-booking`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date, ...(inviteNims.length ? { inviteNims } : {}) }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(t(data?.message || "Gagal mendaftar jadwal."));
      }
      setInvites(data?.invites ?? null);
      setShowInvite(false);
      setBooked(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("Gagal mendaftar jadwal."));
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-1">
      <button
        type="button"
        onClick={() => (scheme === "Capstone" ? setShowInvite(true) : submitBooking([]))}
        disabled={busy}
        className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
      >
        {busy ? t("Memproses…") : t("Pilih")}
      </button>
      {error && !showInvite && <p className="max-w-40 text-xs text-red-600">{error}</p>}
      {showInvite && (
        <InviteDialog
          date={date}
          busy={busy}
          error={error}
          onCancel={() => {
            setShowInvite(false);
            setError("");
          }}
          onConfirm={submitBooking}
        />
      )}
      {booked && (
        <BookedNotice
          date={date}
          invites={invites}
          onClose={() => router.refresh()}
          onFillNow={() => router.push("/dashboard-mahasiswa/riwayat")}
        />
      )}
    </div>
  );
}
