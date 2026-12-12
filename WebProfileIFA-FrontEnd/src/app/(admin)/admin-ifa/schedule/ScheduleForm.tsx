"use client";

import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";
import Switch from "@/components/form/switch/Switch";
import Alert from "@/components/ui/alert/Alert";
import Button from "@/components/ui/button/Button";
import { useT } from "@/i18n/client";
import {
  DEFAULT_FILL_DEADLINE_HOURS,
  DEFAULT_SESSION_REMINDER_HOURS,
  MAX_FILL_DEADLINE_HOURS,
  MIN_FILL_DEADLINE_HOURS,
  type BimbinganMode as SharedBimbinganMode,
  formatSessionReminderInput,
  parseBimbinganTiming,
  toggleSessionReminderHour,
} from "@/lib/bimbingan-mode";
import {
  Bell,
  Calendar,
  Clock,
  Eye as EyeIcon,
  ListOrdered,
  Mail,
  MapPin,
  Repeat,
  Users,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AdminFormLayout } from "../_shared/AdminFormLayout";
import { AdminPreviewCard } from "../_shared/AdminPreviewCard";
import { AdminTipsCard } from "../_shared/AdminTipsCard";

type Category = "Perkuliahan" | "Praktikum" | "Rapat" | "Bimbingan" | "Seminar TA" | "Lainnya";
type BimbinganMode = "" | SharedBimbinganMode;
type Values = {
  title: string;
  category: Category;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  className: string;
  location: string;
  startDate: string;
  recurrenceWeeks: string;
  order: string;
  published: boolean;
  quota: string;
  asyncQuota: string;
  bimbinganMode: BimbinganMode;
  fillDeadlineHours: string;
  sessionReminderHours: string;
};

const EMPTY: Values = {
  title: "",
  category: "Perkuliahan",
  dayOfWeek: "1",
  startTime: "08:00",
  endTime: "09:40",
  className: "",
  location: "",
  startDate: "2026-08-31",
  recurrenceWeeks: "16",
  order: "0",
  published: true,
  quota: "",
  asyncQuota: "",
  bimbinganMode: "",
  fillDeadlineHours: String(DEFAULT_FILL_DEADLINE_HOURS),
  sessionReminderHours: formatSessionReminderInput(DEFAULT_SESSION_REMINDER_HOURS),
};

export function ScheduleForm({
  id,
  initial,
  exceptionDates: initialExceptionDates,
}: {
  id?: string;
  initial?: Partial<Values>;
  exceptionDates?: string[];
}) {
  const t = useT();
  const router = useRouter();
  const isEdit = Boolean(id);
  const [values, setValues] = useState<Values>({ ...EMPTY, ...initial });
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const [exceptionDates, setExceptionDates] = useState<string[]>(initialExceptionDates ?? []);
  const [newExceptionDate, setNewExceptionDate] = useState("");
  const [exceptionError, setExceptionError] = useState("");
  const [savingException, setSavingException] = useState(false);

  const set = <K extends keyof Values>(key: K, value: Values[K]) =>
    setValues((current) => ({ ...current, [key]: value }));

  const isBimbingan = values.category === "Bimbingan";
  // Room/link only makes sense once a mode says whether there is one at all,
  // and which kind: a physical room (Sync Luring) or a Meet link (Sync
  // Daring) — Async is handled straight through the system, no room/link.
  // Hybrid has a physical Luring room too, so it asks for the same field as
  // Sync Luring.
  const needsLocation =
    isBimbingan &&
    (values.bimbinganMode === "sync_luring" ||
      values.bimbinganMode === "sync_daring" ||
      values.bimbinganMode === "hybrid");
  const isHybrid = isBimbingan && values.bimbinganMode === "hybrid";

  // Whole number >= 0 (rejects empty, negative and fractional input).
  const isValidQuota = (raw: string) => /^\d+$/.test(raw.trim());

  const timingCheck = isBimbingan
    ? parseBimbinganTiming(values.fillDeadlineHours, values.sessionReminderHours)
    : null;
  const deadlineRaw = values.fillDeadlineHours.trim();
  const parsedDeadline = /^\d+$/.test(deadlineRaw) ? Number(deadlineRaw) : Number.NaN;
  const deadlineInvalid =
    isBimbingan &&
    deadlineRaw !== "" &&
    (!Number.isInteger(parsedDeadline) ||
      parsedDeadline < MIN_FILL_DEADLINE_HOURS ||
      parsedDeadline > MAX_FILL_DEADLINE_HOURS);
  const effectiveDeadline =
    !deadlineInvalid && Number.isInteger(parsedDeadline)
      ? parsedDeadline
      : DEFAULT_FILL_DEADLINE_HOURS;
  const reminderRaw = values.sessionReminderHours.trim();
  const reminderInvalid = isBimbingan && Boolean(timingCheck && !timingCheck.ok && reminderRaw !== "");
  const parsedReminders =
    isBimbingan && timingCheck?.ok ? timingCheck.sessionReminderHours : [];
  const quickReminderPresets = [12, 6, 3, 1].filter((h) => h < effectiveDeadline);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");

    // Hybrid opens for booking only once both seat pools are set (0 allowed).
    if (isHybrid && !(isValidQuota(values.quota) && isValidQuota(values.asyncQuota))) {
      setError(
        t("Kuota Sync Luring dan Kuota Async wajib diisi dengan bilangan bulat 0 atau lebih."),
      );
      return;
    }

    if (isBimbingan && timingCheck && !timingCheck.ok) {
      setError(t(timingCheck.errorKey, timingCheck.errorParams));
      return;
    }

    setSubmitting(true);

    // An emptied quota on edit is sent as null so the backend clears it;
    // on create an empty field is simply omitted.
    const quotaPayload =
      isBimbingan && values.bimbinganMode
        ? values.quota.trim()
          ? Number(values.quota)
          : isEdit
            ? null
            : undefined
        : undefined;

    const payload = {
      title: values.title,
      category: values.category,
      dayOfWeek: Number(values.dayOfWeek),
      startTime: values.startTime,
      endTime: values.endTime,
      className: isBimbingan ? undefined : values.className || undefined,
      location: !isBimbingan || needsLocation ? values.location || undefined : undefined,
      startDate: values.startDate,
      recurrenceWeeks: Number(values.recurrenceWeeks),
      order: Number(values.order) || 0,
      published: values.published,
      quota: quotaPayload,
      asyncQuota: isHybrid ? Number(values.asyncQuota) : undefined,
      bimbinganMode: isBimbingan && values.bimbinganMode ? values.bimbinganMode : undefined,
      fillDeadlineHours: isBimbingan && timingCheck?.ok ? timingCheck.fillDeadlineHours : undefined,
      sessionReminderHours:
        isBimbingan && timingCheck?.ok ? timingCheck.sessionReminderHours : undefined,
    };

    try {
      const url = id ? `/api/admin/schedule/${encodeURIComponent(id)}` : "/api/admin/schedule";
      const response = await fetch(url, {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(t(data?.message || "Kegiatan gagal disimpan"));
      }
      router.push("/admin-ifa/schedule");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("Kegiatan gagal disimpan"));
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!id || !window.confirm(t('Hapus kegiatan "{title}"?', { title: values.title }))) return;
    setDeleting(true);
    try {
      const response = await fetch(`/api/admin/schedule/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!response.ok) throw new Error();
      router.push("/admin-ifa/schedule");
      router.refresh();
    } catch {
      setError(t("Kegiatan gagal dihapus."));
      setDeleting(false);
    }
  };

  const handleAddException = async () => {
    if (!id || !newExceptionDate) return;
    setExceptionError("");
    setSavingException(true);
    try {
      const response = await fetch(`/api/admin/schedule/${encodeURIComponent(id)}/exceptions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date: newExceptionDate }),
      });
      if (!response.ok) throw new Error();
      setExceptionDates((current) =>
        current.includes(newExceptionDate) ? current : [...current, newExceptionDate].sort(),
      );
      setNewExceptionDate("");
      router.refresh();
    } catch {
      setExceptionError(t("Tanggal gagal ditambahkan."));
    } finally {
      setSavingException(false);
    }
  };

  const handleRemoveException = async (date: string) => {
    if (!id) return;
    setExceptionError("");
    try {
      const response = await fetch(
        `/api/admin/schedule/${encodeURIComponent(id)}/exceptions/${encodeURIComponent(date)}`,
        { method: "DELETE" },
      );
      if (!response.ok) throw new Error();
      setExceptionDates((current) => current.filter((item) => item !== date));
      router.refresh();
    } catch {
      setExceptionError(t("Tanggal gagal dihapus."));
    }
  };

  const dayLabels: Record<string, string> = {
    "1": t("Senin"),
    "2": t("Selasa"),
    "3": t("Rabu"),
    "4": t("Kamis"),
    "5": t("Jumat"),
    "6": t("Sabtu"),
    "7": t("Minggu"),
  };

  return (
    <AdminFormLayout
      form={
        <form
          onSubmit={handleSubmit}
          className="flex w-full flex-col gap-5 rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/3"
        >
          <div className="flex items-center gap-3 border-b border-gray-100 pb-4 dark:border-gray-800">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
              <Calendar className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-semibold text-gray-800 dark:text-white/90">
                {t("Informasi kegiatan")}
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {t("Lengkapi detail kegiatan rutin yang akan ditambahkan ke dalam jadwal.")}
              </p>
            </div>
          </div>

          <div>
            <Label htmlFor="title">{t("Nama mata kuliah / kegiatan")}</Label>
            <Input
              id="title"
              value={values.title}
              onChange={(event) => set("title", event.target.value)}
              required
            />
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <Label htmlFor="category">{t("Kategori")}</Label>
              <select
                id="category"
                value={values.category}
                onChange={(event) => set("category", event.target.value as Category)}
                className="h-11 w-full rounded-lg border border-gray-300 bg-transparent px-4 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
              >
                <option value="Perkuliahan">{t("Perkuliahan")}</option>
                <option value="Praktikum">{t("Praktikum")}</option>
                <option value="Rapat">{t("Rapat")}</option>
                <option value="Bimbingan">{t("Bimbingan")}</option>
                <option value="Seminar TA">{t("Seminar TA")}</option>
                <option value="Lainnya">{t("Lainnya")}</option>
              </select>
            </div>
            <div>
              <Label htmlFor="dayOfWeek">{t("Hari")}</Label>
              <select
                id="dayOfWeek"
                value={values.dayOfWeek}
                onChange={(event) => set("dayOfWeek", event.target.value)}
                className="h-11 w-full rounded-lg border border-gray-300 bg-transparent px-4 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
              >
                <option value="1">{t("Senin")}</option>
                <option value="2">{t("Selasa")}</option>
                <option value="3">{t("Rabu")}</option>
                <option value="4">{t("Kamis")}</option>
                <option value="5">{t("Jumat")}</option>
                <option value="6">{t("Sabtu")}</option>
                <option value="7">{t("Minggu")}</option>
              </select>
            </div>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <Label htmlFor="startTime">{t("Waktu mulai")}</Label>
              <Input
                id="startTime"
                type="time"
                value={values.startTime}
                onChange={(event) => set("startTime", event.target.value)}
                required
              />
            </div>
            <div>
              <Label htmlFor="endTime">{t("Waktu selesai")}</Label>
              <Input
                id="endTime"
                type="time"
                value={values.endTime}
                onChange={(event) => set("endTime", event.target.value)}
                required
              />
            </div>
          </div>
          {isBimbingan ? (
            <div>
              <Label htmlFor="bimbinganMode">{t("Mode bimbingan")}</Label>
              <select
                id="bimbinganMode"
                value={values.bimbinganMode}
                onChange={(event) => {
                  // Room/link belongs to a specific mode — dropping it whenever
                  // the mode changes keeps a stale room from surviving a switch
                  // to Async or the other sync mode.
                  const nextMode = event.target.value as BimbinganMode;
                  set("bimbinganMode", nextMode);
                  set("location", "");
                  // Async seats only exist on hybrid; don't carry a stale value.
                  if (nextMode !== "hybrid") set("asyncQuota", "");
                }}
                className="h-11 w-full rounded-lg border border-gray-300 bg-transparent px-4 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
              >
                <option value="">{t("— Pilih mode bimbingan —")}</option>
                <option value="async">{t("Asynchronous")}</option>
                <option value="sync_luring">{t("Sync Luring")}</option>
                <option value="sync_daring">{t("Sync Daring")}</option>
                <option value="hybrid">{t("Hybrid (Sync Luring + Async)")}</option>
              </select>
              <p className="mt-1.5 text-xs text-gray-500 dark:text-gray-400">
                {t("Bimbingan async dapat dilakukan minimal 1-2 x bimbingan luring.")}
              </p>
              {isHybrid && (
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                  {t("Mahasiswa memilih Sync Luring atau Async saat mendaftar.")}
                </p>
              )}
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <Label htmlFor="className">{t("Kelas (opsional)")}</Label>
                <Input
                  id="className"
                  value={values.className}
                  onChange={(event) => set("className", event.target.value)}
                  placeholder={t("Contoh: RA")}
                />
              </div>
              <div>
                <Label htmlFor="location">{t("Ruangan (opsional)")}</Label>
                <Input
                  id="location"
                  value={values.location}
                  onChange={(event) => set("location", event.target.value)}
                  placeholder={t("Contoh: GK2 206")}
                />
              </div>
            </div>
          )}

          {needsLocation && (
            <div>
              <Label htmlFor="location">
                {values.bimbinganMode === "sync_daring" ? t("Link Google Meet") : t("Ruangan")}
              </Label>
              <Input
                id="location"
                value={values.location}
                onChange={(event) => set("location", event.target.value)}
                placeholder={
                  values.bimbinganMode === "sync_daring"
                    ? t("Contoh: https://meet.google.com/xxx-xxxx-xxx")
                    : t("Contoh: GK2 206")
                }
              />
            </div>
          )}

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <Label htmlFor="startDate">{t("Mulai pekan tanggal")}</Label>
              <Input
                id="startDate"
                type="date"
                value={values.startDate}
                onChange={(event) => set("startDate", event.target.value)}
                required
              />
            </div>
            <div>
              <Label htmlFor="recurrenceWeeks">{t("Jumlah minggu")}</Label>
              <Input
                id="recurrenceWeeks"
                type="number"
                min="1"
                max="52"
                value={values.recurrenceWeeks}
                onChange={(event) => set("recurrenceWeeks", event.target.value)}
                required
                hint={t("Setiap kegiatan awal dibuat selama 16 minggu.")}
              />
            </div>
          </div>
          <div
            className={
              isHybrid
                ? "grid gap-5 sm:grid-cols-3"
                : isBimbingan
                  ? "grid gap-5 sm:grid-cols-2"
                  : "grid gap-5"
            }
          >
            <div>
              <Label htmlFor="order">{t("Urutan tampilan")}</Label>
              <Input
                id="order"
                type="number"
                value={values.order}
                onChange={(event) => set("order", event.target.value)}
              />
            </div>
            {isBimbingan && (
              <div>
                <Label htmlFor="quota">
                  {isHybrid ? t("Kuota Sync Luring") : t("Kuota bimbingan (opsional)")}
                </Label>
                <Input
                  id="quota"
                  type="number"
                  min="0"
                  step={1}
                  disabled={!values.bimbinganMode}
                  value={values.quota}
                  onChange={(event) => set("quota", event.target.value)}
                  hint={
                    !values.bimbinganMode
                      ? t("Pilih mode bimbingan dahulu.")
                      : isHybrid
                        ? t("Jumlah kursi bimbingan luring per sesi. Wajib diisi.")
                        : t("Kosongkan untuk tanpa batas. Berlaku sebagai kuota mingguan default.")
                  }
                />
              </div>
            )}
            {isHybrid && (
              <div>
                <Label htmlFor="asyncQuota">{t("Kuota Async")}</Label>
                <Input
                  id="asyncQuota"
                  type="number"
                  min="0"
                  step={1}
                  value={values.asyncQuota}
                  onChange={(event) => set("asyncQuota", event.target.value)}
                  hint={t("Jumlah kursi bimbingan async per sesi. Wajib diisi.")}
                />
              </div>
            )}
          </div>

          {isBimbingan && (
            <div className="flex flex-col gap-4 rounded-xl border border-gray-200 bg-gray-50/60 p-4 dark:border-gray-800 dark:bg-gray-900/40">
              <div>
                <h3 className="text-sm font-semibold text-gray-800 dark:text-white/90">
                  {t("Batas isi riwayat & penyesuaian email")}
                </h3>
                <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                  {t(
                    "Saat jadwal dibuat, email jadwal tersedia langsung dikirim beserta tenggat isi riwayat. Email reminder hanya dikirim ke mahasiswa yang sudah mengisi riwayat.",
                  )}
                </p>
              </div>
              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <Label htmlFor="fillDeadlineHours">
                    {t("Batas isi riwayat (jam sebelum jadwal)")}
                  </Label>
                  <Input
                    id="fillDeadlineHours"
                    type="number"
                    min={String(MIN_FILL_DEADLINE_HOURS)}
                    max={String(MAX_FILL_DEADLINE_HOURS)}
                    step={1}
                    value={values.fillDeadlineHours}
                    error={deadlineInvalid}
                    onChange={(event) => set("fillDeadlineHours", event.target.value)}
                    hint={
                      deadlineInvalid
                        ? t(
                            "Batas isi riwayat harus bilangan bulat antara 1 sampai 168 jam sebelum jadwal.",
                          )
                        : t(
                            "Rentang 1–168 jam (default 24 jam). Jika lewat batas ini mahasiswa belum mengisi riwayat, jadwal otomatis dibatalkan.",
                          )
                    }
                  />
                </div>
                <div>
                  <Label htmlFor="sessionReminderHours">
                    {t("Email reminder jadwal (jam sebelum, bisa >1x)")}
                  </Label>
                  <Input
                    id="sessionReminderHours"
                    type="text"
                    placeholder={t("Contoh: 12, 3, 1 (kosong = tanpa reminder)")}
                    value={values.sessionReminderHours}
                    error={reminderInvalid}
                    onChange={(event) => set("sessionReminderHours", event.target.value)}
                    hint={
                      reminderInvalid && timingCheck && !timingCheck.ok
                        ? t(timingCheck.errorKey, timingCheck.errorParams)
                        : parsedReminders.length > 0
                          ? t(
                              "Dikirim ke mahasiswa yang sudah isi riwayat pada {list} sebelum jadwal dimulai.",
                              {
                                list: parsedReminders.map((hours) => `H-${hours}j`).join(", "),
                              },
                            )
                          : effectiveDeadline === 1
                            ? t(
                                "Batas isi riwayat 1 jam tidak menyisakan jeda jam penuh sebelum batas untuk reminder.",
                              )
                            : t(
                                "Kosongkan jika tidak perlu reminder, atau isi beberapa jam dipisah koma (harus lebih kecil dari {hours} jam).",
                                { hours: effectiveDeadline },
                              )
                    }
                  />
                  {quickReminderPresets.length > 0 && (
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      {quickReminderPresets.map((preset) => {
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
                            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                              active
                                ? "border-brand-500 bg-brand-50 text-brand-700 dark:border-brand-400 dark:bg-brand-500/15 dark:text-brand-300"
                                : "border-gray-300 bg-white text-gray-600 hover:bg-gray-100 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300 dark:hover:bg-white/5"
                            }`}
                          >
                            {active
                              ? t("✓ H-{hours}j", { hours: preset })
                              : t("+ H-{hours}j", { hours: preset })}
                          </button>
                        );
                      })}
                      {reminderRaw !== "" && (
                        <button
                          type="button"
                          onClick={() => set("sessionReminderHours", "")}
                          className="rounded-full border border-gray-200 px-2 py-0.5 text-[11px] text-gray-500 hover:bg-gray-100 dark:border-gray-700 dark:text-gray-400 dark:hover:bg-white/5"
                        >
                          {t("Kosongkan")}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
              <p className="text-xs leading-relaxed text-gray-600 dark:text-gray-300">
                {t(
                  "Email jadwal tersedia dan email pembatalan otomatis langsung menyesuaikan batas {hours} jam ini. Reminder hanya dikirim jika mahasiswa sudah mengisi riwayat sebelum batas tersebut.",
                  { hours: effectiveDeadline },
                )}
              </p>
            </div>
          )}

          <Switch
            key={isEdit ? id : "new"}
            label={values.published ? t("Ditampilkan di kalender") : t("Disembunyikan")}
            defaultChecked={values.published}
            onChange={(checked) => set("published", checked)}
          />

          {isEdit && (
            <div className="flex flex-col gap-3 rounded-xl border border-gray-200 p-4 dark:border-gray-800">
              <div>
                <Label>{t("Tanggal dikecualikan")}</Label>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  {t(
                    "Kegiatan tidak akan muncul di kalender pada tanggal-tanggal ini, meski jatuh pada hari yang berulang.",
                  )}
                </p>
              </div>

              {exceptionDates.length > 0 && (
                <ul className="flex flex-wrap gap-2">
                  {exceptionDates.map((date) => (
                    <li
                      key={date}
                      className="flex items-center gap-2 rounded-full border border-gray-300 bg-gray-50 px-3 py-1 text-xs text-gray-700 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300"
                    >
                      {date}
                      <button
                        type="button"
                        onClick={() => handleRemoveException(date)}
                        className="font-semibold text-red-600 hover:text-red-700"
                        aria-label={t("Hapus pengecualian tanggal {date}", { date })}
                      >
                        ×
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <Input
                    type="date"
                    value={newExceptionDate}
                    onChange={(event) => setNewExceptionDate(event.target.value)}
                  />
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  loading={savingException}
                  onClick={handleAddException}
                >
                  {t("Tambah")}
                </Button>
              </div>
              {exceptionError && <p className="text-xs text-red-600">{exceptionError}</p>}
            </div>
          )}

          {error && <Alert variant="error" title={t("Gagal menyimpan")} message={error} />}

          <div className="flex items-center justify-between gap-3">
            <div className="flex gap-3">
              <Button type="submit" size="sm" loading={submitting}>
                {isEdit ? t("Simpan perubahan") : t("Tambah kegiatan")}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => router.push("/admin-ifa/schedule")}
              >
                {t("Batal")}
              </Button>
            </div>
            {isEdit && (
              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={handleDelete}
                loading={deleting}
              >
                {t("Hapus")}
              </Button>
            )}
          </div>
        </form>
      }
      aside={
        <>
          <AdminTipsCard
            title={t("Tips pengisian")}
            items={[
              { text: t("Gunakan nama mata kuliah/kegiatan yang jelas dan mudah dikenali.") },
              { text: t("Pilih kategori dan hari yang sesuai.") },
              { text: t("Pastikan waktu mulai dan selesai sudah benar.") },
              { text: t("Kelas dan ruangan bersifat opsional, isi jika tersedia.") },
              {
                text: t(
                  "Jumlah minggu akan menentukan berapa lama kegiatan ini ditampilkan di kalender.",
                ),
              },
              {
                text: t(
                  "Untuk Bimbingan, batas isi riwayat (1–168 jam) dan email reminder (< batas isi, bisa >1x) mengatur notifikasi mahasiswa yang sudah isi riwayat.",
                ),
              },
            ]}
          />
          <AdminPreviewCard
            title={t("Preview ringkas")}
            description={t("Berikut adalah gambaran kegiatan yang akan dibuat.")}
            rows={[
              { icon: Calendar, label: t("Nama kegiatan"), value: values.title },
              { icon: ListOrdered, label: t("Kategori"), value: t(values.category) },
              { icon: Calendar, label: t("Hari"), value: dayLabels[values.dayOfWeek] },
              {
                icon: Clock,
                label: t("Waktu"),
                value:
                  values.startTime && values.endTime
                    ? `${values.startTime} – ${values.endTime}`
                    : "",
              },
              { icon: Users, label: t("Kelas"), value: values.className },
              { icon: MapPin, label: t("Ruangan"), value: values.location },
              { icon: Calendar, label: t("Mulai pekan"), value: values.startDate },
              {
                icon: Repeat,
                label: t("Jumlah minggu"),
                value: values.recurrenceWeeks ? `${values.recurrenceWeeks} minggu` : "",
              },
              { icon: ListOrdered, label: t("Urutan tampilan"), value: values.order },
              ...(isBimbingan
                ? [
                    ...(values.bimbinganMode
                      ? [
                          {
                            icon: Users,
                            label: t("Kuota"),
                            value: isHybrid
                              ? t("Luring {luring} · Async {asyncSeats}", {
                                  luring: values.quota.trim() || "-",
                                  asyncSeats: values.asyncQuota.trim() || "-",
                                })
                              : values.quota,
                          },
                        ]
                      : []),
                    {
                      icon: Bell,
                      label: t("Batas isi riwayat"),
                      value: t("H-{hours} jam sebelum jadwal", { hours: effectiveDeadline }),
                    },
                    {
                      icon: Mail,
                      label: t("Email reminder"),
                      value:
                        parsedReminders.length > 0
                          ? parsedReminders.map((hours) => `H-${hours}j`).join(", ")
                          : t("Tanpa reminder"),
                    },
                  ]
                : []),
              {
                icon: EyeIcon,
                label: t("Ditampilkan di kalender"),
                value: values.published ? t("Ya") : t("Tidak"),
              },
            ]}
          />
        </>
      }
    />
  );
}
