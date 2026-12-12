"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useState } from "react";

import { useLocale, useT } from "@/i18n/client";
import { type Locale, intlTag } from "@/i18n/config";
import { type TFunction, msg } from "@/i18n/translate";
import {
  DEFAULT_FILL_DEADLINE_HOURS,
  DEFAULT_SESSION_REMINDER_HOURS,
  MAX_FILL_DEADLINE_HOURS,
  MIN_FILL_DEADLINE_HOURS,
  type SeatMode,
  formatSessionReminderInput,
  parseBimbinganTiming,
  parseSessionReminderValue,
  resolveFillDeadlineHours,
  toggleSessionReminderHour,
} from "@/lib/bimbingan-mode";
import type { PublicCalendarEvent } from "@/lib/google-calendar";
import { Icons } from "../common/icons";
import { buttonVariants } from "../ui/button";

const TIME_ZONE = "Asia/Jakarta";
// Monday-first short weekday names in the reader's language (2024-01-01 is a Monday).
function weekdayLabels(locale: Locale): string[] {
  const formatter = new Intl.DateTimeFormat(intlTag(locale), { weekday: "short", timeZone: "UTC" });
  return Array.from({ length: 7 }, (_, index) =>
    formatter.format(new Date(Date.UTC(2024, 0, 1 + index))),
  );
}
const AGENDA_PAGE_SIZE = 6;
const CATEGORY_LEGEND = [
  { label: msg("Kuliah"), category: "Perkuliahan" },
  { label: msg("Praktikum"), category: "Praktikum" },
  { label: msg("Rapat"), category: "Rapat" },
  { label: msg("Bimbingan"), category: "Bimbingan" },
  { label: msg("Seminar TA"), category: "Seminar TA" },
];

const FILTERABLE_CATEGORIES = new Set(CATEGORY_LEGEND.map((item) => item.category));

// Only Bimbingan (routine supervision) is a self-book category. Seminar TA
// slots are fixed committee assignments (see canAssignOwnStudent below) —
// students never register themselves onto one, in either calendar.
const SELF_BOOKABLE_CATEGORIES = new Set(["Bimbingan"]);

// The admin's own-student roster only makes sense when the dosen is the
// pembimbing for that slot — as penguji they're examining someone else's
// advisee, not one of their own, so there's no student of theirs to log.
// Imported entries carry the role in the title ("Seminar TA (Penguji)");
// anything else (Bimbingan, a plain admin-created Seminar TA slot) keeps
// the roster as before.
function canAssignOwnStudent(event: Pick<PublicCalendarEvent, "category" | "title">) {
  if (event.category === "Bimbingan") return true;
  if (event.category === "Seminar TA") return !event.title.includes("(Penguji)");
  return false;
}

const ACTIVITY_CATEGORIES = [
  "Perkuliahan",
  "Praktikum",
  "Rapat",
  msg("Bimbingan"),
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
  quota: string;
  // Hybrid only: Async seats (quota then means Sync Luring seats).
  asyncQuota: string;
  bimbinganMode: string;
  fillDeadlineHours: string;
  sessionReminderHours: string;
};

const EMPTY_NEW_ACTIVITY: ActivityFields = {
  title: "",
  category: "Bimbingan",
  startTime: "09:00",
  endTime: "10:00",
  className: "",
  location: "",
  quota: "",
  asyncQuota: "",
  bimbinganMode: "",
  fillDeadlineHours: String(DEFAULT_FILL_DEADLINE_HOURS),
  sessionReminderHours: formatSessionReminderInput(DEFAULT_SESSION_REMINDER_HOURS),
};

type CalendarThesisStudent = {
  id: string;
  nim: string;
  name: string | null;
};

type CalendarBooking = {
  id: string;
  thesisStudent: CalendarThesisStudent;
  // Non-null only for bookings on a hybrid session.
  seatMode?: SeatMode | null;
  noShowAt?: string | null;
  autoCancelledAt?: string | null;
  cancelledAt?: string | null;
  addedByDosenAt?: string | null;
};

function isHybridFields(values: Pick<ActivityFields, "category" | "bimbinganMode">) {
  return values.category === "Bimbingan" && values.bimbinganMode === "hybrid";
}

function isHybridEvent(event: Pick<PublicCalendarEvent, "category" | "bimbinganMode">) {
  return event.category === "Bimbingan" && event.bimbinganMode === "hybrid";
}

// Mirrors the backend's open-slot rule: a Bimbingan date is bookable once its
// quota is set, and a hybrid one only once BOTH the Sync Luring quota and
// the Async quota are set (0 allowed).
function isBimbinganSlotOpen(
  event: Pick<PublicCalendarEvent, "category" | "bimbinganMode" | "quota" | "asyncQuota">,
) {
  if (event.category !== "Bimbingan" || event.quota == null) return false;
  return !isHybridEvent(event) || event.asyncQuota != null;
}

const SEAT_MODE_LABELS: Record<SeatMode, string> = {
  sync_luring: msg("Sync Luring"),
  async: msg("Async"),
};

function ActivityFieldsForm({
  values,
  onChange,
  error,
  onSubmit,
  onCancel,
  submitting,
  submitLabel,
  showBimbinganMode = false,
}: {
  values: ActivityFields;
  onChange: (values: ActivityFields) => void;
  error: string;
  onSubmit: () => void;
  onCancel: () => void;
  submitting: boolean;
  submitLabel: string;
  // Mode only makes sense for a whole recurring series (see the "guidance"
  // color-fallback comment above CATEGORY_STYLES) — the per-date "Edit"
  // popover writes a ScheduleException, which has no mode field of its own,
  // so that instance of this form leaves this prop false.
  showBimbinganMode?: boolean;
}) {
  const t = useT();
  const fieldIdPrefix = useId();
  const fieldId = (name: string) => `${fieldIdPrefix}-${name}`;
  const set = <K extends keyof ActivityFields>(key: K, value: string) =>
    onChange({ ...values, [key]: value });
  // In the per-date edit form the mode isn't editable, but it still comes
  // from the event (see startEditing), so a hybrid date gets both quotas.
  const isHybrid = isHybridFields(values);

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-background p-4">
      <div>
        <label
          htmlFor={fieldId("title")}
          className="mb-1 block text-xs font-medium text-muted-foreground"
        >
          {t("Judul kegiatan")}
        </label>
        <input
          id={fieldId("title")}
          type="text"
          value={values.title}
          onChange={(event) => set("title", event.target.value)}
          className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
          placeholder={t("Contoh: Bimbingan Mahasiswa")}
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label
            htmlFor={fieldId("category")}
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            {t("Kategori")}
          </label>
          <select
            id={fieldId("category")}
            value={values.category}
            onChange={(event) => set("category", event.target.value)}
            className="h-9 w-full rounded-lg border border-border bg-background px-2 text-sm text-foreground"
          >
            {ACTIVITY_CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {t(category)}
              </option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label
              htmlFor={fieldId("start-time")}
              className="mb-1 block text-xs font-medium text-muted-foreground"
            >
              {t("Mulai")}
            </label>
            <input
              id={fieldId("start-time")}
              type="time"
              value={values.startTime}
              onChange={(event) => set("startTime", event.target.value)}
              className="h-9 w-full rounded-lg border border-border bg-background px-2 text-sm text-foreground"
            />
          </div>
          <div>
            <label
              htmlFor={fieldId("end-time")}
              className="mb-1 block text-xs font-medium text-muted-foreground"
            >
              {t("Selesai")}
            </label>
            <input
              id={fieldId("end-time")}
              type="time"
              value={values.endTime}
              onChange={(event) => set("endTime", event.target.value)}
              className="h-9 w-full rounded-lg border border-border bg-background px-2 text-sm text-foreground"
            />
          </div>
        </div>
      </div>
      {values.category !== "Bimbingan" && (
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor={fieldId("class-name")}
              className="mb-1 block text-xs font-medium text-muted-foreground"
            >
              {t("Kelas (opsional)")}
            </label>
            <input
              id={fieldId("class-name")}
              type="text"
              value={values.className}
              onChange={(event) => set("className", event.target.value)}
              className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
            />
          </div>
          <div>
            <label
              htmlFor={fieldId("location")}
              className="mb-1 block text-xs font-medium text-muted-foreground"
            >
              {t("Ruangan (opsional)")}
            </label>
            <input
              id={fieldId("location")}
              type="text"
              value={values.location}
              onChange={(event) => set("location", event.target.value)}
              className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
            />
          </div>
        </div>
      )}

      {showBimbinganMode && values.category === "Bimbingan" && (
        <div>
          <label
            htmlFor={fieldId("bimbingan-mode")}
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            {t("Mode bimbingan")}
          </label>
          <select
            id={fieldId("bimbingan-mode")}
            value={values.bimbinganMode}
            onChange={(event) =>
              // A single combined update — two separate set() calls here would
              // each read the same stale `values` closure (set() isn't a
              // functional updater), so the second call would silently
              // overwrite the first and the mode change would appear to do
              // nothing.
              // Async seats only exist on hybrid, so any mode change also drops
              // a stale asyncQuota.
              onChange({
                ...values,
                bimbinganMode: event.target.value,
                location: "",
                asyncQuota: "",
              })
            }
            className="h-9 w-full rounded-lg border border-border bg-background px-2 text-sm text-foreground"
          >
            <option value="">{t("— Pilih mode bimbingan —")}</option>
            <option value="async">{t("Asynchronous")}</option>
            <option value="sync_luring">{t("Sync Luring")}</option>
            <option value="sync_daring">{t("Sync Daring")}</option>
            <option value="hybrid">{t("Hybrid (Sync Luring + Async)")}</option>
          </select>
          <p className="mt-1 text-xs text-muted-foreground">
            {isHybrid
              ? t("Mahasiswa memilih Sync Luring atau Async saat mendaftar.")
              : t("Bimbingan async dapat dilakukan minimal 1-2 x bimbingan luring.")}
          </p>
        </div>
      )}

      {/* Hybrid has a physical Luring room too, so it gets the same field. */}
      {values.category === "Bimbingan" &&
        (values.bimbinganMode === "sync_luring" ||
          values.bimbinganMode === "sync_daring" ||
          isHybrid) && (
          <div>
            <label
              htmlFor={fieldId("location")}
              className="mb-1 block text-xs font-medium text-muted-foreground"
            >
              {values.bimbinganMode === "sync_daring" ? t("Link Google Meet") : t("Ruangan")}
            </label>
            <input
              id={fieldId("location")}
              type="text"
              value={values.location}
              onChange={(event) => set("location", event.target.value)}
              placeholder={
                values.bimbinganMode === "sync_daring"
                  ? t("Contoh: https://meet.google.com/xxx-xxxx-xxx")
                  : t("Contoh: GK2 206")
              }
              className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
            />
          </div>
        )}

      <div className={isHybrid ? "grid grid-cols-2 gap-3" : undefined}>
        <div>
          <label
            htmlFor={fieldId("quota")}
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            {isHybrid
              ? t("Kuota Sync Luring")
              : t("Kuota bimbingan (opsional, kosongkan = tanpa batas)")}
          </label>
          <input
            id={fieldId("quota")}
            type="number"
            min="0"
            disabled={showBimbinganMode && values.category === "Bimbingan" && !values.bimbinganMode}
            value={values.quota}
            onChange={(event) => set("quota", event.target.value)}
            className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground disabled:opacity-50"
          />
        </div>
        {isHybrid && (
          <div>
            <label
              htmlFor={fieldId("async-quota")}
              className="mb-1 block text-xs font-medium text-muted-foreground"
            >
              {t("Kuota Async")}
            </label>
            <input
              id={fieldId("async-quota")}
              type="number"
              min="0"
              value={values.asyncQuota}
              onChange={(event) => set("asyncQuota", event.target.value)}
              className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
            />
          </div>
        )}
      </div>

      {values.category === "Bimbingan" &&
        (() => {
          const dRaw = values.fillDeadlineHours.trim();
          const parsedD = /^\d+$/.test(dRaw) ? Number(dRaw) : DEFAULT_FILL_DEADLINE_HOURS;
          const validDeadline =
            parsedD >= MIN_FILL_DEADLINE_HOURS && parsedD <= MAX_FILL_DEADLINE_HOURS
              ? parsedD
              : DEFAULT_FILL_DEADLINE_HOURS;
          const timing = parseBimbinganTiming(values.fillDeadlineHours, values.sessionReminderHours);
          const parsedReminders = timing.ok ? timing.sessionReminderHours : [];
          const quickPresets = [12, 6, 3, 1].filter((h) => h < validDeadline);
          return (
            <div className="rounded-lg border border-border/70 bg-muted/30 p-3">
              <p className="mb-2 text-xs font-semibold text-foreground">
                {t("Batas isi riwayat & penyesuaian email")}
              </p>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor={fieldId("fill-deadline-hours")}
                    className="mb-1 block text-xs font-medium text-muted-foreground"
                  >
                    {t("Batas riwayat (jam sebelum)")}
                  </label>
                  <input
                    id={fieldId("fill-deadline-hours")}
                    type="number"
                    min={MIN_FILL_DEADLINE_HOURS}
                    max={MAX_FILL_DEADLINE_HOURS}
                    value={values.fillDeadlineHours}
                    onChange={(event) => set("fillDeadlineHours", event.target.value)}
                    className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
                  />
                </div>
                <div>
                  <label
                    htmlFor={fieldId("session-reminder-hours")}
                    className="mb-1 block text-xs font-medium text-muted-foreground"
                  >
                    {t("Reminder jadwal (jam sebelum, bisa >1x)")}
                  </label>
                  <input
                    id={fieldId("session-reminder-hours")}
                    type="text"
                    placeholder={t("Misal: 12, 3, 1")}
                    value={values.sessionReminderHours}
                    onChange={(event) => set("sessionReminderHours", event.target.value)}
                    className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
                  />
                </div>
              </div>
              {quickPresets.length > 0 && (
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {quickPresets.map((preset) => {
                    const active = parsedReminders.includes(preset);
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() =>
                          set(
                            "sessionReminderHours",
                            toggleSessionReminderHour(values.sessionReminderHours, preset),
                          )
                        }
                        className={`rounded-full border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                          active
                            ? "border-primary bg-primary/10 text-primary"
                            : "border-border bg-background text-muted-foreground hover:bg-muted"
                        }`}
                      >
                        {active
                          ? t("✓ H-{hours}j", { hours: preset })
                          : t("+ H-{hours}j", { hours: preset })}
                      </button>
                    );
                  })}
                  {values.sessionReminderHours.trim() !== "" && (
                    <button
                      type="button"
                      onClick={() => set("sessionReminderHours", "")}
                      className="rounded-full border border-border px-2 py-0.5 text-[11px] text-muted-foreground hover:bg-muted"
                    >
                      {t("Kosongkan")}
                    </button>
                  )}
                </div>
              )}
              <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">
                {!timing.ok
                  ? t(timing.errorKey, timing.errorParams)
                  : parsedReminders.length > 0
                    ? t(
                        "Batas isi riwayat menutup {deadline} jam sebelum sesi. Reminder dikirim pada {list} hanya jika mahasiswa sudah mengisi riwayat.",
                        {
                          deadline: validDeadline,
                          list: parsedReminders.map((hours) => `H-${hours}j`).join(", "),
                        },
                      )
                    : t(
                        "Batas isi riwayat menutup {deadline} jam sebelum sesi (tanpa email reminder tambahan).",
                        { deadline: validDeadline },
                      )}
              </p>
            </div>
          );
        })()}

      {error && <p className="text-xs text-red-600">{error}</p>}

      <div className="flex gap-2">
        <button
          type="button"
          onClick={onSubmit}
          disabled={submitting}
          className={buttonVariants({ size: "sm" })}
        >
          {submitting ? t("Menyimpan…") : submitLabel}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground hover:bg-muted"
        >
          {t("Batal")}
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
  // Bimbingan with no mode set (legacy rows) falls back to this — same color
  // as "sync_luring" since in-person was always the assumed default before
  // this field existed.
  guidance: {
    pill: "border-orange-300 bg-orange-100 text-orange-950 dark:border-orange-700 dark:bg-orange-950/70 dark:text-orange-100",
    dot: "bg-orange-600 dark:bg-orange-400",
    card: "border-orange-200 bg-orange-50/70 dark:border-orange-800 dark:bg-orange-950/30",
    badge: "bg-orange-100 text-orange-950 dark:bg-orange-900 dark:text-orange-100",
  },
  guidanceSync: {
    pill: "border-orange-300 bg-orange-100 text-orange-950 dark:border-orange-700 dark:bg-orange-950/70 dark:text-orange-100",
    dot: "bg-orange-600 dark:bg-orange-400",
    card: "border-orange-200 bg-orange-50/70 dark:border-orange-800 dark:bg-orange-950/30",
    badge: "bg-orange-100 text-orange-950 dark:bg-orange-900 dark:text-orange-100",
  },
  guidanceSyncDaring: {
    pill: "border-teal-300 bg-teal-100 text-teal-950 dark:border-teal-700 dark:bg-teal-950/70 dark:text-teal-100",
    dot: "bg-teal-600 dark:bg-teal-400",
    card: "border-teal-200 bg-teal-50/70 dark:border-teal-800 dark:bg-teal-950/30",
    badge: "bg-teal-100 text-teal-950 dark:bg-teal-900 dark:text-teal-100",
  },
  guidanceAsync: {
    pill: "border-violet-300 bg-violet-100 text-violet-950 dark:border-violet-700 dark:bg-violet-950/70 dark:text-violet-100",
    dot: "bg-violet-600 dark:bg-violet-400",
    card: "border-violet-200 bg-violet-50/70 dark:border-violet-800 dark:bg-violet-950/30",
    badge: "bg-violet-100 text-violet-950 dark:bg-violet-900 dark:text-violet-100",
  },
  // Cyan rather than the teal the admin schedule table uses for its Hybrid
  // badge: teal is already Sync Daring on this calendar.
  guidanceHybrid: {
    pill: "border-cyan-300 bg-cyan-100 text-cyan-950 dark:border-cyan-700 dark:bg-cyan-950/70 dark:text-cyan-100",
    dot: "bg-cyan-500 dark:bg-cyan-300",
    card: "border-cyan-200 bg-cyan-50/70 dark:border-cyan-800 dark:bg-cyan-950/30",
    badge: "bg-cyan-100 text-cyan-950 dark:bg-cyan-900 dark:text-cyan-100",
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

function categoryStyle(category?: string, bimbinganMode?: string | null) {
  if (category === "Perkuliahan" || category === "Praktikum") return CATEGORY_STYLES.lecture;
  if (category === "Rapat") return CATEGORY_STYLES.meeting;
  if (category === "Bimbingan") {
    if (bimbinganMode === "async") return CATEGORY_STYLES.guidanceAsync;
    if (bimbinganMode === "sync_luring") return CATEGORY_STYLES.guidanceSync;
    if (bimbinganMode === "sync_daring") return CATEGORY_STYLES.guidanceSyncDaring;
    if (bimbinganMode === "hybrid") return CATEGORY_STYLES.guidanceHybrid;
    return CATEGORY_STYLES.guidance;
  }
  if (category === "Seminar TA") return CATEGORY_STYLES.seminar;
  return CATEGORY_STYLES.default;
}

const BIMBINGAN_MODE_LABELS: Record<string, string> = {
  async: msg("Asynchronous"),
  sync_luring: msg("Sync Luring"),
  sync_daring: msg("Sync Daring"),
  hybrid: msg("Hybrid"),
};

// Plain colored outline icons kept fading into the category pill's own
// background (a green check on the orange Bimbingan pill was barely
// legible). A solid badge is legible against every pill color.
// Rendered as a normal inline element (not a flex item) so it flows with
// the title text like a glyph — sitting flush after the last word even
// when the title itself wraps onto multiple lines, instead of floating
// centered against the whole wrapped block.
function QuotaSetBadge({ size = "h-3.5 w-3.5" }: { size?: string }) {
  const t = useT();
  return (
    <span
      className={`ml-1 inline-flex ${size} shrink-0 translate-y-0.5 items-center justify-center rounded-full bg-emerald-600 align-middle ring-1 ring-white dark:ring-gray-900`}
      title={t("Kuota sudah diatur")}
      aria-label={t("Kuota sudah diatur")}
    >
      <Icons.check className="h-[70%] w-[70%] stroke-[3.5] text-white" />
    </span>
  );
}

function ConflictBadge({ size = "h-3.5 w-3.5" }: { size?: string }) {
  const t = useT();
  return (
    <Icons.warning
      className={`ml-1 inline shrink-0 translate-y-0.5 align-middle ${size} text-red-600`}
      aria-label={t("Jadwal bentrok")}
    />
  );
}

type MyBookingSummary = { bookingId: string; activityId: string; date: string };

type MonthlyCalendarProps = {
  year: number;
  month: number;
  events: PublicCalendarEvent[];
  currentMonthKey: string;
  connected?: boolean;
  isAdmin?: boolean;
  thesisStudents?: CalendarThesisStudent[];
  currentUserEmail?: string | null;
  isThesisStudent?: boolean;
  myBookings?: MyBookingSummary[];
  myProgressDates?: string[];
  // When the calendar is already embedded inside the dashboard itself
  // (dashboard-mahasiswa's own page), a "go to Dashboard Mahasiswa" link
  // is circular — hide it there; the public /calendar page still wants it.
  hideDashboardLink?: boolean;
  /** Route path used by `<` / `Bulan ini` / `>` links; defaults to current pathname (or /calendar from Home). */
  basePath?: string;
  /** Extra query parameters (such as category filters) preserved across month navigation. */
  extraQuery?: Record<string, string | undefined>;
};

const SELF_BOOK_WINDOW_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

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

function formatTime(locale: Locale, t: TFunction, event: PublicCalendarEvent) {
  if (event.allDay) return t("Sepanjang hari");

  const formatter = new Intl.DateTimeFormat(intlTag(locale), {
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

function formatAgendaDate(locale: Locale, dateKey: string) {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Intl.DateTimeFormat(intlTag(locale), {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

/** Maps each event id to the titles of the events it overlaps in time on the
 * same day. Everything on this calendar belongs to the same lecturer, so any
 * overlap is a real double-booking — most importantly an imported Seminar TA
 * defense landing on top of a Bimbingan slot. */
function findConflictsByEventId(events: PublicCalendarEvent[]) {
  const byDate = new Map<string, PublicCalendarEvent[]>();
  for (const event of events) {
    if (event.allDay) continue;
    const key = jakartaDateKey(event.start, event.allDay);
    const current = byDate.get(key) || [];
    current.push(event);
    byDate.set(key, current);
  }

  const conflicts = new Map<string, string[]>();
  const record = (event: PublicCalendarEvent, other: PublicCalendarEvent) => {
    const current = conflicts.get(event.id) || [];
    current.push(other.title);
    conflicts.set(event.id, current);
  };

  for (const dayEvents of byDate.values()) {
    for (let i = 0; i < dayEvents.length; i += 1) {
      for (let j = i + 1; j < dayEvents.length; j += 1) {
        const a = dayEvents[i];
        const b = dayEvents[j];
        if (
          jakartaTimeValue(a.start) < jakartaTimeValue(b.end) &&
          jakartaTimeValue(b.start) < jakartaTimeValue(a.end)
        ) {
          record(a, b);
          record(b, a);
        }
      }
    }
  }
  return conflicts;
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
  thesisStudents = [],
  currentUserEmail = null,
  isThesisStudent = false,
  myBookings = [],
  myProgressDates = [],
  hideDashboardLink = false,
  basePath,
  extraQuery,
}: MonthlyCalendarProps) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const targetPath = basePath ?? (pathname === "/" ? "/calendar" : pathname || "/calendar");
  const monthHref = (targetMonth: string) => {
    const params = new URLSearchParams();
    if (extraQuery) {
      for (const [key, value] of Object.entries(extraQuery)) {
        if (value) params.set(key, value);
      }
    }
    params.set("month", targetMonth);
    return `${targetPath}?${params.toString()}`;
  };
  const myBookingByActivityDate = new Map(
    myBookings.map((booking) => [`${booking.activityId}_${booking.date}`, booking.bookingId]),
  );
  const myProgressDateSet = new Set(myProgressDates);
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
  const [bookingsByEventId, setBookingsByEventId] = useState<Record<string, CalendarBooking[]>>({});
  const [loadingBookingsFor, setLoadingBookingsFor] = useState<Record<string, boolean>>({});
  const [bookingSelection, setBookingSelection] = useState<Record<string, string>>({});
  // Admin roster add on a hybrid slot: which seat the student gets (default
  // Sync Luring when unset).
  const [bookingSeatMode, setBookingSeatMode] = useState<Record<string, SeatMode>>({});
  const [bookingActionFor, setBookingActionFor] = useState<string | null>(null);
  const [bookingErrorFor, setBookingErrorFor] = useState<Record<string, string>>({});
  const [selfBookState, setSelfBookState] = useState<
    Record<string, { status: "loading" | "error" | "success"; message?: string }>
  >({});
  // Student self-book on a hybrid slot: no default, they must pick one.
  const [selfBookSeatMode, setSelfBookSeatMode] = useState<Record<string, SeatMode>>({});
  const [quotaDraft, setQuotaDraft] = useState<Record<string, string>>({});
  const [asyncQuotaDraft, setAsyncQuotaDraft] = useState<Record<string, string>>({});
  const [savingQuotaFor, setSavingQuotaFor] = useState<string | null>(null);
  const [quotaErrorFor, setQuotaErrorFor] = useState<Record<string, string>>({});
  const [activeCategories, setActiveCategories] = useState<Set<string>>(
    () => new Set(CATEGORY_LEGEND.map((item) => item.category)),
  );

  const toggleCategory = (category: string) => {
    setActiveCategories((current) => {
      const next = new Set(current);
      if (next.has(category)) next.delete(category);
      else next.add(category);
      return next;
    });
  };

  // Only events whose category has a filter pill can be hidden — anything
  // else (no category, or one outside the legend) always stays visible so
  // there's no way to silently lose data with no toggle to bring it back.
  const isEventVisible = (event: PublicCalendarEvent) =>
    !event.category ||
    !FILTERABLE_CATEGORIES.has(event.category) ||
    activeCategories.has(event.category);

  const handleCancelOccurrence = async (activityId: string, dateKey: string) => {
    if (!window.confirm(t("Batalkan kegiatan ini pada tanggal {date}?", { date: dateKey }))) return;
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
      window.alert(t("Gagal membatalkan kegiatan. Coba lagi."));
    } finally {
      setCancellingId(null);
    }
  };

  const handleAddActivity = async (dateKey: string) => {
    if (!newActivity.title.trim()) {
      setAddError(t("Judul kegiatan wajib diisi."));
      return;
    }
    if (newActivity.startTime >= newActivity.endTime) {
      setAddError(t("Waktu selesai harus setelah waktu mulai."));
      return;
    }
    const isHybrid = isHybridFields(newActivity);
    // Same rule as the admin schedule form: a hybrid series only opens for
    // booking once both seat pools are set, so require both here.
    if (
      isHybrid &&
      !(/^\d+$/.test(newActivity.quota.trim()) && /^\d+$/.test(newActivity.asyncQuota.trim()))
    ) {
      setAddError(
        t("Kuota Sync Luring dan Kuota Async wajib diisi dengan bilangan bulat 0 atau lebih."),
      );
      return;
    }
    const timing =
      newActivity.category === "Bimbingan"
        ? parseBimbinganTiming(newActivity.fillDeadlineHours, newActivity.sessionReminderHours)
        : null;
    if (timing && !timing.ok) {
      setAddError(t(timing.errorKey, timing.errorParams));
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
          quota:
            (newActivity.category !== "Bimbingan" || newActivity.bimbinganMode) &&
            newActivity.quota.trim()
              ? Number(newActivity.quota)
              : undefined,
          asyncQuota: isHybrid ? Number(newActivity.asyncQuota) : undefined,
          bimbinganMode:
            newActivity.category === "Bimbingan" && newActivity.bimbinganMode
              ? newActivity.bimbinganMode
              : undefined,
          fillDeadlineHours: timing?.ok ? timing.fillDeadlineHours : undefined,
          sessionReminderHours: timing?.ok ? timing.sessionReminderHours : undefined,
        }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(t(data?.message || t("Kegiatan gagal ditambahkan.")));
      }
      setNewActivity(EMPTY_NEW_ACTIVITY);
      setShowAddForm(false);
      router.refresh();
    } catch (caught) {
      setAddError(t(caught instanceof Error ? caught.message : "Kegiatan gagal ditambahkan."));
    } finally {
      setAddingActivity(false);
    }
  };

  const startEditing = (event: PublicCalendarEvent) => {
    setEditingEventId(event.id);
    setEditError("");
    const deadline = resolveFillDeadlineHours(event.fillDeadlineHours);
    setEditValues({
      title: event.title,
      category: event.category || "Lainnya",
      startTime: jakartaTimeValue(event.start),
      endTime: jakartaTimeValue(event.end),
      className: event.className || "",
      location: event.location || "",
      quota: event.quota === null || event.quota === undefined ? "" : String(event.quota),
      asyncQuota: isHybridEvent(event) && event.asyncQuota != null ? String(event.asyncQuota) : "",
      // Not editable here — see the showBimbinganMode comment on
      // ActivityFieldsForm — but the field still has to exist to satisfy
      // ActivityFields.
      bimbinganMode: event.bimbinganMode || "",
      fillDeadlineHours: String(deadline),
      sessionReminderHours: formatSessionReminderInput(
        parseSessionReminderValue(
          event.sessionReminderHours,
          deadline > 1 ? DEFAULT_SESSION_REMINDER_HOURS : [],
        ),
      ),
    });
  };

  const handleSaveEdit = async (activityId: string, dateKey: string) => {
    if (!editValues.title.trim()) {
      setEditError(t("Judul kegiatan wajib diisi."));
      return;
    }
    if (editValues.startTime >= editValues.endTime) {
      setEditError(t("Waktu selesai harus setelah waktu mulai."));
      return;
    }
    const timing =
      editValues.category === "Bimbingan"
        ? parseBimbinganTiming(editValues.fillDeadlineHours, editValues.sessionReminderHours)
        : null;
    if (timing && !timing.ok) {
      setEditError(t(timing.errorKey, timing.errorParams));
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
          quota: editValues.quota.trim() ? Number(editValues.quota) : undefined,
          // Empty = no per-date override (the series value applies).
          asyncQuota:
            isHybridFields(editValues) && editValues.asyncQuota.trim()
              ? Number(editValues.asyncQuota)
              : undefined,
          fillDeadlineHours: timing?.ok ? timing.fillDeadlineHours : undefined,
          sessionReminderHours: timing?.ok ? timing.sessionReminderHours : undefined,
        }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(t(data?.message || t("Perubahan gagal disimpan.")));
      }
      setEditingEventId(null);
      router.refresh();
    } catch (caught) {
      setEditError(t(caught instanceof Error ? caught.message : "Perubahan gagal disimpan."));
    } finally {
      setSavingEdit(false);
    }
  };

  // Quick quota edit from the bookings panel. This still goes through the
  // per-date exceptions endpoint (same as "Edit"), so it must resend the
  // event's current effective title/time/etc. alongside the new quota —
  // otherwise the upsert would blank out any existing override on this date
  // for those fields, since the backend treats the whole override as one
  // unit rather than a partial patch.
  const handleSaveQuota = async (event: PublicCalendarEvent) => {
    if (!event.activityId || !selectedDateKey) return;
    const raw = quotaDraft[event.id];
    const quota = raw === undefined ? (event.quota ?? "") : raw;
    // Hybrid: resend the Async quota too, or the whole-override upsert would
    // drop an existing per-date Async override.
    const rawAsync = asyncQuotaDraft[event.id];
    const asyncQuota = rawAsync === undefined ? (event.asyncQuota ?? "") : rawAsync;
    setSavingQuotaFor(event.id);
    setQuotaErrorFor((current) => ({ ...current, [event.id]: "" }));
    try {
      const response = await fetch(`/api/admin/schedule/${event.activityId}/exceptions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: selectedDateKey,
          title: event.title,
          category: event.category,
          startTime: jakartaTimeValue(event.start),
          endTime: jakartaTimeValue(event.end),
          className: event.className || undefined,
          location: event.location || undefined,
          quota: String(quota).trim() ? Number(quota) : undefined,
          asyncQuota:
            isHybridEvent(event) && String(asyncQuota).trim() ? Number(asyncQuota) : undefined,
          ...(event.category === "Bimbingan"
            ? {
                fillDeadlineHours: resolveFillDeadlineHours(event.fillDeadlineHours),
                sessionReminderHours: event.sessionReminderHours,
              }
            : {}),
        }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(t(data?.message || "Kuota gagal disimpan."));
      }
      router.refresh();
    } catch (caught) {
      setQuotaErrorFor((current) => ({
        ...current,
        [event.id]: caught instanceof Error ? caught.message : t("Kuota gagal disimpan."),
      }));
    } finally {
      setSavingQuotaFor(null);
    }
  };

  const handleAddBooking = async (event: PublicCalendarEvent) => {
    const thesisStudentId = bookingSelection[event.id];
    if (!thesisStudentId || !event.activityId || !selectedDateKey) return;
    setBookingActionFor(event.id);
    setBookingErrorFor((current) => ({ ...current, [event.id]: "" }));
    try {
      const response = await fetch(`/api/admin/schedule/${event.activityId}/bookings`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // seatMode only for hybrid — the backend rejects it on any other mode.
        body: JSON.stringify({
          date: selectedDateKey,
          thesisStudentId,
          ...(isHybridEvent(event) ? { seatMode: bookingSeatMode[event.id] ?? "sync_luring" } : {}),
        }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(t(data?.message || "Gagal menambahkan mahasiswa."));
      setBookingsByEventId((current) => ({
        ...current,
        [event.id]: [...(current[event.id] || []), data as CalendarBooking],
      }));
      setBookingSelection((current) => ({ ...current, [event.id]: "" }));
      router.refresh();
    } catch (caught) {
      setBookingErrorFor((current) => ({
        ...current,
        [event.id]: caught instanceof Error ? caught.message : t("Gagal menambahkan mahasiswa."),
      }));
    } finally {
      setBookingActionFor(null);
    }
  };

  const handleRemoveBooking = async (event: PublicCalendarEvent, booking: CalendarBooking) => {
    if (!event.activityId) return;
    setBookingActionFor(booking.id);
    try {
      const response = await fetch(
        `/api/admin/schedule/${event.activityId}/bookings/${booking.id}`,
        { method: "DELETE" },
      );
      if (!response.ok) throw new Error();
      setBookingsByEventId((current) => ({
        ...current,
        [event.id]: (current[event.id] || []).filter((item) => item.id !== booking.id),
      }));
      router.refresh();
    } catch {
      window.alert(t("Gagal menghapus mahasiswa dari sesi ini."));
    } finally {
      setBookingActionFor(null);
    }
  };

  const handleSelfBook = async (event: PublicCalendarEvent, seatMode?: SeatMode) => {
    if (!event.activityId || !selectedDateKey) return;
    // Hybrid needs a chosen seat; any other mode must not send one.
    if (isHybridEvent(event) && !seatMode) return;
    setSelfBookState((current) => ({ ...current, [event.id]: { status: "loading" } }));
    try {
      const response = await fetch(`/api/schedule/${event.activityId}/self-booking`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: selectedDateKey,
          ...(isHybridEvent(event) && seatMode ? { seatMode } : {}),
        }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(t(data?.message || "Gagal mendaftar. Coba lagi."));
      }
      setSelfBookState((current) => ({
        ...current,
        [event.id]: { status: "success", message: t("Kamu terdaftar untuk sesi ini.") },
      }));
      // Send them straight to the dashboard instead of leaving them on the
      // calendar — the dashboard is where they'll actually track this
      // booking (Jadwal Saya), so there's no reason to stay here.
      router.push("/dashboard-mahasiswa");
    } catch (caught) {
      setSelfBookState((current) => ({
        ...current,
        [event.id]: {
          status: "error",
          message: caught instanceof Error ? caught.message : t("Gagal mendaftar. Coba lagi."),
        },
      }));
    }
  };

  const handleCancelBooking = async (bookingId: string, eventId: string) => {
    if (!window.confirm(t("Batalkan jadwal bimbingan ini?"))) return;
    setSelfBookState((current) => ({ ...current, [eventId]: { status: "loading" } }));
    try {
      const response = await fetch(`/api/schedule/self-booking/${bookingId}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(t(data?.message || "Gagal membatalkan. Coba lagi."));
      }
      router.refresh();
    } catch (caught) {
      setSelfBookState((current) => ({
        ...current,
        [eventId]: {
          status: "error",
          message: caught instanceof Error ? caught.message : t("Gagal membatalkan. Coba lagi."),
        },
      }));
    }
  };

  const selectedMonthKey = monthKey(year, month);
  const previousMonth = adjacentMonth(year, month, -1);
  const nextMonth = adjacentMonth(year, month, 1);
  const monthLabel = new Intl.DateTimeFormat(intlTag(locale), {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, 1)));
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const leadingDays = (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7;
  const totalCells = Math.ceil((leadingDays + daysInMonth) / 7) * 7;
  const cells = Array.from({ length: totalCells }, (_, index) => index - leadingDays + 1);

  const visibleEvents = events.filter(isEventVisible);
  // Built from every event, not just the visible ones — a clash doesn't stop
  // being a clash because its category filter is switched off.
  const conflictsByEventId = findConflictsByEventId(events);

  const eventsByDate = new Map<string, PublicCalendarEvent[]>();
  for (const event of visibleEvents) {
    const key = jakartaDateKey(event.start, event.allDay);
    const current = eventsByDate.get(key) || [];
    current.push(event);
    eventsByDate.set(key, current);
  }

  const totalAgendaPages = Math.max(1, Math.ceil(visibleEvents.length / AGENDA_PAGE_SIZE));
  const currentAgendaPage = Math.min(agendaPage, totalAgendaPages);
  const agendaStart = (currentAgendaPage - 1) * AGENDA_PAGE_SIZE;
  const agendaEvents = [...visibleEvents]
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

  // biome-ignore lint/correctness/useExhaustiveDependencies: booking results are cached by event occurrence; re-running for each cache write would duplicate in-flight requests
  useEffect(() => {
    if (!isAdmin || !selectedDateKey) return;
    const relevant = selectedDateEvents.filter(
      (event) => canAssignOwnStudent(event) && event.activityId,
    );
    for (const event of relevant) {
      if (bookingsByEventId[event.id] !== undefined) continue;
      setLoadingBookingsFor((current) => ({ ...current, [event.id]: true }));
      fetch(`/api/admin/schedule/${event.activityId}/bookings?date=${selectedDateKey}`)
        .then((response) => (response.ok ? response.json() : []))
        .then((data: CalendarBooking[]) => {
          setBookingsByEventId((current) => ({ ...current, [event.id]: data }));
        })
        .catch(() => {
          setBookingsByEventId((current) => ({ ...current, [event.id]: [] }));
        })
        .finally(() => {
          setLoadingBookingsFor((current) => ({ ...current, [event.id]: false }));
        });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDateKey, isAdmin, events]);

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
            {connected ? t("Terhubung ke Google Calendar") : t("Jadwal kegiatan rutin")}
          </div>
          <h2 className="mt-1 font-heading text-2xl capitalize text-foreground">{monthLabel}</h2>
          <fieldset
            className="mt-3 flex flex-wrap gap-2"
            aria-label={t("Filter kategori kegiatan")}
          >
            {CATEGORY_LEGEND.map((item) => {
              const isActive = activeCategories.has(item.category);
              return (
                <button
                  key={item.category}
                  type="button"
                  onClick={() => toggleCategory(item.category)}
                  aria-pressed={isActive}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-opacity ${
                    isActive
                      ? categoryStyle(item.category).badge
                      : "bg-muted text-muted-foreground opacity-60 hover:opacity-80"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </fieldset>
          <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <span className={`h-2 w-2 rounded-full ${CATEGORY_STYLES.guidanceSync.dot}`} />
              {t("Bimbingan: Sync Luring")}
            </span>
            <span className="flex items-center gap-1.5">
              <span className={`h-2 w-2 rounded-full ${CATEGORY_STYLES.guidanceSyncDaring.dot}`} />
              {t("Bimbingan: Sync Daring")}
            </span>
            <span className="flex items-center gap-1.5">
              <span className={`h-2 w-2 rounded-full ${CATEGORY_STYLES.guidanceAsync.dot}`} />
              {t("Bimbingan: Asynchronous")}
            </span>
            <span className="flex items-center gap-1.5">
              <span className={`h-2 w-2 rounded-full ${CATEGORY_STYLES.guidanceHybrid.dot}`} />
              {t("Bimbingan: Hybrid")}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={monthHref(previousMonth)}
            scroll={false}
            className={buttonVariants({ variant: "outline", size: "icon" })}
            aria-label={t("Bulan sebelumnya")}
          >
            <Icons.chevronLeft className="h-4 w-4" />
          </Link>
          {selectedMonthKey !== currentMonthKey && (
            <Link
              href={monthHref(currentMonthKey)}
              scroll={false}
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              {t("Bulan ini")}
            </Link>
          )}
          <Link
            href={monthHref(nextMonth)}
            scroll={false}
            className={buttonVariants({ variant: "outline", size: "icon" })}
            aria-label={t("Bulan berikutnya")}
          >
            <Icons.chevronRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.55fr)_minmax(320px,0.75fr)]">
        <section className="overflow-hidden rounded-2xl border border-border bg-background">
          <div className="grid grid-cols-7 border-b border-border bg-muted/50">
            {weekdayLabels(locale).map((weekday) => (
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
                      ? t("Lihat {count} kegiatan pada {date}", {
                          count: dayEvents.length,
                          date: formatAgendaDate(locale, key),
                        })
                      : isAdmin
                        ? t("Tambah kegiatan pada {date}", { date: formatAgendaDate(locale, key) })
                        : undefined
                  }
                  className={`min-h-20 border-b border-r border-border p-1.5 text-left transition-colors sm:min-h-36 sm:p-2 ${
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
                      const styles = categoryStyle(event.category, event.bimbinganMode);
                      return (
                        <span key={event.id} className={`h-1.5 w-1.5 rounded-full ${styles.dot}`} />
                      );
                    })}
                  </div>

                  <div className="mt-1 hidden space-y-1 sm:block">
                    {dayEvents.slice(0, 3).map((event) => {
                      const styles = categoryStyle(event.category, event.bimbinganMode);
                      return (
                        <div
                          key={event.id}
                          className={`wrap-break-word rounded-md border px-1.5 py-1 text-[11px] font-semibold leading-snug ${styles.pill}`}
                        >
                          <span>
                            {event.title}
                            {isBimbinganSlotOpen(event) && <QuotaSetBadge size="h-3 w-3" />}
                            {conflictsByEventId.has(event.id) && <ConflictBadge size="h-3 w-3" />}
                          </span>
                        </div>
                      );
                    })}
                    {dayEvents.length > 3 && (
                      <p className="px-1 text-[10px] font-medium text-muted-foreground">
                        {t("+{count} aktivitas", { count: dayEvents.length - 3 })}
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
                    {t("Detail tanggal")}
                  </p>
                  <h3 className="mt-1 font-heading text-lg capitalize text-foreground">
                    {formatAgendaDate(locale, selectedDateKey)}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => selectDate(selectedDateKey)}
                  className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  {t("Tutup")}
                </button>
              </div>

              {selectedDateEvents.length === 0 && (
                <p className="mt-4 text-sm text-muted-foreground">
                  {t("Belum ada kegiatan pada tanggal ini.")}
                </p>
              )}

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {selectedDateEvents.map((event) => {
                  const styles = categoryStyle(event.category, event.bimbinganMode);
                  const activityId = event.activityId;

                  if (editingEventId === event.id && activityId) {
                    return (
                      <div key={event.id} className="sm:col-span-2">
                        <p className="mb-2 text-xs text-muted-foreground">
                          {t(
                            "Perubahan ini hanya berlaku untuk tanggal {date} — tanggal lain pada jadwal berulang ini tidak ikut berubah.",
                            { date: selectedDateKey },
                          )}
                        </p>
                        <ActivityFieldsForm
                          values={editValues}
                          onChange={setEditValues}
                          error={editError}
                          submitting={savingEdit}
                          submitLabel={t("Simpan perubahan")}
                          onSubmit={() => handleSaveEdit(activityId, selectedDateKey)}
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
                          {isBimbinganSlotOpen(event) && <QuotaSetBadge size="h-4 w-4" />}
                        </h4>
                        {event.category && (
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${styles.badge}`}
                          >
                            {t(event.category)}
                            {event.category === "Bimbingan" && event.bimbinganMode
                              ? ` · ${t(BIMBINGAN_MODE_LABELS[event.bimbinganMode])}`
                              : ""}
                          </span>
                        )}
                      </div>
                      <p className="mt-2 flex items-center gap-1.5 text-sm font-medium text-foreground/80">
                        <Icons.clock className="h-4 w-4 shrink-0" />
                        {formatTime(locale, t, event)}
                      </p>
                      {conflictsByEventId.has(event.id) && (
                        <p className="mt-2 flex items-start gap-1.5 rounded-lg border border-red-200 bg-red-50 px-2 py-1.5 text-xs font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
                          <Icons.warning className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                          <span>
                            {t("Bentrok dengan")} {conflictsByEventId.get(event.id)?.join(", ")}
                          </span>
                        </p>
                      )}
                      {event.className && (
                        <p className="mt-1 text-xs text-muted-foreground">
                          {t("Kelas")} {event.className}
                        </p>
                      )}
                      {event.location && (
                        <p className="mt-1 flex items-start gap-1.5 text-xs text-muted-foreground">
                          <Icons.location className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                          <span>{event.location}</span>
                        </p>
                      )}
                      {event.category === "Bimbingan" &&
                        (() => {
                          const deadline = resolveFillDeadlineHours(event.fillDeadlineHours);
                          const reminders = parseSessionReminderValue(
                            event.sessionReminderHours,
                            deadline > 1 ? DEFAULT_SESSION_REMINDER_HOURS : [],
                          );
                          return (
                            <p className="mt-1 text-xs text-muted-foreground">
                              {isAdmin
                                ? reminders.length > 0
                                  ? t(
                                      "Batas isi riwayat: H-{hours} jam sebelum sesi · Reminder {reminders}",
                                      {
                                        hours: deadline,
                                        reminders: reminders
                                          .map((hours) => `H-${hours}j`)
                                          .join(", "),
                                      },
                                    )
                                  : t(
                                      "Batas isi riwayat: H-{hours} jam sebelum sesi · Tanpa reminder",
                                      { hours: deadline },
                                    )
                                : t("Batas isi riwayat: H-{hours} jam sebelum sesi", {
                                    hours: deadline,
                                  })}
                            </p>
                          );
                        })()}
                      {isAdmin && activityId && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => startEditing(event)}
                            className="rounded-lg border border-border px-2.5 py-1 text-[11px] font-semibold text-foreground hover:bg-muted"
                          >
                            {t("Edit")}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCancelOccurrence(activityId, selectedDateKey)}
                            disabled={cancellingId === event.activityId}
                            className="rounded-lg border border-red-300 px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50 dark:border-red-800 dark:text-red-300 dark:hover:bg-red-950/30"
                          >
                            {cancellingId === event.activityId
                              ? t("Membatalkan…")
                              : t("Batalkan tanggal ini")}
                          </button>
                        </div>
                      )}
                      {isAdmin && activityId && canAssignOwnStudent(event) && (
                        <div className="mt-3 border-t border-border/60 pt-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-foreground">
                              {t("Terisi:")}{" "}
                              {isHybridEvent(event)
                                ? t("Luring {luring} · Async {asyncSeats}", {
                                    luring: event.bookedCountLuring ?? 0,
                                    asyncSeats: event.bookedCountAsync ?? 0,
                                  })
                                : (event.bookedCount ?? 0)}
                            </span>
                            {/* Kuota is a Bimbingan-only concept — a mahasiswa books a
                                routine slot up to some cap. Seminar TA has no cap: the
                                admin assigns their own supervised student directly via
                                the roster below instead. */}
                            {event.category === "Bimbingan" && (
                              <div className="flex flex-wrap items-center gap-1">
                                <label
                                  htmlFor={`quota-${event.id}`}
                                  className="text-xs text-muted-foreground"
                                >
                                  {isHybridEvent(event) ? t("Kuota Sync Luring") : t("Kuota")}
                                </label>
                                <input
                                  id={`quota-${event.id}`}
                                  type="number"
                                  min="0"
                                  value={quotaDraft[event.id] ?? event.quota ?? ""}
                                  onChange={(changeEvent) =>
                                    setQuotaDraft((current) => ({
                                      ...current,
                                      [event.id]: changeEvent.target.value,
                                    }))
                                  }
                                  placeholder={isHybridEvent(event) ? "-" : "∞"}
                                  className="h-7 w-16 rounded-lg border border-border bg-background px-2 text-xs text-foreground"
                                />
                                {isHybridEvent(event) && (
                                  <>
                                    <label
                                      htmlFor={`async-quota-${event.id}`}
                                      className="text-xs text-muted-foreground"
                                    >
                                      {t("Kuota Async")}
                                    </label>
                                    <input
                                      id={`async-quota-${event.id}`}
                                      type="number"
                                      min="0"
                                      value={asyncQuotaDraft[event.id] ?? event.asyncQuota ?? ""}
                                      onChange={(changeEvent) =>
                                        setAsyncQuotaDraft((current) => ({
                                          ...current,
                                          [event.id]: changeEvent.target.value,
                                        }))
                                      }
                                      placeholder="-"
                                      className="h-7 w-16 rounded-lg border border-border bg-background px-2 text-xs text-foreground"
                                    />
                                  </>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleSaveQuota(event)}
                                  disabled={savingQuotaFor === event.id}
                                  className="rounded-lg border border-border px-2 py-1 text-[11px] font-semibold text-foreground hover:bg-muted disabled:opacity-50"
                                >
                                  {savingQuotaFor === event.id ? t("Menyimpan…") : t("Simpan")}
                                </button>
                              </div>
                            )}
                          </div>
                          {event.category === "Bimbingan" && quotaErrorFor[event.id] && (
                            <p className="mt-1 text-xs text-red-600">{quotaErrorFor[event.id]}</p>
                          )}
                          {loadingBookingsFor[event.id] ? (
                            <p className="mt-1 text-xs text-muted-foreground">
                              {t("Memuat mahasiswa…")}
                            </p>
                          ) : (
                            <ul className="mt-1 space-y-1">
                              {(bookingsByEventId[event.id] || []).map((booking) => {
                                const inactive = Boolean(booking.noShowAt || booking.cancelledAt);
                                const inactiveLabel = booking.cancelledAt
                                  ? t("Dibatalkan dosen")
                                  : booking.noShowAt
                                    ? t("Dibatalkan Otomatis")
                                    : null;
                                return (
                                  <li
                                    key={booking.id}
                                    className={`flex items-center justify-between gap-2 text-xs text-foreground ${inactive ? "opacity-60" : ""}`}
                                  >
                                    <span>
                                      <span className={inactive ? "line-through" : ""}>
                                        {booking.thesisStudent.name || booking.thesisStudent.nim}
                                      </span>
                                      {isHybridEvent(event) && booking.seatMode && (
                                        <span className="ml-1 text-muted-foreground">
                                          · {t(SEAT_MODE_LABELS[booking.seatMode])}
                                        </span>
                                      )}
                                      {inactiveLabel && (
                                        <span className="ml-1.5 rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-semibold text-red-700 dark:bg-red-950/60 dark:text-red-300">
                                          {inactiveLabel}
                                        </span>
                                      )}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveBooking(event, booking)}
                                      disabled={bookingActionFor === booking.id}
                                      className="font-semibold text-red-600 hover:underline disabled:opacity-50"
                                    >
                                      {t("Hapus")}
                                    </button>
                                  </li>
                                );
                              })}
                              {(bookingsByEventId[event.id] || []).length === 0 && (
                                <li className="text-xs text-muted-foreground">
                                  {t("Belum ada mahasiswa terdaftar.")}
                                </li>
                              )}
                            </ul>
                          )}
                          <div className="mt-2 flex items-center gap-2">
                            <select
                              value={bookingSelection[event.id] || ""}
                              onChange={(changeEvent) =>
                                setBookingSelection((current) => ({
                                  ...current,
                                  [event.id]: changeEvent.target.value,
                                }))
                              }
                              className="h-8 flex-1 rounded-lg border border-border bg-background px-2 text-xs text-foreground"
                            >
                              <option value="">{t("Pilih mahasiswa…")}</option>
                              {thesisStudents
                                .filter(
                                  (student) =>
                                    !(bookingsByEventId[event.id] || []).some(
                                      (booking) => booking.thesisStudent.id === student.id,
                                    ),
                                )
                                .map((student) => (
                                  <option key={student.id} value={student.id}>
                                    {student.name || student.nim}
                                  </option>
                                ))}
                            </select>
                            {isHybridEvent(event) && (
                              <select
                                value={bookingSeatMode[event.id] ?? "sync_luring"}
                                onChange={(changeEvent) =>
                                  setBookingSeatMode((current) => ({
                                    ...current,
                                    [event.id]: changeEvent.target.value as SeatMode,
                                  }))
                                }
                                aria-label={t("Mode bimbingan")}
                                className="h-8 rounded-lg border border-border bg-background px-2 text-xs text-foreground"
                              >
                                <option value="sync_luring">{t("Sync Luring")}</option>
                                <option value="async">{t("Async")}</option>
                              </select>
                            )}
                            <button
                              type="button"
                              onClick={() => handleAddBooking(event)}
                              disabled={
                                !bookingSelection[event.id] || bookingActionFor === event.id
                              }
                              className="rounded-lg border border-border px-2 py-1 text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-50"
                            >
                              {t("Tambah")}
                            </button>
                          </div>
                          {bookingErrorFor[event.id] && (
                            <p className="mt-1 text-xs text-red-600">{bookingErrorFor[event.id]}</p>
                          )}
                        </div>
                      )}
                      {!isAdmin &&
                        SELF_BOOKABLE_CATEGORIES.has(event.category ?? "") &&
                        event.activityId &&
                        (!currentUserEmail || isThesisStudent) && (
                          <div className="mt-3 border-t border-border/60 pt-3">
                            {isHybridEvent(event)
                              ? isBimbinganSlotOpen(event) && (
                                  <p className="text-xs font-semibold text-foreground">
                                    {t("Kuota:")}{" "}
                                    {t(
                                      "Luring {luringBooked}/{luringQuota} · Async {asyncBooked}/{asyncQuota}",
                                      {
                                        luringBooked: event.bookedCountLuring ?? 0,
                                        luringQuota: event.quota ?? 0,
                                        asyncBooked: event.bookedCountAsync ?? 0,
                                        asyncQuota: event.asyncQuota ?? 0,
                                      },
                                    )}
                                  </p>
                                )
                              : (event.quota ?? null) !== null && (
                                  <p className="text-xs font-semibold text-foreground">
                                    {t("Kuota:")} {event.bookedCount ?? 0}/{event.quota}
                                  </p>
                                )}
                            {(() => {
                              const existingBookingId = selectedDateKey
                                ? myBookingByActivityDate.get(
                                    `${event.activityId}_${selectedDateKey}`,
                                  )
                                : undefined;
                              const today = currentJakartaDateKey();
                              const isPast = Boolean(selectedDateKey && selectedDateKey < today);
                              const daysAhead = selectedDateKey
                                ? Math.round(
                                    (new Date(`${selectedDateKey}T00:00:00Z`).getTime() -
                                      new Date(`${today}T00:00:00Z`).getTime()) /
                                      DAY_MS,
                                  )
                                : 0;
                              const tooFarAhead = daysAhead > SELF_BOOK_WINDOW_DAYS;
                              const nowMs = Date.now();
                              const startsAtMs = new Date(
                                `${event.start.slice(0, 19)}+07:00`,
                              ).getTime();
                              const endsAtMs = new Date(
                                `${event.end.slice(0, 19)}+07:00`,
                              ).getTime();
                              const deadlineHours = resolveFillDeadlineHours(
                                event.fillDeadlineHours,
                              );
                              const tooSoon =
                                event.category === "Bimbingan" &&
                                (event.bimbinganMode === "async"
                                  ? nowMs >= endsAtMs
                                  : !isPast && startsAtMs - nowMs < deadlineHours * 60 * 60 * 1000);

                              if (!currentUserEmail) {
                                return (
                                  <a
                                    href={`/api/auth/google/login?redirect_to=${encodeURIComponent(targetPath)}`}
                                    className={`mt-2 gap-2 ${buttonVariants({ variant: "outline", size: "sm" })}`}
                                  >
                                    <Icons.gmail className="h-4 w-4" />
                                    {t("Login untuk daftar")}
                                  </a>
                                );
                              }

                              if (
                                existingBookingId ||
                                selfBookState[event.id]?.status === "success"
                              ) {
                                return (
                                  <div className="mt-2">
                                    <p className="text-xs font-semibold text-emerald-600">
                                      {selfBookState[event.id]?.message ||
                                        t("Kamu terdaftar untuk sesi ini.")}
                                    </p>
                                    {existingBookingId &&
                                      (selectedDateKey && myProgressDateSet.has(selectedDateKey) ? (
                                        <p className="mt-2 text-xs text-muted-foreground">
                                          {t("Progress sudah dicatat untuk tanggal ini.")}
                                        </p>
                                      ) : (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleCancelBooking(existingBookingId, event.id)
                                          }
                                          disabled={selfBookState[event.id]?.status === "loading"}
                                          className="mt-2 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50 dark:border-red-900 dark:hover:bg-red-950"
                                        >
                                          {selfBookState[event.id]?.status === "loading"
                                            ? t("Membatalkan…")
                                            : t("Batalkan")}
                                        </button>
                                      ))}
                                    {selfBookState[event.id]?.status === "error" && (
                                      <p className="mt-1 text-xs text-red-600">
                                        {selfBookState[event.id]?.message}
                                      </p>
                                    )}
                                  </div>
                                );
                              }

                              if (isPast) {
                                return (
                                  <p className="mt-2 text-xs font-semibold text-muted-foreground">
                                    {t("Tanggal ini sudah lewat.")}
                                  </p>
                                );
                              }

                              if (tooFarAhead) {
                                return (
                                  <p className="mt-2 text-xs font-semibold text-muted-foreground">
                                    {t("Pendaftaran hanya bisa untuk {days} hari ke depan.", {
                                      days: SELF_BOOK_WINDOW_DAYS,
                                    })}
                                  </p>
                                );
                              }

                              if (tooSoon) {
                                return (
                                  <p className="mt-2 text-xs font-semibold text-muted-foreground">
                                    {t("Pendaftaran sudah ditutup.")}
                                  </p>
                                );
                              }

                              if (event.category === "Bimbingan" && !isBimbinganSlotOpen(event)) {
                                return (
                                  <p className="mt-2 text-xs font-semibold text-amber-600">
                                    {t(
                                      "Kuota bimbingan belum diatur dosen pembimbing untuk tanggal ini. Coba lagi nanti atau konfirmasi langsung via WhatsApp.",
                                    )}
                                  </p>
                                );
                              }

                              if (isHybridEvent(event)) {
                                // Open slot here, so both quotas are non-null.
                                const fullByMode: Record<SeatMode, boolean> = {
                                  sync_luring: (event.bookedCountLuring ?? 0) >= (event.quota ?? 0),
                                  async: (event.bookedCountAsync ?? 0) >= (event.asyncQuota ?? 0),
                                };
                                if (fullByMode.sync_luring && fullByMode.async) {
                                  return (
                                    <p className="mt-2 text-xs font-semibold text-red-600">
                                      {t("Kuota penuh")}
                                    </p>
                                  );
                                }
                                // A pick that has since filled up no longer counts.
                                const picked = selfBookSeatMode[event.id];
                                const chosenSeatMode =
                                  picked && !fullByMode[picked] ? picked : undefined;
                                const isLoading = selfBookState[event.id]?.status === "loading";
                                return (
                                  <div className="mt-2">
                                    <fieldset>
                                      <legend className="mb-1 text-xs text-muted-foreground">
                                        {t("Pilih mode bimbingan")}
                                      </legend>
                                      <div className="flex flex-wrap gap-2">
                                        {(["sync_luring", "async"] as const).map((seatMode) => {
                                          const isChosen = chosenSeatMode === seatMode;
                                          return (
                                            <button
                                              key={seatMode}
                                              type="button"
                                              onClick={() =>
                                                setSelfBookSeatMode((current) => ({
                                                  ...current,
                                                  [event.id]: seatMode,
                                                }))
                                              }
                                              disabled={fullByMode[seatMode] || isLoading}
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
                                    <button
                                      type="button"
                                      onClick={() => handleSelfBook(event, chosenSeatMode)}
                                      disabled={!chosenSeatMode || isLoading}
                                      className={`mt-2 ${buttonVariants({ size: "sm" })}`}
                                    >
                                      {isLoading ? t("Mendaftar…") : t("Daftar tanggal ini")}
                                    </button>
                                    {selfBookState[event.id]?.status === "error" && (
                                      <p className="mt-1 text-xs text-red-600">
                                        {selfBookState[event.id]?.message}
                                      </p>
                                    )}
                                  </div>
                                );
                              }

                              if (
                                event.quota !== null &&
                                event.quota !== undefined &&
                                (event.bookedCount ?? 0) >= event.quota
                              ) {
                                return (
                                  <p className="mt-2 text-xs font-semibold text-red-600">
                                    {t("Kuota penuh")}
                                  </p>
                                );
                              }

                              return (
                                <div className="mt-2">
                                  <button
                                    type="button"
                                    onClick={() => handleSelfBook(event)}
                                    disabled={selfBookState[event.id]?.status === "loading"}
                                    className={buttonVariants({ size: "sm" })}
                                  >
                                    {selfBookState[event.id]?.status === "loading"
                                      ? t("Mendaftar…")
                                      : t("Daftar tanggal ini")}
                                  </button>
                                  {selfBookState[event.id]?.status === "error" && (
                                    <p className="mt-1 text-xs text-red-600">
                                      {selfBookState[event.id]?.message}
                                    </p>
                                  )}
                                </div>
                              );
                            })()}
                            {currentUserEmail && !hideDashboardLink && (
                              <Link
                                href="/dashboard-mahasiswa"
                                className="mt-3 inline-block text-xs font-semibold text-primary hover:underline"
                              >
                                {t("Dashboard Mahasiswa →")}
                              </Link>
                            )}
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
                      {t("+ Tambah aktivitas")}
                    </button>
                  ) : (
                    <ActivityFieldsForm
                      values={newActivity}
                      onChange={setNewActivity}
                      error={addError}
                      submitting={addingActivity}
                      submitLabel={t("Simpan kegiatan")}
                      onSubmit={() => handleAddActivity(selectedDateKey)}
                      onCancel={() => {
                        setShowAddForm(false);
                        setAddError("");
                      }}
                      showBimbinganMode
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
                {t("Agenda Bulanan")}
              </p>
              <h2 className="mt-1 font-heading text-xl text-foreground">
                {t("{count} Aktivitas", { count: visibleEvents.length })}
              </h2>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Icons.calendar className="h-5 w-5" />
            </div>
          </div>

          {visibleEvents.length === 0 ? (
            <div className="mt-8 rounded-xl border border-dashed border-border p-6 text-center">
              <p className="text-sm font-medium text-foreground">
                {events.length === 0
                  ? t("Belum ada aktivitas bulan ini")
                  : t("Tidak ada aktivitas yang cocok dengan filter")}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                {events.length === 0
                  ? t("Tambahkan kegiatan melalui dashboard admin atau Google Calendar.")
                  : t("Aktifkan kembali kategori di atas untuk melihat aktivitas lainnya.")}
              </p>
            </div>
          ) : (
            <div className="mt-6">
              <div className="space-y-6">
                {groupedAgenda.map(([dateKey, dateEvents]) => (
                  <section key={dateKey}>
                    <h3 className="mb-2 text-xs font-semibold capitalize text-muted-foreground">
                      {formatAgendaDate(locale, dateKey)}
                    </h3>
                    <div className="space-y-2">
                      {dateEvents.map((event) => {
                        const styles = categoryStyle(event.category, event.bimbinganMode);
                        const content = (
                          <div key={event.id}>
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <p className="font-semibold leading-snug text-foreground">
                                {event.title}
                                {isBimbinganSlotOpen(event) && <QuotaSetBadge />}
                                {conflictsByEventId.has(event.id) && <ConflictBadge />}
                              </p>
                              {event.category && (
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${styles.badge}`}
                                >
                                  {t(event.category)}
                                  {event.category === "Bimbingan" && event.bimbinganMode
                                    ? ` · ${t(BIMBINGAN_MODE_LABELS[event.bimbinganMode])}`
                                    : ""}
                                </span>
                              )}
                            </div>
                            <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                              <Icons.clock className="h-3.5 w-3.5 shrink-0" />
                              {formatTime(locale, t, event)}
                            </p>
                            {event.className && (
                              <p className="mt-1 text-xs text-muted-foreground">
                                {t("Kelas")} {event.className}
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
                  aria-label={t("Navigasi agenda bulanan")}
                >
                  <button
                    type="button"
                    onClick={() => setAgendaPage((page) => Math.max(1, page - 1))}
                    disabled={currentAgendaPage === 1}
                    className={`${buttonVariants({ variant: "outline", size: "icon" })} disabled:pointer-events-none disabled:opacity-40`}
                    aria-label={t("Agenda sebelumnya")}
                  >
                    <Icons.chevronLeft className="h-4 w-4" />
                  </button>
                  <p className="text-xs font-medium text-muted-foreground" aria-live="polite">
                    {t("Halaman {page} dari {total}", {
                      page: currentAgendaPage,
                      total: totalAgendaPages,
                    })}
                  </p>
                  <button
                    type="button"
                    onClick={() => setAgendaPage((page) => Math.min(totalAgendaPages, page + 1))}
                    disabled={currentAgendaPage === totalAgendaPages}
                    className={`${buttonVariants({ variant: "outline", size: "icon" })} disabled:pointer-events-none disabled:opacity-40`}
                    aria-label={t("Agenda berikutnya")}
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
