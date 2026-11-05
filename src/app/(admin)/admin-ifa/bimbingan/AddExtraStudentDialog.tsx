"use client";

import { useLocale, useT } from "@/i18n/client";
import { intlTag } from "@/i18n/config";
import { msg } from "@/i18n/translate";
import { type BimbinganMode, type SeatMode, isSeatMode } from "@/lib/bimbingan-mode";
import {
  CalendarDays,
  CheckCircle2,
  History,
  Loader2,
  Mail,
  MailX,
  Search,
  Zap,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { SessionDatePicker, monthGrid } from "./SessionDatePicker";
import { type WeekScheduleItem, formatScheduleDate } from "./WeekScheduleTable";

type Slot = {
  key: string;
  activityId: string;
  date: string;
  startTime: string;
  endTime: string;
  bimbinganMode: BimbinganMode | null;
};

/** One Bimbingan session as GET /api/admin/schedule/sessions returns it. */
type DaySession = Slot & {
  title: string;
  location: string | null;
  quota: number | null;
  asyncQuota: number | null;
  bookedCount: number;
  bookedCountLuring: number;
  bookedCountAsync: number;
  extraCount: number;
  started: boolean;
  ended: boolean;
  bookedStudentIds: string[];
};

type Student = {
  id: string;
  nim: string;
  name: string | null;
  email: string | null;
  scheme: string | null;
  status: string;
};

type Tab = "week" | "date";

const MODE_LABELS: Record<BimbinganMode, string> = {
  async: msg("Asynchronous"),
  sync_luring: msg("Sync Luring"),
  sync_daring: msg("Sync Daring"),
  hybrid: msg("Hybrid"),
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

/** The session's end as a real instant: dates are calendar days, times WIB. */
const sessionEnd = (slot: Pick<Slot, "date" | "endTime">) =>
  new Date(`${slot.date}T${slot.endTime}:00+07:00`).getTime();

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
  const [tab, setTab] = useState<Tab>("week");
  const [slotKey, setSlotKey] = useState("");
  // Date tab: the visible month, the picked day, and the sessions per month.
  const [month, setMonth] = useState(todayKey.slice(0, 7));
  const [pickedDate, setPickedDate] = useState(todayKey);
  const [sessionsByMonth, setSessionsByMonth] = useState<Record<string, DaySession[]>>({});
  const [sessionsError, setSessionsError] = useState("");
  const [sessionKey, setSessionKey] = useState("");
  const [seatMode, setSeatMode] = useState<SeatMode>("sync_luring");
  const [students, setStudents] = useState<Student[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState("");
  // "Now" as of opening the dialog, for the "sudah berlalu" labels.
  const [openedAt, setOpenedAt] = useState(() => Date.now());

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
    setOpenedAt(Date.now());
    setTab(slots.length > 0 ? "week" : "date");
    setSlotKey(today?.key ?? "");
    setMonth(todayKey.slice(0, 7));
    setPickedDate(todayKey);
    setSessionKey("");
    setSessionsByMonth({});
    setSessionsError("");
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

  // Sessions of the visible month (the whole 6-week grid), once per month.
  const monthSessions = sessionsByMonth[month];
  useEffect(() => {
    if (!open || tab !== "date" || monthSessions) return;
    const { from, to } = monthGrid(month);
    const controller = new AbortController();
    setSessionsError("");
    fetch(`/api/admin/schedule/sessions?from=${from}&to=${to}`, { signal: controller.signal })
      .then(async (response) => {
        const data = await response.json().catch(() => null);
        if (!response.ok) {
          const message = Array.isArray(data?.message) ? data.message[0] : data?.message;
          throw new Error(t(message || "Daftar sesi gagal dimuat."));
        }
        setSessionsByMonth((current) => ({ ...current, [month]: data as DaySession[] }));
      })
      .catch((caught) => {
        if (controller.signal.aborted) return;
        setSessionsError(caught instanceof Error ? caught.message : t("Daftar sesi gagal dimuat."));
      });
    return () => controller.abort();
    // t() is stable while the dialog is up.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, tab, month, monthSessions]);

  const sessionCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const session of monthSessions ?? [])
      counts[session.date] = (counts[session.date] ?? 0) + 1;
    return counts;
  }, [monthSessions]);
  const daySessions = useMemo(
    () =>
      (monthSessions ?? [])
        .filter((session) => session.date === pickedDate)
        .map((session) => ({ ...session, key: `${session.activityId}|${session.date}` })),
    [monthSessions, pickedDate],
  );

  // The session the student will be added to, whichever tab picked it.
  const weekSlot = slots.find((item) => item.key === slotKey);
  const daySession = daySessions.find((item) => item.key === sessionKey);
  const slot: Slot | undefined = tab === "week" ? weekSlot : daySession;
  const isHybridSlot = slot?.bimbinganMode === "hybrid";
  const slotEnded =
    tab === "date"
      ? Boolean(daySession?.ended)
      : weekSlot
        ? sessionEnd(weekSlot) <= openedAt
        : false;

  // Students already holding a live seat in the chosen session.
  const bookedIds = useMemo(() => {
    if (tab === "date") return new Set(daySession?.bookedStudentIds ?? []);
    return new Set(
      items
        .filter(
          (item) =>
            weekSlot &&
            item.activityId === weekSlot.activityId &&
            item.date === weekSlot.date &&
            !item.cancelled &&
            !item.noShow,
        )
        .map((item) => item.studentId),
    );
  }, [tab, daySession, items, weekSlot]);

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

  const formatUntil = (value: string) =>
    new Intl.DateTimeFormat(intlTag(locale), {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Asia/Jakarta",
    }).format(new Date(value));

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
      // The month's occupancy changed; fetch it again next time.
      setSessionsByMonth({});
      onAdded(
        data?.sessionEnded
          ? data?.emailed
            ? t(
                "Mahasiswa ditambahkan ke sesi yang sudah berlalu. Email terkirim; batas mengisi riwayat: {until}.",
                { until: formatUntil(data.fillUntil) },
              )
            : t(
                "Mahasiswa ditambahkan ke sesi yang sudah berlalu. Batas mengisi riwayat: {until}. Tidak ada email terdaftar, jadi pemberitahuan tidak terkirim.",
                { until: formatUntil(data.fillUntil) },
              )
          : data?.emailed
            ? t(
                "Mahasiswa berhasil ditambahkan. Pemberitahuan dikirim ke email, batas pengisian: {until}.",
                { until: formatUntil(data.fillUntil) },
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

  const tabClass = (active: boolean) =>
    `inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors sm:flex-none ${
      active
        ? "bg-white text-gray-800 shadow-theme-xs dark:bg-gray-800 dark:text-white"
        : "text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
    }`;

  const occupancy = (session: DaySession) => {
    if (session.bimbinganMode === "hybrid") {
      return t("Luring {luring}/{luringQuota} · Async {asyncCount}/{asyncQuota}", {
        luring: session.bookedCountLuring,
        luringQuota: session.quota ?? "-",
        asyncCount: session.bookedCountAsync,
        asyncQuota: session.asyncQuota ?? "-",
      });
    }
    return session.quota != null
      ? t("{booked}/{quota} kursi", { booked: session.bookedCount, quota: session.quota })
      : t("{booked} terdaftar", { booked: session.bookedCount });
  };
  const isFull = (session: DaySession) =>
    session.bimbinganMode === "hybrid"
      ? session.quota != null &&
        session.asyncQuota != null &&
        session.bookedCountLuring >= session.quota &&
        session.bookedCountAsync >= session.asyncQuota
      : session.quota != null && session.bookedCount >= session.quota;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="extra-booking-title"
      onClose={close}
      onCancel={(event) => {
        if (adding) event.preventDefault();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-3xl rounded-2xl border border-gray-200 bg-white p-0 text-left shadow-xl backdrop:bg-gray-900/50 backdrop:backdrop-blur-sm dark:border-gray-800 dark:bg-gray-900"
    >
      {open && (
        <div className="flex max-h-[min(52rem,92vh)] flex-col overflow-y-auto p-4 sm:p-6">
          <h2
            id="extra-booking-title"
            className="text-base font-semibold text-gray-800 dark:text-white/90"
          >
            {t("Tambah mahasiswa ke sesi bimbingan")}
          </h2>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            {t(
              "Pilih sesi pada tanggal mana pun: hari ini, yang sudah lewat, atau yang akan datang. Mahasiswa mendapat 1 kursi tambahan di luar kuota, tanpa mengurangi kuota mahasiswa lain.",
            )}
          </p>

          <div
            role="tablist"
            aria-label={t("Cara memilih sesi")}
            className="mt-4 flex gap-1 rounded-xl bg-gray-100 p-1 sm:w-fit dark:bg-white/5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === "week"}
              onClick={() => {
                setTab("week");
                setError("");
              }}
              className={tabClass(tab === "week")}
            >
              <Zap className="size-3.5" />
              {t("Cepat: minggu ini")}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "date"}
              onClick={() => {
                setTab("date");
                setError("");
              }}
              className={tabClass(tab === "date")}
            >
              <CalendarDays className="size-3.5" />
              {t("Pilih tanggal")}
            </button>
          </div>

          {tab === "week" ? (
            slots.length === 0 ? (
              <p className="mt-4 rounded-xl border border-dashed border-gray-200 p-4 text-center text-sm text-gray-500 dark:border-gray-800 dark:text-gray-400">
                {t("Tidak ada sesi bimbingan minggu ini. Pakai tab Pilih tanggal.")}
              </p>
            ) : (
              <>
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
                      {sessionEnd(item) <= openedAt ? ` · ${t("sudah berlalu")}` : ""}
                    </option>
                  ))}
                </select>
              </>
            )
          ) : (
            <div className="mt-4 grid min-w-0 gap-4 md:grid-cols-[17rem_minmax(0,1fr)]">
              <SessionDatePicker
                month={month}
                selected={pickedDate}
                todayKey={todayKey}
                sessionCounts={sessionCounts}
                loading={!monthSessions && !sessionsError}
                onMonthChange={setMonth}
                onSelect={(date) => {
                  setPickedDate(date);
                  setSessionKey("");
                  setError("");
                  if (!date.startsWith(month)) setMonth(date.slice(0, 7));
                }}
              />
              <div className="min-w-0">
                <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  {t("Sesi pada {date}", { date: formatScheduleDate(locale, pickedDate) })}
                </p>
                {sessionsError ? (
                  <p role="alert" className="mt-2 text-sm text-error-600 dark:text-error-400">
                    {sessionsError}
                  </p>
                ) : !monthSessions ? (
                  <p className="mt-3 flex items-center gap-2 text-sm text-gray-400">
                    <Loader2 className="size-4 animate-spin" />
                    {t("Memuat sesi…")}
                  </p>
                ) : daySessions.length === 0 ? (
                  <p className="mt-2 rounded-xl border border-dashed border-gray-200 p-4 text-center text-sm text-gray-500 dark:border-gray-800 dark:text-gray-400">
                    {t("Tidak ada sesi bimbingan pada tanggal ini.")}
                  </p>
                ) : (
                  <ul
                    role="radiogroup"
                    aria-label={t("Pilih sesi")}
                    className="mt-2 flex flex-col gap-2"
                  >
                    {daySessions.map((session) => {
                      const isPicked = session.key === sessionKey;
                      return (
                        <li key={session.key}>
                          <button
                            type="button"
                            role="radio"
                            aria-checked={isPicked}
                            onClick={() => {
                              setSessionKey(session.key);
                              setError("");
                            }}
                            className={`flex w-full min-w-0 items-start gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors ${
                              isPicked
                                ? "border-brand-500 bg-brand-50 dark:border-brand-500 dark:bg-brand-500/10"
                                : "border-gray-200 hover:bg-gray-50 dark:border-gray-800 dark:hover:bg-white/5"
                            }`}
                          >
                            <span
                              className={`mt-1 flex size-4 shrink-0 items-center justify-center rounded-full border ${
                                isPicked
                                  ? "border-brand-500 bg-brand-500"
                                  : "border-gray-300 dark:border-gray-600"
                              }`}
                            >
                              {isPicked && <span className="size-1.5 rounded-full bg-white" />}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                                <span className="text-sm font-semibold text-gray-800 dark:text-white/90">
                                  {session.startTime}–{session.endTime}
                                </span>
                                {session.bimbinganMode && (
                                  <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-semibold text-gray-600 dark:bg-white/5 dark:text-gray-300">
                                    {t(MODE_LABELS[session.bimbinganMode])}
                                  </span>
                                )}
                                {session.ended ? (
                                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
                                    {t("sudah berlalu")}
                                  </span>
                                ) : session.started ? (
                                  <span className="rounded-full bg-success-50 px-2 py-0.5 text-[10px] font-semibold text-success-700 dark:bg-success-500/15 dark:text-success-400">
                                    {t("sedang berlangsung")}
                                  </span>
                                ) : null}
                                {isFull(session) && (
                                  <span className="rounded-full bg-error-50 px-2 py-0.5 text-[10px] font-semibold text-error-600 dark:bg-error-500/15 dark:text-error-400">
                                    {t("Penuh")}
                                  </span>
                                )}
                              </span>
                              <span className="mt-0.5 block truncate text-xs text-gray-500 dark:text-gray-400">
                                {session.title}
                                {session.location ? ` · ${session.location}` : ""}
                              </span>
                              <span className="mt-0.5 block text-xs text-gray-500 dark:text-gray-400">
                                {occupancy(session)}
                                {session.extraCount > 0 && (
                                  <span className="ml-1 font-medium text-brand-600 dark:text-brand-300">
                                    {t("+{count} tambahan", { count: session.extraCount })}
                                  </span>
                                )}
                              </span>
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>
          )}

          {slot && slotEnded && (
            <p className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-medium text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
              <History className="mt-0.5 size-3.5 shrink-0" />
              {t(
                "Sesi ini sudah berlalu: mahasiswa diberi waktu 24 jam untuk mengisi riwayat, terhitung sejak ditambahkan.",
              )}
            </p>
          )}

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
            className="mt-2 max-h-64 min-h-32 overflow-y-auto rounded-xl border border-gray-200 dark:border-gray-800"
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
