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
  PenLine,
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
  /** A one-off session the dosen recorded by hand earlier. */
  manual?: boolean;
  note?: string | null;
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

/** The "Catat bimbingan manual" choice in the date tab's session list. */
const MANUAL = "manual";
/** Mirrors MANUAL_SESSION_MAX_STUDENTS in the backend DTO. */
const MANUAL_MAX_STUDENTS = 20;
const MANUAL_MODES: BimbinganMode[] = ["sync_luring", "sync_daring", "async", "hybrid"];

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

const INPUT_CLASS =
  "mt-1 h-11 w-full min-w-0 rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";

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
  const [tab, setTab] = useState<Tab>("date");
  const [slotKey, setSlotKey] = useState("");
  // Date tab: the visible month, the picked day, and the sessions per month.
  const [month, setMonth] = useState(todayKey.slice(0, 7));
  const [pickedDate, setPickedDate] = useState(todayKey);
  const [sessionsByMonth, setSessionsByMonth] = useState<Record<string, DaySession[]>>({});
  const [sessionsError, setSessionsError] = useState("");
  const [sessionKey, setSessionKey] = useState("");
  // "Catat bimbingan manual" form.
  const [manualStart, setManualStart] = useState("09:00");
  const [manualEnd, setManualEnd] = useState("10:00");
  const [manualMode, setManualMode] = useState<BimbinganMode>("sync_luring");
  const [manualLocation, setManualLocation] = useState("");
  const [manualNote, setManualNote] = useState("");
  const [seatMode, setSeatMode] = useState<SeatMode>("sync_luring");
  const [students, setStudents] = useState<Student[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [query, setQuery] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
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
    setTab("date");
    setSlotKey(today?.key ?? "");
    setMonth(todayKey.slice(0, 7));
    setPickedDate(todayKey);
    setSessionKey("");
    setSessionsByMonth({});
    setSessionsError("");
    setManualStart("09:00");
    setManualEnd("10:00");
    setManualMode("sync_luring");
    setManualLocation("");
    setManualNote("");
    setSeatMode("sync_luring");
    setQuery("");
    setSelectedIds([]);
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

  // What the student(s) will be added to, whichever tab picked it. On a date
  // without any session the manual option is the only choice.
  const weekSlot = slots.find((item) => item.key === slotKey);
  const choice = tab === "date" && monthSessions && daySessions.length === 0 ? MANUAL : sessionKey;
  const isManual = tab === "date" && choice === MANUAL;
  const daySession = isManual ? undefined : daySessions.find((item) => item.key === choice);
  const slot: Slot | undefined = tab === "week" ? weekSlot : daySession;
  const manualTimesValid = /^\d{2}:\d{2}$/.test(manualStart) && manualEnd > manualStart;
  const isHybridTarget = isManual ? manualMode === "hybrid" : slot?.bimbinganMode === "hybrid";
  const targetEnded = isManual
    ? manualTimesValid && sessionEnd({ date: pickedDate, endTime: manualEnd }) <= openedAt
    : tab === "date"
      ? Boolean(daySession?.ended)
      : weekSlot
        ? sessionEnd(weekSlot) <= openedAt
        : false;
  const hasTarget = isManual || Boolean(slot);

  // Students who cannot be picked: already in the chosen session, or (for a
  // manual session) already on any session that day.
  const bookedIds = useMemo(() => {
    if (tab === "date") {
      if (isManual) return new Set(daySessions.flatMap((session) => session.bookedStudentIds));
      return new Set(daySession?.bookedStudentIds ?? []);
    }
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
  }, [tab, isManual, daySessions, daySession, items, weekSlot]);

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
  // Several students only for a new manual session; an existing session
  // takes one student per add.
  const picked = activeStudents.filter(
    (student) => selectedIds.includes(student.id) && !bookedIds.has(student.id),
  );
  const chosen = isManual ? picked : picked.slice(0, 1);

  const toggleStudent = (id: string) => {
    setError("");
    if (!isManual) {
      setSelectedIds([id]);
      return;
    }
    setSelectedIds((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : current.length >= MANUAL_MAX_STUDENTS
          ? current
          : [...current, id],
    );
  };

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

  const readError = async (response: Response, fallback: string) => {
    const data = await response.json().catch(() => null);
    if (response.ok) return { data, message: "" };
    const message = Array.isArray(data?.message) ? data.message[0] : data?.message;
    return { data, message: t(message || fallback) };
  };

  const addManual = async () => {
    const response = await fetch("/api/admin/schedule/manual-sessions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        date: pickedDate,
        startTime: manualStart,
        endTime: manualEnd,
        bimbinganMode: manualMode,
        ...(manualLocation.trim() ? { location: manualLocation.trim() } : {}),
        ...(manualNote.trim() ? { note: manualNote.trim() } : {}),
        nims: chosen.map((student) => student.nim),
        ...(manualMode === "hybrid" ? { seatMode } : {}),
      }),
    });
    const { data, message } = await readError(response, "Gagal mencatat bimbingan manual.");
    if (message) throw new Error(message);
    const count = data?.students?.length ?? chosen.length;
    const noEmail: string[] = (data?.students ?? [])
      .filter((item: { emailed: boolean }) => !item.emailed)
      .map((item: { studentName: string }) => item.studentName);
    const base = data?.sessionEnded
      ? t(
          "Bimbingan manual dicatat untuk {count} mahasiswa. Sesi ini sudah berlalu: batas mengisi riwayat {until}.",
          { count, until: formatUntil(data.fillUntil) },
        )
      : t("Bimbingan manual dicatat untuk {count} mahasiswa. Batas mengisi riwayat: {until}.", {
          count,
          until: formatUntil(data.fillUntil),
        });
    return noEmail.length > 0
      ? [
          base,
          t("{names} belum punya email, jadi pemberitahuan tidak terkirim.", {
            names: noEmail.join(", "),
          }),
        ].join(" ")
      : base;
  };

  const addToSession = async (target: Slot, student: Student) => {
    const response = await fetch(
      `/api/admin/schedule/${encodeURIComponent(target.activityId)}/bookings/extra`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // seatMode is only valid on a hybrid session; the backend rejects it elsewhere.
        body: JSON.stringify({
          date: target.date,
          nim: student.nim,
          ...(isHybridTarget ? { seatMode } : {}),
        }),
      },
    );
    const { data, message } = await readError(response, "Gagal menambahkan mahasiswa.");
    if (message) throw new Error(message);
    return data?.sessionEnded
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
          );
  };

  const canSubmit = !adding && chosen.length > 0 && hasTarget && (!isManual || manualTimesValid);

  const add = async () => {
    if (!canSubmit) return;
    setAdding(true);
    setError("");
    try {
      const notice = isManual ? await addManual() : await addToSession(slot as Slot, chosen[0]);
      // The month's occupancy changed; fetch it again next time.
      setSessionsByMonth({});
      onAdded(notice);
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
    if (session.manual) {
      return t("{count} mahasiswa", { count: session.extraCount });
    }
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
    !session.manual &&
    (session.bimbinganMode === "hybrid"
      ? session.quota != null &&
        session.asyncQuota != null &&
        session.bookedCountLuring >= session.quota &&
        session.bookedCountAsync >= session.asyncQuota
      : session.quota != null && session.bookedCount >= session.quota);

  const radioDot = (checked: boolean) => (
    <span
      className={`mt-1 flex size-4 shrink-0 items-center justify-center rounded-full border ${
        checked ? "border-brand-500 bg-brand-500" : "border-gray-300 dark:border-gray-600"
      }`}
    >
      {checked && <span className="size-1.5 rounded-full bg-white" />}
    </span>
  );
  const optionClass = (checked: boolean) =>
    `flex w-full min-w-0 items-start gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors ${
      checked
        ? "border-brand-500 bg-brand-50 dark:border-brand-500 dark:bg-brand-500/10"
        : "border-gray-200 hover:bg-gray-50 dark:border-gray-800 dark:hover:bg-white/5"
    }`;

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
              "Admin bisa menambahkan mahasiswa kapan saja: hari ini, tanggal yang sudah lewat, atau yang akan datang, bahkan tanpa sesi atau kuota. Pilih sesi yang ada, atau catat bimbingan manual. Mahasiswa mendapat kursi tambahan di luar kuota.",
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
            <button
              type="button"
              role="tab"
              aria-selected={tab === "week"}
              onClick={() => {
                setTab("week");
                setSelectedIds((current) => current.slice(0, 1));
                setError("");
              }}
              className={tabClass(tab === "week")}
            >
              <Zap className="size-3.5" />
              {t("Cepat: minggu ini")}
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
                  className={INPUT_CLASS}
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
                ) : (
                  <>
                    {daySessions.length === 0 && (
                      <p className="mt-2 rounded-xl border border-dashed border-gray-200 p-3 text-sm text-gray-500 dark:border-gray-800 dark:text-gray-400">
                        {t(
                          "Tidak ada sesi pada tanggal ini. Kamu tetap bisa mencatat bimbingan manual.",
                        )}
                      </p>
                    )}
                    <ul
                      role="radiogroup"
                      aria-label={t("Pilih sesi")}
                      className="mt-2 flex flex-col gap-2"
                    >
                      {daySessions.map((session) => {
                        const isPicked = session.key === choice;
                        return (
                          <li key={session.key}>
                            <button
                              type="button"
                              role="radio"
                              aria-checked={isPicked}
                              onClick={() => {
                                setSessionKey(session.key);
                                setSelectedIds((current) => current.slice(0, 1));
                                setError("");
                              }}
                              className={optionClass(isPicked)}
                            >
                              {radioDot(isPicked)}
                              <span className="min-w-0 flex-1">
                                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                                  <span className="text-sm font-semibold text-gray-800 dark:text-white/90">
                                    {session.startTime}–{session.endTime}
                                  </span>
                                  {session.manual && (
                                    <span className="rounded-full bg-blue-light-50 px-2 py-0.5 text-[10px] font-semibold text-blue-light-600 dark:bg-blue-light-500/15 dark:text-blue-light-400">
                                      {t("Manual")}
                                    </span>
                                  )}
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
                                  {session.manual ? t("Bimbingan manual") : session.title}
                                  {session.location ? ` · ${session.location}` : ""}
                                  {session.note ? ` · ${session.note}` : ""}
                                </span>
                                <span className="mt-0.5 block text-xs text-gray-500 dark:text-gray-400">
                                  {occupancy(session)}
                                  {!session.manual && session.extraCount > 0 && (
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
                      <li>
                        <button
                          type="button"
                          role="radio"
                          aria-checked={isManual}
                          data-manual-option
                          onClick={() => {
                            setSessionKey(MANUAL);
                            setError("");
                          }}
                          className={optionClass(isManual)}
                        >
                          {radioDot(isManual)}
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center gap-1.5 text-sm font-semibold text-gray-800 dark:text-white/90">
                              <PenLine className="size-3.5 shrink-0" />
                              {t("Catat bimbingan manual")}
                            </span>
                            <span className="mt-0.5 block text-xs text-gray-500 dark:text-gray-400">
                              {t(
                                "Jam, mode, dan lokasi kamu tentukan sendiri. Tidak memakai kuota dan tidak muncul sebagai slot bagi mahasiswa lain.",
                              )}
                            </span>
                          </span>
                        </button>
                      </li>
                    </ul>
                  </>
                )}
              </div>
            </div>
          )}

          {isManual && (
            <fieldset className="mt-4 grid min-w-0 gap-3 rounded-xl border border-gray-200 p-3 sm:grid-cols-2 dark:border-gray-800">
              <legend className="px-1 text-sm font-medium text-gray-700 dark:text-gray-300">
                {t("Bimbingan manual · {date}", {
                  date: formatScheduleDate(locale, pickedDate),
                })}
              </legend>
              <label className="block min-w-0 text-xs font-medium text-gray-600 dark:text-gray-400">
                {t("Jam mulai")}
                <input
                  id="manual-start"
                  type="time"
                  step={60}
                  required
                  value={manualStart}
                  onChange={(event) => {
                    setManualStart(event.target.value);
                    setError("");
                  }}
                  className={INPUT_CLASS}
                />
              </label>
              <label className="block min-w-0 text-xs font-medium text-gray-600 dark:text-gray-400">
                {t("Jam selesai")}
                <input
                  id="manual-end"
                  type="time"
                  step={60}
                  required
                  value={manualEnd}
                  onChange={(event) => {
                    setManualEnd(event.target.value);
                    setError("");
                  }}
                  className={INPUT_CLASS}
                />
              </label>
              {!manualTimesValid && (
                <p
                  role="alert"
                  className="text-xs text-error-600 sm:col-span-2 dark:text-error-400"
                >
                  {t("Jam selesai harus setelah jam mulai.")}
                </p>
              )}
              <label className="block min-w-0 text-xs font-medium text-gray-600 dark:text-gray-400">
                {t("Mode bimbingan")}
                <select
                  id="manual-mode"
                  value={manualMode}
                  onChange={(event) => {
                    setManualMode(event.target.value as BimbinganMode);
                    setError("");
                  }}
                  className={INPUT_CLASS}
                >
                  {MANUAL_MODES.map((mode) => (
                    <option key={mode} value={mode}>
                      {t(MODE_LABELS[mode])}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block min-w-0 text-xs font-medium text-gray-600 dark:text-gray-400">
                {t("Lokasi (opsional)")}
                <input
                  id="manual-location"
                  type="text"
                  maxLength={100}
                  value={manualLocation}
                  onChange={(event) => setManualLocation(event.target.value)}
                  placeholder={t("Contoh: Ruang Dosen IF / Zoom")}
                  className={INPUT_CLASS}
                />
              </label>
              <label className="block min-w-0 text-xs font-medium text-gray-600 sm:col-span-2 dark:text-gray-400">
                {t("Catatan (opsional)")}
                <input
                  id="manual-note"
                  type="text"
                  maxLength={300}
                  value={manualNote}
                  onChange={(event) => setManualNote(event.target.value)}
                  placeholder={t("Contoh: konsultasi di luar jadwal")}
                  className={INPUT_CLASS}
                />
              </label>
            </fieldset>
          )}

          {hasTarget && targetEnded && (
            <p className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-medium text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
              <History className="mt-0.5 size-3.5 shrink-0" />
              {t(
                "Sesi ini sudah berlalu: mahasiswa diberi waktu 24 jam untuk mengisi riwayat, terhitung sejak ditambahkan.",
              )}
            </p>
          )}

          {isHybridTarget && (
            <>
              <label
                htmlFor="extra-booking-seat-mode"
                className="mt-4 block text-sm font-medium text-gray-700 dark:text-gray-300"
              >
                {isManual ? t("Mode untuk mahasiswa yang dipilih") : t("Mode bimbingan")}
              </label>
              <select
                id="extra-booking-seat-mode"
                value={seatMode}
                onChange={(event) => {
                  if (isSeatMode(event.target.value)) setSeatMode(event.target.value);
                  setError("");
                }}
                className={INPUT_CLASS}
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
              {isManual
                ? t("Pilih mahasiswa (bisa lebih dari satu)")
                : t("Pilih mahasiswa bimbingan")}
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
            aria-multiselectable={isManual}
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
                  const isSelected = chosen.some((item) => item.id === student.id);
                  return (
                    <li key={student.id}>
                      <button
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        disabled={booked}
                        onClick={() => toggleStudent(student.id)}
                        className={`flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                          isSelected
                            ? "bg-brand-50 dark:bg-brand-500/10"
                            : "hover:bg-gray-50 dark:hover:bg-white/5"
                        }`}
                      >
                        <span
                          className={`flex size-4 shrink-0 items-center justify-center border ${
                            isManual ? "rounded" : "rounded-full"
                          } ${
                            isSelected
                              ? "border-brand-500 bg-brand-500"
                              : "border-gray-300 dark:border-gray-600"
                          }`}
                        >
                          {isSelected &&
                            (isManual ? (
                              <CheckCircle2 className="size-3 text-white" />
                            ) : (
                              <span className="size-1.5 rounded-full bg-white" />
                            ))}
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
                            {isManual ? t("Sudah ada sesi hari itu") : t("Sudah terdaftar")}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {chosen.length > 0 && (
            <div className="mt-3 rounded-xl bg-gray-50 p-3 dark:bg-white/5">
              <p className="flex items-start gap-1.5 text-xs font-medium text-success-600 dark:text-success-400">
                <CheckCircle2 className="mt-0.5 size-3.5 shrink-0" />
                {chosen.length === 1
                  ? t("{name} dipilih", { name: chosen[0].name || chosen[0].nim })
                  : t("{count} mahasiswa dipilih: {names}", {
                      count: chosen.length,
                      names: chosen.map((student) => student.name || student.nim).join(", "),
                    })}
              </p>
              <p className="mt-1.5 flex items-start gap-1.5 text-xs text-gray-600 dark:text-gray-300">
                {chosen.every((student) => student.email) ? (
                  <Mail className="mt-0.5 size-3.5 shrink-0" />
                ) : (
                  <MailX className="mt-0.5 size-3.5 shrink-0" />
                )}
                {chosen.every((student) => student.email)
                  ? t("Mahasiswa akan menerima email pemberitahuan.")
                  : t(
                      "Sebagian mahasiswa belum punya email terdaftar, jadi pemberitahuan untuk mereka tidak bisa dikirim.",
                    )}
              </p>
              {/* The fill window only counts from now for a session that is already over;
                  a session still to come is filled in after it, as usual. */}
              <p
                data-fill-rule
                className="mt-1.5 flex items-start gap-1.5 text-xs text-gray-600 dark:text-gray-300"
              >
                <History className="mt-0.5 size-3.5 shrink-0" />
                {targetEnded
                  ? t(
                      "Mahasiswa punya waktu 24 jam sejak ditambahkan untuk mengisi riwayat bimbingan. Jika belum diisi, sesi ini dibatalkan dan dianggap tidak ada bimbingan.",
                    )
                  : t(
                      "Mahasiswa mengisi riwayat bimbingan setelah sesi berlangsung, paling lambat 24 jam setelah sesi selesai. Jika belum diisi, sesi ini dibatalkan dan dianggap tidak ada bimbingan.",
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
              data-submit
              onClick={add}
              disabled={!canSubmit}
              className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white hover:bg-brand-600 disabled:opacity-50"
            >
              {adding ? t("Menambahkan…") : isManual ? t("Catat bimbingan manual") : t("Tambahkan")}
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
