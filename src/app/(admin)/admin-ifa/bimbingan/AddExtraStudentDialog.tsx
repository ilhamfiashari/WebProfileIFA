"use client";

import { useLocale, useT } from "@/i18n/client";
import { intlTag } from "@/i18n/config";
import { type BimbinganMode, type SeatMode, isSeatMode } from "@/lib/bimbingan-mode";
import { CheckCircle2, Loader2, Mail, MailX, Search } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { type WeekScheduleItem, formatScheduleDate } from "./WeekScheduleTable";

type Slot = {
  key: string;
  activityId: string;
  date: string;
  startTime: string;
  endTime: string;
  bimbinganMode: BimbinganMode | null;
};

type Student = {
  id: string;
  nim: string;
  name: string | null;
  email: string | null;
  scheme: string | null;
  status: string;
};

/** Sessions the dosen can still add a student to — one entry per activity
 * and date, skipping rows that were cancelled or voided. */
export function bookableSlots(items: WeekScheduleItem[]): Slot[] {
  const slots: Slot[] = [];
  for (const item of items) {
    const key = `${item.activityId}|${item.date}`;
    if (item.cancelled || item.noShow || slots.some((slot) => slot.key === key)) continue;
    slots.push({
      key,
      activityId: item.activityId,
      date: item.date,
      startTime: item.startTime,
      endTime: item.endTime,
      bimbinganMode: item.bimbinganMode,
    });
  }
  return slots;
}

const FINISHED_STATUS = "Selesai";

export function AddExtraStudentDialog({
  open,
  items,
  todayKey,
  onClose,
  onAdded,
}: {
  open: boolean;
  items: WeekScheduleItem[];
  todayKey: string;
  onClose: () => void;
  onAdded: (notice: string) => void;
}) {
  const t = useT();
  const locale = useLocale();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const slots = useMemo(() => bookableSlots(items), [items]);
  const [slotKey, setSlotKey] = useState("");
  const [seatMode, setSeatMode] = useState<SeatMode>("sync_luring");
  const [students, setStudents] = useState<Student[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  // Reset the form and (re)load the student list every time the dialog opens,
  // so a student registered a minute ago shows up without a page reload.
  useEffect(() => {
    if (!open) return;
    const today = slots.find((slot) => slot.date === todayKey) ?? slots[0];
    setSlotKey(today?.key ?? "");
    setSeatMode("sync_luring");
    setQuery("");
    setSelectedId("");
    setError("");
    setLoadError("");
    setStudents(null);
    const controller = new AbortController();
    fetch("/api/admin/thesis-students", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error();
        setStudents((await response.json()) as Student[]);
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoadError(t("Daftar mahasiswa gagal dimuat."));
      });
    return () => controller.abort();
    // Only on open: the slot list and t() are stable while the dialog is up.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const slot = slots.find((item) => item.key === slotKey);
  const isHybridSlot = slot?.bimbinganMode === "hybrid";
  // Students already holding a live seat in the chosen session.
  const bookedIds = useMemo(
    () =>
      new Set(
        items
          .filter(
            (item) =>
              slot &&
              item.activityId === slot.activityId &&
              item.date === slot.date &&
              !item.cancelled &&
              !item.noShow,
          )
          .map((item) => item.studentId),
      ),
    [items, slot],
  );

  const activeStudents = useMemo(
    () =>
      (students ?? [])
        .filter((student) => student.status !== FINISHED_STATUS)
        .sort((a, b) => (a.name || a.nim).localeCompare(b.name || b.nim, "id")),
    [students],
  );
  const visible = useMemo(() => {
    const search = query.trim().toLocaleLowerCase("id");
    if (!search) return activeStudents;
    return activeStudents.filter((student) =>
      `${student.name ?? ""} ${student.nim}`.toLocaleLowerCase("id").includes(search),
    );
  }, [activeStudents, query]);
  const selected = activeStudents.find((student) => student.id === selectedId) ?? null;
  const selectedBooked = selected ? bookedIds.has(selected.id) : false;

  const close = () => {
    if (adding) return;
    onClose();
  };

  const add = async () => {
    if (!slot || !selected || selectedBooked) return;
    setAdding(true);
    setError("");
    try {
      const response = await fetch(
        `/api/admin/schedule/${encodeURIComponent(slot.activityId)}/bookings/extra`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          // seatMode is only valid on a hybrid session; the backend rejects it elsewhere.
          body: JSON.stringify({
            date: slot.date,
            nim: selected.nim,
            ...(isHybridSlot ? { seatMode } : {}),
          }),
        },
      );
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        const message = Array.isArray(data?.message) ? data.message[0] : data?.message;
        throw new Error(t(message || "Gagal menambahkan mahasiswa."));
      }
      onAdded(
        data?.emailed
          ? t(
              "Mahasiswa berhasil ditambahkan. Pemberitahuan dikirim ke email, batas pengisian: {until}.",
              {
                until: new Intl.DateTimeFormat(intlTag(locale), {
                  dateStyle: "medium",
                  timeStyle: "short",
                  timeZone: "Asia/Jakarta",
                }).format(new Date(data.fillUntil)),
              },
            )
          : t(
              "Mahasiswa berhasil ditambahkan. Tidak ada email terdaftar, jadi pemberitahuan tidak terkirim.",
            ),
      );
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("Gagal menambahkan mahasiswa."));
    } finally {
      setAdding(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="extra-booking-title"
      onClose={close}
      onCancel={(event) => {
        if (adding) event.preventDefault();
      }}
      className="m-auto w-full max-w-lg rounded-2xl border border-gray-200 bg-white p-0 text-left shadow-xl backdrop:bg-gray-900/50 backdrop:backdrop-blur-sm dark:border-gray-800 dark:bg-gray-900"
    >
      {open && (
        <div className="flex max-h-[min(44rem,90vh)] flex-col p-6">
          <h2
            id="extra-booking-title"
            className="text-base font-semibold text-gray-800 dark:text-white/90"
          >
            {t("Tambah mahasiswa ke sesi bimbingan")}
          </h2>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            {t(
              "Untuk mahasiswa yang tertinggal saat kuota penuh. Mahasiswa mendapat 1 kursi tambahan di luar kuota, tanpa mengurangi kuota mahasiswa lain.",
            )}
          </p>

          <label
            htmlFor="extra-booking-slot"
            className="mt-4 block text-sm font-medium text-gray-700 dark:text-gray-300"
          >
            {t("Pilih sesi")}
          </label>
          <select
            id="extra-booking-slot"
            value={slotKey}
            onChange={(event) => {
              setSlotKey(event.target.value);
              setError("");
            }}
            className="mt-1 h-11 w-full rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
          >
            {slots.map((item) => (
              <option key={item.key} value={item.key}>
                {formatScheduleDate(locale, item.date)} · {item.startTime} - {item.endTime}
              </option>
            ))}
          </select>

          {isHybridSlot && (
            <>
              <label
                htmlFor="extra-booking-seat-mode"
                className="mt-4 block text-sm font-medium text-gray-700 dark:text-gray-300"
              >
                {t("Mode bimbingan")}
              </label>
              <select
                id="extra-booking-seat-mode"
                value={seatMode}
                onChange={(event) => {
                  if (isSeatMode(event.target.value)) setSeatMode(event.target.value);
                  setError("");
                }}
                className="mt-1 h-11 w-full rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
              >
                <option value="sync_luring">{t("Sync Luring")}</option>
                <option value="async">{t("Async")}</option>
              </select>
            </>
          )}

          <div className="mt-4 flex items-baseline justify-between gap-2">
            <label
              htmlFor="extra-booking-search"
              className="block text-sm font-medium text-gray-700 dark:text-gray-300"
            >
              {t("Pilih mahasiswa bimbingan")}
            </label>
            {students && (
              <span className="text-xs text-gray-400">
                {t("{count} mahasiswa", { count: visible.length })}
              </span>
            )}
          </div>
          <div className="relative mt-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-500" />
            <input
              id="extra-booking-search"
              type="search"
              autoComplete="off"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("Cari nama atau NIM...")}
              className="h-11 w-full rounded-lg border border-gray-300 bg-transparent pl-9 pr-3 text-sm text-gray-800 outline-none focus:border-brand-500 dark:border-gray-700 dark:text-white/90"
            />
          </div>

          <div
            role="listbox"
            aria-label={t("Daftar mahasiswa bimbingan")}
            className="mt-2 min-h-32 flex-1 overflow-y-auto rounded-xl border border-gray-200 dark:border-gray-800"
          >
            {loadError ? (
              <p className="p-4 text-center text-sm text-error-600 dark:text-error-400">
                {loadError}
              </p>
            ) : !students ? (
              <p className="flex items-center justify-center gap-2 p-6 text-sm text-gray-400">
                <Loader2 className="size-4 animate-spin" />
                {t("Memuat daftar mahasiswa…")}
              </p>
            ) : visible.length === 0 ? (
              <p className="p-6 text-center text-sm text-gray-400">
                {t("Tidak ada mahasiswa yang cocok.")}
              </p>
            ) : (
              <ul className="divide-y divide-gray-100 dark:divide-gray-800">
                {visible.map((student) => {
                  const booked = bookedIds.has(student.id);
                  const isSelected = student.id === selectedId;
                  return (
                    <li key={student.id}>
                      <button
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        disabled={booked}
                        onClick={() => {
                          setSelectedId(student.id);
                          setError("");
                        }}
                        className={`flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                          isSelected
                            ? "bg-brand-50 dark:bg-brand-500/10"
                            : "hover:bg-gray-50 dark:hover:bg-white/5"
                        }`}
                      >
                        <span
                          className={`flex size-4 shrink-0 items-center justify-center rounded-full border ${
                            isSelected
                              ? "border-brand-500 bg-brand-500"
                              : "border-gray-300 dark:border-gray-600"
                          }`}
                        >
                          {isSelected && <span className="size-1.5 rounded-full bg-white" />}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-gray-800 dark:text-white/90">
                            {student.name || student.nim}
                          </span>
                          <span className="block truncate text-xs text-gray-500 dark:text-gray-400">
                            {student.nim}
                            {student.scheme ? ` · ${t(student.scheme)}` : ""}
                          </span>
                        </span>
                        {booked && (
                          <span className="shrink-0 rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-semibold text-gray-500 dark:bg-white/5 dark:text-gray-400">
                            {t("Sudah terdaftar")}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {selected && (
            <div className="mt-3 rounded-xl bg-gray-50 p-3 dark:bg-white/5">
              <p className="flex items-center gap-1.5 text-xs font-medium text-success-600 dark:text-success-400">
                <CheckCircle2 className="size-3.5" />
                {t("{name} dipilih", { name: selected.name || selected.nim })}
              </p>
              <p className="mt-1.5 flex items-start gap-1.5 text-xs text-gray-600 dark:text-gray-300">
                {selected.email ? (
                  <Mail className="mt-0.5 size-3.5 shrink-0" />
                ) : (
                  <MailX className="mt-0.5 size-3.5 shrink-0" />
                )}
                {selected.email
                  ? t(
                      "Mahasiswa akan menerima email dan punya waktu 24 jam untuk mengisi riwayat bimbingan. Jika belum diisi, sesi ini dibatalkan dan dianggap tidak ada bimbingan.",
                    )
                  : t(
                      "Mahasiswa ini belum punya email terdaftar, jadi pemberitahuan tidak bisa dikirim.",
                    )}
              </p>
            </div>
          )}

          {error && (
            <p className="mt-3 text-sm text-error-600 dark:text-error-400" role="alert">
              {error}
            </p>
          )}

          <div className="mt-5 flex justify-end gap-2">
            <button
              type="button"
              onClick={close}
              disabled={adding}
              className="rounded-lg px-4 py-2 text-sm font-medium text-gray-600 ring-1 ring-inset ring-gray-300 hover:bg-gray-50 disabled:opacity-50 dark:text-gray-300 dark:ring-gray-700 dark:hover:bg-white/5"
            >
              {t("Kembali")}
            </button>
            <button
              type="button"
              onClick={add}
              disabled={adding || !selected || selectedBooked || !slot}
              className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white hover:bg-brand-600 disabled:opacity-50"
            >
              {adding ? t("Menambahkan…") : t("Tambahkan")}
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
