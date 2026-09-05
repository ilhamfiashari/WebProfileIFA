"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import type { PublicCalendarEvent } from "@/lib/google-calendar";
import { Icons } from "../common/icons";
import { buttonVariants } from "../ui/button";

const TIME_ZONE = "Asia/Jakarta";
const WEEKDAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const AGENDA_PAGE_SIZE = 6;
const CATEGORY_LEGEND = [
  { label: "Kuliah", category: "Perkuliahan" },
  { label: "Rapat", category: "Rapat" },
  { label: "Bimbingan", category: "Bimbingan" },
  { label: "Seminar TA", category: "Seminar TA" },
];

const ACTIVITY_CATEGORIES = [
  "Perkuliahan",
  "Praktikum",
  "Rapat",
  "Bimbingan",
  "Seminar TA",
  "Lainnya",
];

type ActivityFields = {
  title: string;
  category: string;
  startTime: string;
  endTime: string;
  className: string;
  location: string;
};

const EMPTY_NEW_ACTIVITY: ActivityFields = {
  title: "",
  category: "Bimbingan",
  startTime: "09:00",
  endTime: "10:00",
  className: "",
  location: "",
};

function ActivityFieldsForm({
  values,
  onChange,
  error,
  onSubmit,
  onCancel,
  submitting,
  submitLabel,
}: {
  values: ActivityFields;
  onChange: (values: ActivityFields) => void;
  error: string;
  onSubmit: () => void;
  onCancel: () => void;
  submitting: boolean;
  submitLabel: string;
}) {
  const set = <K extends keyof ActivityFields>(key: K, value: string) =>
    onChange({ ...values, [key]: value });

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-background p-4">
      <div>
        <label className="mb-1 block text-xs font-medium text-muted-foreground">
          Judul kegiatan
        </label>
        <input
          type="text"
          value={values.title}
          onChange={(event) => set("title", event.target.value)}
          className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
          placeholder="Contoh: Bimbingan Mahasiswa"
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="mb-1 block text-xs font-medium text-muted-foreground">Kategori</label>
          <select
            value={values.category}
            onChange={(event) => set("category", event.target.value)}
            className="h-9 w-full rounded-lg border border-border bg-background px-2 text-sm text-foreground"
          >
            {ACTIVITY_CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">Mulai</label>
            <input
              type="time"
              value={values.startTime}
              onChange={(event) => set("startTime", event.target.value)}
              className="h-9 w-full rounded-lg border border-border bg-background px-2 text-sm text-foreground"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">Selesai</label>
            <input
              type="time"
              value={values.endTime}
              onChange={(event) => set("endTime", event.target.value)}
              className="h-9 w-full rounded-lg border border-border bg-background px-2 text-sm text-foreground"
            />
          </div>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="mb-1 block text-xs font-medium text-muted-foreground">
            Kelas (opsional)
          </label>
          <input
            type="text"
            value={values.className}
            onChange={(event) => set("className", event.target.value)}
            className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-muted-foreground">
            Ruangan (opsional)
          </label>
          <input
            type="text"
            value={values.location}
            onChange={(event) => set("location", event.target.value)}
            className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
          />
        </div>
      </div>

      {error && <p className="text-xs text-red-600">{error}</p>}

      <div className="flex gap-2">
        <button
          type="button"
          onClick={onSubmit}
          disabled={submitting}
          className={buttonVariants({ size: "sm" })}
        >
          {submitting ? "Menyimpan…" : submitLabel}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground hover:bg-muted"
        >
          Batal
        </button>
      </div>
    </div>
  );
}

const CATEGORY_STYLES = {
  lecture: {
    pill: "border-blue-300 bg-blue-100 text-blue-950 dark:border-blue-700 dark:bg-blue-950/70 dark:text-blue-100",
    dot: "bg-blue-600 dark:bg-blue-400",
    card: "border-blue-200 bg-blue-50/70 dark:border-blue-800 dark:bg-blue-950/30",
    badge: "bg-blue-100 text-blue-950 dark:bg-blue-900 dark:text-blue-100",
  },
  meeting: {
    pill: "border-emerald-300 bg-emerald-100 text-emerald-950 dark:border-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-100",
    dot: "bg-emerald-600 dark:bg-emerald-400",
    card: "border-emerald-200 bg-emerald-50/70 dark:border-emerald-800 dark:bg-emerald-950/30",
    badge: "bg-emerald-100 text-emerald-950 dark:bg-emerald-900 dark:text-emerald-100",
  },
  guidance: {
    pill: "border-orange-300 bg-orange-100 text-orange-950 dark:border-orange-700 dark:bg-orange-950/70 dark:text-orange-100",
    dot: "bg-orange-600 dark:bg-orange-400",
    card: "border-orange-200 bg-orange-50/70 dark:border-orange-800 dark:bg-orange-950/30",
    badge: "bg-orange-100 text-orange-950 dark:bg-orange-900 dark:text-orange-100",
  },
  seminar: {
    pill: "border-amber-300 bg-amber-100 text-amber-950 dark:border-amber-700 dark:bg-amber-950/70 dark:text-amber-100",
    dot: "bg-amber-500 dark:bg-amber-300",
    card: "border-amber-200 bg-amber-50/80 dark:border-amber-800 dark:bg-amber-950/30",
    badge: "bg-amber-100 text-amber-950 dark:bg-amber-900 dark:text-amber-100",
  },
  default: {
    pill: "border-slate-300 bg-slate-100 text-slate-950 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100",
    dot: "bg-slate-600 dark:bg-slate-300",
    card: "border-slate-200 bg-slate-50/70 dark:border-slate-700 dark:bg-slate-900/30",
    badge: "bg-slate-100 text-slate-950 dark:bg-slate-800 dark:text-slate-100",
  },
};

function categoryStyle(category?: string) {
  if (category === "Perkuliahan" || category === "Praktikum") return CATEGORY_STYLES.lecture;
  if (category === "Rapat") return CATEGORY_STYLES.meeting;
  if (category === "Bimbingan") return CATEGORY_STYLES.guidance;
  if (category === "Seminar TA") return CATEGORY_STYLES.seminar;
  return CATEGORY_STYLES.default;
}

type MonthlyCalendarProps = {
  year: number;
  month: number;
  events: PublicCalendarEvent[];
  currentMonthKey: string;
  connected?: boolean;
  isAdmin?: boolean;
};

function monthKey(year: number, month: number) {
  const value = new Date(Date.UTC(year, month - 1, 1));
  return `${value.getUTCFullYear()}-${String(value.getUTCMonth() + 1).padStart(2, "0")}`;
}

function adjacentMonth(year: number, month: number, offset: number) {
  const value = new Date(Date.UTC(year, month - 1 + offset, 1));
  return monthKey(value.getUTCFullYear(), value.getUTCMonth() + 1);
}

function jakartaDateKey(value: string, allDay: boolean) {
  if (allDay) return value.slice(0, 10);

  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(value));
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value || "";

  return `${part("year")}-${part("month")}-${part("day")}`;
}

function formatTime(event: PublicCalendarEvent) {
  if (event.allDay) return "Sepanjang hari";

  const formatter = new Intl.DateTimeFormat("id-ID", {
    timeZone: TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });

  return `${formatter.format(new Date(event.start))}–${formatter.format(new Date(event.end))} WIB`;
}

function jakartaTimeValue(value: string) {
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  return formatter.format(new Date(value));
}

function formatAgendaDate(dateKey: string) {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

function isoDayOfWeek(dateKey: string) {
  const [year, month, day] = dateKey.split("-").map(Number);
  const jsDay = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return jsDay === 0 ? 7 : jsDay;
}

function currentJakartaDateKey() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value || "";

  return `${part("year")}-${part("month")}-${part("day")}`;
}

export default function MonthlyCalendar({
  year,
  month,
  events,
  currentMonthKey,
  connected = true,
  isAdmin = false,
}: MonthlyCalendarProps) {
  const router = useRouter();
  const [agendaPage, setAgendaPage] = useState(1);
  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newActivity, setNewActivity] = useState(EMPTY_NEW_ACTIVITY);
  const [addingActivity, setAddingActivity] = useState(false);
  const [addError, setAddError] = useState("");
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [editValues, setEditValues] = useState(EMPTY_NEW_ACTIVITY);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState("");

  const handleCancelOccurrence = async (activityId: string, dateKey: string) => {
    if (!window.confirm(`Batalkan kegiatan ini pada tanggal ${dateKey}?`)) return;
    setCancellingId(activityId);
    try {
      const response = await fetch(`/api/admin/schedule/${activityId}/exceptions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date: dateKey }),
      });
      if (!response.ok) throw new Error();
      router.refresh();
    } catch {
      window.alert("Gagal membatalkan kegiatan. Coba lagi.");
    } finally {
      setCancellingId(null);
    }
  };

  const handleAddActivity = async (dateKey: string) => {
    if (!newActivity.title.trim()) {
      setAddError("Judul kegiatan wajib diisi.");
      return;
    }
    if (newActivity.startTime >= newActivity.endTime) {
      setAddError("Waktu selesai harus setelah waktu mulai.");
      return;
    }
    setAddError("");
    setAddingActivity(true);
    try {
      const response = await fetch("/api/admin/schedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newActivity.title.trim(),
          category: newActivity.category,
          dayOfWeek: isoDayOfWeek(dateKey),
          startTime: newActivity.startTime,
          endTime: newActivity.endTime,
          className: newActivity.className.trim() || undefined,
          location: newActivity.location.trim() || undefined,
          startDate: dateKey,
          recurrenceWeeks: 1,
          order: 0,
          published: true,
        }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.message || "Kegiatan gagal ditambahkan.");
      }
      setNewActivity(EMPTY_NEW_ACTIVITY);
      setShowAddForm(false);
      router.refresh();
    } catch (caught) {
      setAddError(caught instanceof Error ? caught.message : "Kegiatan gagal ditambahkan.");
    } finally {
      setAddingActivity(false);
    }
  };

  const startEditing = (event: PublicCalendarEvent) => {
    setEditingEventId(event.id);
    setEditError("");
    setEditValues({
      title: event.title,
      category: event.category || "Lainnya",
      startTime: jakartaTimeValue(event.start),
      endTime: jakartaTimeValue(event.end),
      className: event.className || "",
      location: event.location || "",
    });
  };

  const handleSaveEdit = async (activityId: string, dateKey: string) => {
    if (!editValues.title.trim()) {
      setEditError("Judul kegiatan wajib diisi.");
      return;
    }
    if (editValues.startTime >= editValues.endTime) {
      setEditError("Waktu selesai harus setelah waktu mulai.");
      return;
    }
    setEditError("");
    setSavingEdit(true);
    try {
      // POSTs to the same per-date exceptions endpoint as "Batalkan tanggal
      // ini" — sending override fields here (instead of just a date) tells
      // the backend to keep the occurrence but swap in these values, so
      // only this date changes and the rest of the recurring series is
      // untouched.
      const response = await fetch(`/api/admin/schedule/${activityId}/exceptions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: dateKey,
          title: editValues.title.trim(),
          category: editValues.category,
          startTime: editValues.startTime,
          endTime: editValues.endTime,
          className: editValues.className.trim() || undefined,
          location: editValues.location.trim() || undefined,
        }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.message || "Perubahan gagal disimpan.");
      }
      setEditingEventId(null);
      router.refresh();
    } catch (caught) {
      setEditError(caught instanceof Error ? caught.message : "Perubahan gagal disimpan.");
    } finally {
      setSavingEdit(false);
    }
  };

  const selectedMonthKey = monthKey(year, month);
  const previousMonth = adjacentMonth(year, month, -1);
  const nextMonth = adjacentMonth(year, month, 1);
  const monthLabel = new Intl.DateTimeFormat("id-ID", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, 1)));
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const leadingDays = (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7;
  const totalCells = Math.ceil((leadingDays + daysInMonth) / 7) * 7;
  const cells = Array.from({ length: totalCells }, (_, index) => index - leadingDays + 1);

  const eventsByDate = new Map<string, PublicCalendarEvent[]>();
  for (const event of events) {
    const key = jakartaDateKey(event.start, event.allDay);
    const current = eventsByDate.get(key) || [];
    current.push(event);
    eventsByDate.set(key, current);
  }

  const totalAgendaPages = Math.max(1, Math.ceil(events.length / AGENDA_PAGE_SIZE));
  const currentAgendaPage = Math.min(agendaPage, totalAgendaPages);
  const agendaStart = (currentAgendaPage - 1) * AGENDA_PAGE_SIZE;
  const agendaEvents = [...events]
    .sort((a, b) => a.start.localeCompare(b.start))
    .slice(agendaStart, agendaStart + AGENDA_PAGE_SIZE);
  const agendaEventsByDate = new Map<string, PublicCalendarEvent[]>();
  for (const event of agendaEvents) {
    const key = jakartaDateKey(event.start, event.allDay);
    const current = agendaEventsByDate.get(key) || [];
    current.push(event);
    agendaEventsByDate.set(key, current);
  }
  const groupedAgenda = Array.from(agendaEventsByDate.entries()).sort(([a], [b]) =>
    a.localeCompare(b),
  );
  const todayKey = currentJakartaDateKey();
  const selectedDateEvents = selectedDateKey ? eventsByDate.get(selectedDateKey) || [] : [];

  const selectDate = (key: string) => {
    setSelectedDateKey((current) => (current === key ? null : key));
    setShowAddForm(false);
    setNewActivity(EMPTY_NEW_ACTIVITY);
    setAddError("");
    setEditingEventId(null);
    setEditError("");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-2xl border border-border bg-background p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
            <span
              className={`h-2 w-2 rounded-full ${connected ? "bg-emerald-500" : "bg-muted-foreground"}`}
            />
            {connected ? "Terhubung ke Google Calendar" : "Jadwal kegiatan rutin"}
          </div>
          <h2 className="mt-1 font-heading text-2xl capitalize text-foreground">{monthLabel}</h2>
          <div className="mt-3 flex flex-wrap gap-2" aria-label="Legenda kategori kegiatan">
            {CATEGORY_LEGEND.map((item) => (
              <span
                key={item.category}
                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${categoryStyle(item.category).badge}`}
              >
                {item.label}
              </span>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/calendar?month=${previousMonth}`}
            className={buttonVariants({ variant: "outline", size: "icon" })}
            aria-label="Bulan sebelumnya"
          >
            <Icons.chevronLeft className="h-4 w-4" />
          </Link>
          {selectedMonthKey !== currentMonthKey && (
            <Link
              href={`/calendar?month=${currentMonthKey}`}
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Bulan ini
            </Link>
          )}
          <Link
            href={`/calendar?month=${nextMonth}`}
            className={buttonVariants({ variant: "outline", size: "icon" })}
            aria-label="Bulan berikutnya"
          >
            <Icons.chevronRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.55fr)_minmax(320px,0.75fr)]">
        <section className="overflow-hidden rounded-2xl border border-border bg-background">
          <div className="grid grid-cols-7 border-b border-border bg-muted/50">
            {WEEKDAYS.map((weekday) => (
              <div
                key={weekday}
                className="px-1 py-3 text-center text-[11px] font-semibold uppercase tracking-wide text-muted-foreground sm:text-xs"
              >
                {weekday}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7">
            {cells.map((day) => {
              if (day < 1 || day > daysInMonth) {
                return (
                  <div
                    key={`outside-${selectedMonthKey}-${day}`}
                    className="min-h-20 border-b border-r border-border bg-muted/20 sm:min-h-29"
                  />
                );
              }

              const key = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
              const dayEvents = eventsByDate.get(key) || [];
              const isToday = key === todayKey;
              const isClickable = dayEvents.length > 0 || isAdmin;

              const isSelected = key === selectedDateKey;

              return (
                <button
                  type="button"
                  key={key}
                  onClick={() => selectDate(key)}
                  disabled={!isClickable}
                  aria-label={
                    dayEvents.length > 0
                      ? `Lihat ${dayEvents.length} kegiatan pada ${formatAgendaDate(key)}`
                      : isAdmin
                        ? `Tambah kegiatan pada ${formatAgendaDate(key)}`
                        : undefined
                  }
                  className={`min-h-20 border-b border-r border-border p-1.5 text-left transition-colors sm:min-h-29 sm:p-2 ${
                    isClickable
                      ? "cursor-pointer hover:bg-muted/50 focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-primary"
                      : "cursor-default"
                  } ${isSelected ? "bg-primary/5 outline-2 outline-primary outline-inset" : ""}`}
                >
                  <span
                    className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold sm:text-sm ${
                      isToday ? "bg-primary text-primary-foreground" : "text-foreground"
                    }`}
                  >
                    {day}
                  </span>

                  <div className="mt-1 flex flex-wrap gap-1 sm:hidden">
                    {dayEvents.slice(0, 3).map((event) => {
                      const styles = categoryStyle(event.category);
                      return (
                        <span key={event.id} className={`h-1.5 w-1.5 rounded-full ${styles.dot}`} />
                      );
                    })}
                  </div>

                  <div className="mt-1 hidden space-y-1 sm:block">
                    {dayEvents.slice(0, 2).map((event) => {
                      const styles = categoryStyle(event.category);
                      return (
                        <div
                          key={event.id}
                          className={`wrap-break-word rounded-md border px-1.5 py-1 text-[11px] font-semibold leading-snug ${styles.pill}`}
                        >
                          {event.title}
                        </div>
                      );
                    })}
                    {dayEvents.length > 2 && (
                      <p className="px-1 text-[10px] font-medium text-muted-foreground">
                        +{dayEvents.length - 2} aktivitas
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {selectedDateKey && (selectedDateEvents.length > 0 || isAdmin) && (
            <section className="border-t border-border bg-muted/15 p-4 sm:p-5" aria-live="polite">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                    Detail tanggal
                  </p>
                  <h3 className="mt-1 font-heading text-lg capitalize text-foreground">
                    {formatAgendaDate(selectedDateKey)}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => selectDate(selectedDateKey)}
                  className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  Tutup
                </button>
              </div>

              {selectedDateEvents.length === 0 && (
                <p className="mt-4 text-sm text-muted-foreground">
                  Belum ada kegiatan pada tanggal ini.
                </p>
              )}

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {selectedDateEvents.map((event) => {
                  const styles = categoryStyle(event.category);

                  if (editingEventId === event.id) {
                    return (
                      <div key={event.id} className="sm:col-span-2">
                        <p className="mb-2 text-xs text-muted-foreground">
                          Perubahan ini hanya berlaku untuk tanggal {selectedDateKey} — tanggal lain
                          pada jadwal berulang ini tidak ikut berubah.
                        </p>
                        <ActivityFieldsForm
                          values={editValues}
                          onChange={setEditValues}
                          error={editError}
                          submitting={savingEdit}
                          submitLabel="Simpan perubahan"
                          onSubmit={() => handleSaveEdit(event.activityId!, selectedDateKey)}
                          onCancel={() => setEditingEventId(null)}
                        />
                      </div>
                    );
                  }

                  return (
                    <article key={event.id} className={`rounded-xl border p-4 ${styles.card}`}>
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <h4 className="font-semibold leading-snug text-foreground">
                          {event.title}
                        </h4>
                        {event.category && (
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${styles.badge}`}
                          >
                            {event.category}
                          </span>
                        )}
                      </div>
                      <p className="mt-2 flex items-center gap-1.5 text-sm font-medium text-foreground/80">
                        <Icons.clock className="h-4 w-4 shrink-0" />
                        {formatTime(event)}
                      </p>
                      {event.className && (
                        <p className="mt-1 text-xs text-muted-foreground">
                          Kelas {event.className}
                        </p>
                      )}
                      {event.location && (
                        <p className="mt-1 flex items-start gap-1.5 text-xs text-muted-foreground">
                          <Icons.location className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                          <span>{event.location}</span>
                        </p>
                      )}
                      {isAdmin && event.activityId && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => startEditing(event)}
                            className="rounded-lg border border-border px-2.5 py-1 text-[11px] font-semibold text-foreground hover:bg-muted"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCancelOccurrence(event.activityId!, selectedDateKey)}
                            disabled={cancellingId === event.activityId}
                            className="rounded-lg border border-red-300 px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50 dark:border-red-800 dark:text-red-300 dark:hover:bg-red-950/30"
                          >
                            {cancellingId === event.activityId
                              ? "Membatalkan…"
                              : "Batalkan tanggal ini"}
                          </button>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>

              {isAdmin && (
                <div className="mt-4 border-t border-border pt-4">
                  {!showAddForm ? (
                    <button
                      type="button"
                      onClick={() => setShowAddForm(true)}
                      className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted"
                    >
                      + Tambah aktivitas
                    </button>
                  ) : (
                    <ActivityFieldsForm
                      values={newActivity}
                      onChange={setNewActivity}
                      error={addError}
                      submitting={addingActivity}
                      submitLabel="Simpan kegiatan"
                      onSubmit={() => handleAddActivity(selectedDateKey)}
                      onCancel={() => {
                        setShowAddForm(false);
                        setAddError("");
                      }}
                    />
                  )}
                </div>
              )}
            </section>
          )}
        </section>

        <aside className="rounded-2xl border border-border bg-background p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                Agenda Bulanan
              </p>
              <h2 className="mt-1 font-heading text-xl text-foreground">
                {events.length} Aktivitas
              </h2>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Icons.calendar className="h-5 w-5" />
            </div>
          </div>

          {events.length === 0 ? (
            <div className="mt-8 rounded-xl border border-dashed border-border p-6 text-center">
              <p className="text-sm font-medium text-foreground">Belum ada aktivitas bulan ini</p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                Tambahkan kegiatan melalui dashboard admin atau Google Calendar.
              </p>
            </div>
          ) : (
            <div className="mt-6">
              <div className="space-y-6">
                {groupedAgenda.map(([dateKey, dateEvents]) => (
                  <section key={dateKey}>
                    <h3 className="mb-2 text-xs font-semibold capitalize text-muted-foreground">
                      {formatAgendaDate(dateKey)}
                    </h3>
                    <div className="space-y-2">
                      {dateEvents.map((event) => {
                        const styles = categoryStyle(event.category);
                        const content = (
                          <div key={event.id}>
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <p className="font-semibold leading-snug text-foreground">
                                {event.title}
                              </p>
                              {event.category && (
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${styles.badge}`}
                                >
                                  {event.category}
                                </span>
                              )}
                            </div>
                            <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                              <Icons.clock className="h-3.5 w-3.5 shrink-0" />
                              {formatTime(event)}
                            </p>
                            {event.className && (
                              <p className="mt-1 text-xs text-muted-foreground">
                                Kelas {event.className}
                              </p>
                            )}
                            {event.location && (
                              <p className="mt-1 flex items-start gap-1.5 text-xs text-muted-foreground">
                                <Icons.location className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                                <span>{event.location}</span>
                              </p>
                            )}
                          </div>
                        );

                        return event.htmlLink ? (
                          <a
                            key={event.id}
                            href={event.htmlLink}
                            target="_blank"
                            rel="noreferrer"
                            className={`block rounded-xl border p-3 transition-[filter] hover:brightness-95 dark:hover:brightness-110 ${styles.card}`}
                          >
                            {content}
                          </a>
                        ) : (
                          <div key={event.id} className={`rounded-xl border p-3 ${styles.card}`}>
                            {content}
                          </div>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>

              {totalAgendaPages > 1 && (
                <nav
                  className="mt-6 flex items-center justify-between border-t border-border pt-4"
                  aria-label="Navigasi agenda bulanan"
                >
                  <button
                    type="button"
                    onClick={() => setAgendaPage((page) => Math.max(1, page - 1))}
                    disabled={currentAgendaPage === 1}
                    className={`${buttonVariants({ variant: "outline", size: "icon" })} disabled:pointer-events-none disabled:opacity-40`}
                    aria-label="Agenda sebelumnya"
                  >
                    <Icons.chevronLeft className="h-4 w-4" />
                  </button>
                  <p className="text-xs font-medium text-muted-foreground" aria-live="polite">
                    Halaman {currentAgendaPage} dari {totalAgendaPages}
                  </p>
                  <button
                    type="button"
                    onClick={() => setAgendaPage((page) => Math.min(totalAgendaPages, page + 1))}
                    disabled={currentAgendaPage === totalAgendaPages}
                    className={`${buttonVariants({ variant: "outline", size: "icon" })} disabled:pointer-events-none disabled:opacity-40`}
                    aria-label="Agenda berikutnya"
                  >
                    <Icons.chevronRight className="h-4 w-4" />
                  </button>
                </nav>
              )}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
