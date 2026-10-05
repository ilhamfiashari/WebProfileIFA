"use client";

import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";
import Alert from "@/components/ui/alert/Alert";
import Button from "@/components/ui/button/Button";
import { useLocale, useT } from "@/i18n/client";
import { intlTag } from "@/i18n/config";
import type { AdminAnnouncement } from "@/lib/adminApi";
import { RichText } from "@/lib/rich-text";
import {
  Bold,
  CalendarClock,
  Italic,
  Link2,
  List,
  ListOrdered,
  Mail,
  Send,
  Users,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";

type StudentOption = { id: string; nim: string; name: string | null; hasEmail: boolean };
type ScheduleEntry = { studentId: string; date: string; startTime: string; endTime: string };

const MAX_TITLE = 150;
const MAX_BODY = 5000;

const CARD = "rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3";

function todayInJakarta() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
}

export function AnnouncementWorkspace({
  students,
  schedule,
  recent,
}: {
  students: StudentOption[];
  schedule: ScheduleEntry[];
  recent: AdminAnnouncement[];
}) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [urgent, setUrgent] = useState(false);
  const [audience, setAudience] = useState<"all" | "selected" | "schedule">("all");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState("");
  const [scheduleDate, setScheduleDate] = useState(todayInJakarta());
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [sentNotice, setSentNotice] = useState("");
  const [fullPreview, setFullPreview] = useState(false);

  const studentById = useMemo(() => new Map(students.map((s) => [s.id, s])), [students]);
  // Only active students with an active session that day — a booking for a
  // student who has since finished or left shouldn't silently get an email.
  const scheduledOnDate = useMemo(() => {
    const seen = new Set<string>();
    return schedule
      .filter((entry) => entry.date === scheduleDate && studentById.has(entry.studentId))
      .filter((entry) => (seen.has(entry.studentId) ? false : (seen.add(entry.studentId), true)))
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
  }, [schedule, scheduleDate, studentById]);
  const scheduledStudentIds = useMemo(
    () => scheduledOnDate.map((entry) => entry.studentId),
    [scheduledOnDate],
  );

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return students;
    return students.filter(
      (student) =>
        student.nim.toLowerCase().includes(term) ||
        (student.name ?? "").toLowerCase().includes(term),
    );
  }, [students, search]);

  const recipientCount =
    audience === "all"
      ? students.length
      : audience === "schedule"
        ? scheduledStudentIds.length
        : selected.size;
  const ready = Boolean(title.trim() && body.trim() && recipientCount > 0);

  const toggle = (id: string) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const selectVisible = () =>
    setSelected((current) => new Set([...current, ...visible.map((student) => student.id)]));

  // --- Formatting toolbar: edits the textarea's text with the same small
  // Markdown subset the email and dashboard render.
  const edit = (change: (text: string, start: number, end: number) => [string, number, number]) => {
    const el = bodyRef.current;
    if (!el) return;
    const [next, start, end] = change(body, el.selectionStart, el.selectionEnd);
    if (next.length > MAX_BODY) return;
    setBody(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start, end);
    });
  };

  const wrap = (marker: string, placeholder: string) =>
    edit((text, start, end) => {
      const chosen = text.slice(start, end) || placeholder;
      const next = `${text.slice(0, start)}${marker}${chosen}${marker}${text.slice(end)}`;
      return [next, start + marker.length, start + marker.length + chosen.length];
    });

  const prefixLines = (numbered: boolean) =>
    edit((text, start, end) => {
      const lineStart = text.lastIndexOf("\n", start - 1) + 1;
      const nextBreak = text.indexOf("\n", end);
      const lineEnd = nextBreak === -1 ? text.length : nextBreak;
      const lines = text.slice(lineStart, lineEnd).split("\n");
      let number = 0;
      const marked = lines.map((line) => {
        const plain = line.replace(/^(-|\d+[.)])\s+/, "");
        if (!plain.trim()) return line; // blank lines stay blank
        number += 1;
        return numbered ? `${number}. ${plain}` : `- ${plain}`;
      });
      const block = marked.join("\n");
      return [
        `${text.slice(0, lineStart)}${block}${text.slice(lineEnd)}`,
        lineStart,
        lineStart + block.length,
      ];
    });

  const insertLink = () => {
    const url = window.prompt(t("Alamat tautan (https://…)"), "https://")?.trim();
    if (!url) return;
    if (!/^https?:\/\/[^\s)]+$/i.test(url)) {
      setError(t("Tautan harus diawali http:// atau https:// dan tanpa spasi."));
      return;
    }
    edit((text, start, end) => {
      const label = text.slice(start, end) || t("teks tautan");
      const link = `[${label}](${url})`;
      return [`${text.slice(0, start)}${link}${text.slice(end)}`, start, start + link.length];
    });
  };

  const send = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setSentNotice("");
    if (recipientCount === 0) {
      setError(t("Pilih minimal satu mahasiswa."));
      return;
    }
    const label =
      audience === "all"
        ? t("semua mahasiswa bimbingan aktif")
        : audience === "schedule"
          ? t("mahasiswa dengan jadwal bimbingan {date}", { date: formatDate(scheduleDate) })
          : t("mahasiswa terpilih");
    if (
      !window.confirm(
        t(
          'Kirim pengumuman "{title}" ke {count} mahasiswa ({label}) lewat email?\n\nPengumuman yang sudah dikirim tidak bisa ditarik dari email.',
          { title: title.trim(), count: recipientCount, label },
        ),
      )
    ) {
      return;
    }

    setSending(true);
    try {
      const res = await fetch("/api/admin/announcements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          body,
          urgent,
          // "schedule" is a frontend-only convenience — the backend only
          // knows "all" or "selected" + studentIds.
          audience: audience === "all" ? "all" : "selected",
          ...(audience === "selected" && { studentIds: [...selected] }),
          ...(audience === "schedule" && { studentIds: scheduledStudentIds }),
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        const message = Array.isArray(data?.message) ? data.message.join(" ") : data?.message;
        throw new Error(message || t("Gagal mengirim pengumuman."));
      }
      setTitle("");
      setBody("");
      setUrgent(false);
      setSelected(new Set());
      setSentNotice(
        t(
          "Pengumuman sedang dikirim ke {count} mahasiswa. Status pengiriman ada di riwayat di bawah.",
          { count: recipientCount },
        ),
      );
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Gagal mengirim pengumuman."));
    } finally {
      setSending(false);
    }
  };

  const subjectTitle = title.trim() || t("Judul pengumuman");
  const subject = urgent
    ? t("[PENTING] Pengumuman: {title}", { title: subjectTitle })
    : t("Pengumuman: {title}", { title: subjectTitle });

  const formatDate = (value: string) =>
    new Intl.DateTimeFormat(intlTag(locale), {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "Asia/Jakarta",
    }).format(new Date(value));

  const toolbarButton =
    "flex h-8 w-8 items-center justify-center rounded-md text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-white/10";

  const tips = [
    t("Gunakan judul yang singkat dan jelas."),
    t("Sertakan waktu, tempat, atau agenda jika ada."),
    t("Gunakan tanda penting hanya jika mendesak."),
    t("Cek kembali isi pengumuman sebelum dikirim."),
  ];

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
      <form onSubmit={send} className={`${CARD} flex flex-col gap-5 p-6`}>
        <h2 className="text-lg font-semibold text-gray-800 dark:text-white/90">
          {t("Buat pengumuman")}
        </h2>

        {error && <Alert variant="error" title={t("Gagal")} message={error} />}
        {sentNotice && <Alert variant="success" title={t("Terkirim")} message={sentNotice} />}

        <div>
          <Label htmlFor="announcement-title">{t("Judul")}</Label>
          <Input
            id="announcement-title"
            value={title}
            onChange={(e) => setTitle(e.target.value.slice(0, MAX_TITLE))}
            placeholder={t("Contoh: Bimbingan hari Jumat dipindah ke Kamis")}
            required
          />
        </div>

        <div>
          <Label htmlFor="announcement-body">{t("Isi pengumuman")}</Label>
          <div className="rounded-lg border border-gray-300 focus-within:border-brand-300 focus-within:ring-3 focus-within:ring-brand-500/10 dark:border-gray-700">
            <div className="flex flex-wrap items-center gap-0.5 border-b border-gray-200 px-2 py-1.5 dark:border-gray-700">
              <button
                type="button"
                className={toolbarButton}
                title={t("Tebal")}
                aria-label={t("Tebal")}
                onClick={() => wrap("**", t("teks tebal"))}
              >
                <Bold className="h-4 w-4" />
              </button>
              <button
                type="button"
                className={toolbarButton}
                title={t("Miring")}
                aria-label={t("Miring")}
                onClick={() => wrap("*", t("teks miring"))}
              >
                <Italic className="h-4 w-4" />
              </button>
              <span className="mx-1 h-5 w-px bg-gray-200 dark:bg-gray-700" />
              <button
                type="button"
                className={toolbarButton}
                title={t("Daftar poin")}
                aria-label={t("Daftar poin")}
                onClick={() => prefixLines(false)}
              >
                <List className="h-4 w-4" />
              </button>
              <button
                type="button"
                className={toolbarButton}
                title={t("Daftar nomor")}
                aria-label={t("Daftar nomor")}
                onClick={() => prefixLines(true)}
              >
                <ListOrdered className="h-4 w-4" />
              </button>
              <span className="mx-1 h-5 w-px bg-gray-200 dark:bg-gray-700" />
              <button
                type="button"
                className={toolbarButton}
                title={t("Sisipkan tautan")}
                aria-label={t("Sisipkan tautan")}
                onClick={insertLink}
              >
                <Link2 className="h-4 w-4" />
              </button>
            </div>
            <textarea
              id="announcement-body"
              ref={bodyRef}
              rows={9}
              value={body}
              onChange={(e) => setBody(e.target.value.slice(0, MAX_BODY))}
              placeholder={t(
                "Tulis informasi untuk mahasiswa. Tiap baris menjadi satu paragraf di email.",
              )}
              className="block w-full resize-y rounded-b-lg bg-transparent px-4 py-3 text-sm text-gray-800 focus:outline-hidden dark:text-white/90"
            />
          </div>
          <p className="mt-1.5 text-right text-xs text-gray-500 dark:text-gray-400">
            {t("{count}/{max} karakter", { count: body.length, max: MAX_BODY })}
          </p>
        </div>

        <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-gray-200 p-3 dark:border-gray-700">
          <input
            type="checkbox"
            checked={urgent}
            onChange={(e) => setUrgent(e.target.checked)}
            className="mt-1 h-4 w-4"
          />
          <span>
            <span className="block text-sm font-medium text-gray-800 dark:text-white/90">
              {t("Tandai penting (urgent)")}
            </span>
            <span className="block text-xs text-gray-500 dark:text-gray-400">
              {t(
                "Subjek email diawali [PENTING] dan dikirim juga ke mahasiswa yang menonaktifkan notifikasi email di pengaturan mereka.",
              )}
            </span>
          </span>
        </label>

        <fieldset className="flex flex-col gap-3">
          <legend className="mb-1 text-sm font-medium text-gray-700 dark:text-gray-400">
            {t("Penerima")}
          </legend>
          <div className="flex flex-col gap-2">
            {(
              [
                ["all", t("Semua mahasiswa bimbingan aktif ({count})", { count: students.length })],
                ["schedule", t("Mahasiswa dengan jadwal bimbingan pada tanggal tertentu")],
                ["selected", t("Pilih mahasiswa tertentu")],
              ] as const
            ).map(([value, label]) => (
              <label
                key={value}
                className={`flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 text-sm ${
                  audience === value
                    ? "border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300"
                    : "border-gray-200 text-gray-700 dark:border-gray-700 dark:text-gray-300"
                }`}
              >
                <input
                  type="radio"
                  name="audience"
                  checked={audience === value}
                  onChange={() => setAudience(value)}
                />
                {label}
              </label>
            ))}
          </div>

          {audience === "schedule" && (
            <div className="flex flex-col gap-3 rounded-lg border border-gray-200 p-3 dark:border-gray-700">
              <label className="flex items-center gap-3 text-sm">
                <span className="shrink-0 font-medium text-gray-700 dark:text-gray-300">
                  {t("Tanggal bimbingan")}
                </span>
                <Input
                  type="date"
                  value={scheduleDate}
                  onChange={(e) => setScheduleDate(e.target.value)}
                  className="max-w-56"
                />
              </label>
              <ul className="max-h-64 divide-y divide-gray-100 overflow-y-auto dark:divide-gray-800">
                {scheduledOnDate.length === 0 && (
                  <li className="py-3 text-sm text-gray-500">
                    {t("Tidak ada mahasiswa dengan jadwal bimbingan pada tanggal ini.")}
                  </li>
                )}
                {scheduledOnDate.map((entry) => {
                  const student = studentById.get(entry.studentId);
                  if (!student) return null;
                  return (
                    <li key={entry.studentId} className="flex items-center gap-3 py-2 text-sm">
                      <CalendarClock className="h-4 w-4 shrink-0 text-gray-400" />
                      <span className="min-w-0 flex-1 truncate text-gray-800 dark:text-white/90">
                        {student.name || t("(tanpa nama)")}{" "}
                        <span className="text-gray-500">· {student.nim}</span>
                      </span>
                      <span className="shrink-0 text-xs text-gray-400">
                        {entry.startTime}–{entry.endTime}
                      </span>
                      {!student.hasEmail && (
                        <span className="shrink-0 text-xs text-warning-600">
                          {t("belum ada email")}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {audience === "selected" && (
            <div className="flex flex-col gap-3 rounded-lg border border-gray-200 p-3 dark:border-gray-700">
              <div className="flex flex-wrap items-center gap-2">
                <div className="min-w-48 flex-1">
                  <Input
                    placeholder={t("Cari nama atau NIM…")}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
                <Button type="button" size="sm" variant="outline" onClick={selectVisible}>
                  {t("Pilih semua yang tampil")}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setSelected(new Set())}
                >
                  {t("Kosongkan")}
                </Button>
              </div>
              <ul className="max-h-64 divide-y divide-gray-100 overflow-y-auto dark:divide-gray-800">
                {visible.length === 0 && (
                  <li className="py-3 text-sm text-gray-500">
                    {t("Tidak ada mahasiswa yang cocok.")}
                  </li>
                )}
                {visible.map((student) => (
                  <li key={student.id}>
                    <label className="flex cursor-pointer items-center gap-3 py-2 text-sm">
                      <input
                        type="checkbox"
                        checked={selected.has(student.id)}
                        onChange={() => toggle(student.id)}
                        className="h-4 w-4"
                      />
                      <span className="min-w-0 flex-1 truncate text-gray-800 dark:text-white/90">
                        {student.name || t("(tanpa nama)")}{" "}
                        <span className="text-gray-500">· {student.nim}</span>
                      </span>
                      {!student.hasEmail && (
                        <span className="text-xs text-warning-600">{t("belum ada email")}</span>
                      )}
                    </label>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="text-sm text-gray-500 dark:text-gray-400">
            {t("Akan dikirim ke {count} mahasiswa.", { count: recipientCount })}
          </p>
        </fieldset>

        <div>
          <Button
            type="submit"
            size="md"
            className="w-full sm:w-auto"
            loading={sending}
            disabled={!ready}
            startIcon={<Send className="h-4 w-4" />}
          >
            {t("Kirim pengumuman")}
          </Button>
        </div>
      </form>

      <aside className="flex flex-col gap-4">
        <section className={CARD}>
          <h3 className="mb-3 font-semibold text-gray-800 dark:text-white/90">
            {t("Ringkasan Pengiriman")}
          </h3>
          <dl className="divide-y divide-gray-100 text-sm dark:divide-gray-800">
            <div className="flex items-center justify-between gap-3 py-2.5">
              <dt className="flex items-center gap-2 text-gray-500 dark:text-gray-400">
                <Users className="h-4 w-4" />
                {t("Jumlah penerima")}
              </dt>
              <dd className="font-medium text-gray-800 dark:text-white/90">
                {t("{count} mahasiswa", { count: recipientCount })}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 py-2.5">
              <dt className="flex items-center gap-2 text-gray-500 dark:text-gray-400">
                <Mail className="h-4 w-4" />
                {t("Kanal pengiriman")}
              </dt>
              <dd className="font-medium text-gray-800 dark:text-white/90">
                {t("Email + Notifikasi")}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 py-2.5">
              <dt className="text-gray-500 dark:text-gray-400">{t("Status")}</dt>
              <dd>
                <span
                  className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                    sending
                      ? "bg-warning-50 text-warning-600 dark:bg-warning-500/15 dark:text-warning-400"
                      : ready
                        ? "bg-success-50 text-success-600 dark:bg-success-500/15 dark:text-success-400"
                        : "bg-gray-100 text-gray-500 dark:bg-white/10 dark:text-gray-400"
                  }`}
                >
                  {sending ? t("Mengirim…") : ready ? t("Siap dikirim") : t("Belum lengkap")}
                </span>
              </dd>
            </div>
          </dl>
        </section>

        <section className={CARD}>
          <h3 className="mb-3 font-semibold text-gray-800 dark:text-white/90">
            {t("Preview Email")}
          </h3>
          <div className="rounded-lg border border-gray-200 text-sm dark:border-gray-700">
            <dl className="space-y-0.5 border-b border-gray-200 px-3 py-2 text-xs dark:border-gray-700">
              <div className="flex gap-2">
                <dt className="w-14 shrink-0 text-gray-500">{t("Dari")}</dt>
                <dd className="text-gray-800 dark:text-white/90">Ilham Firman Ashari</dd>
              </div>
              <div className="flex gap-2">
                <dt className="w-14 shrink-0 text-gray-500">{t("Kepada")}</dt>
                <dd className="text-gray-800 dark:text-white/90">{t("Mahasiswa bimbingan")}</dd>
              </div>
              <div className="flex gap-2">
                <dt className="w-14 shrink-0 text-gray-500">{t("Subjek")}</dt>
                <dd className="min-w-0 break-words font-medium text-gray-800 dark:text-white/90">
                  {subject}
                </dd>
              </div>
            </dl>
            <div
              className={`space-y-2 px-3 py-3 text-gray-700 dark:text-gray-300 ${
                fullPreview ? "" : "max-h-48 overflow-hidden"
              }`}
            >
              <p>{t("Halo {name},", { name: t("Nama Mahasiswa") })}</p>
              {urgent && (
                <p className="font-semibold">{t("Pengumuman penting dari dosen pembimbing.")}</p>
              )}
              {body.trim() ? (
                <RichText text={body} />
              ) : (
                <p className="text-gray-400">{t("Isi pengumuman akan tampil di sini.")}</p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setFullPreview((value) => !value)}
            className="mt-3 text-sm font-medium text-brand-600 hover:underline dark:text-brand-400"
          >
            {fullPreview ? t("Ciutkan tampilan") : t("Lihat tampilan penuh")}
          </button>
        </section>

        <section className={CARD}>
          <h3 className="mb-3 font-semibold text-gray-800 dark:text-white/90">
            {t("Tips Pengumuman")}
          </h3>
          <ol className="space-y-2.5 text-sm text-gray-600 dark:text-gray-300">
            {tips.map((tip, i) => (
              <li key={tip} className="flex items-start gap-3">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-semibold text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
                  {i + 1}
                </span>
                {tip}
              </li>
            ))}
          </ol>
        </section>

        <section className={CARD}>
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="font-semibold text-gray-800 dark:text-white/90">
              {t("Riwayat Terkini")}
            </h3>
            <a
              href="#riwayat-pengumuman"
              className="text-sm font-medium text-brand-600 hover:underline dark:text-brand-400"
            >
              {t("Lihat semua")}
            </a>
          </div>
          {recent.length === 0 ? (
            <p className="text-sm text-gray-500">{t("Belum ada pengumuman.")}</p>
          ) : (
            <ul className="divide-y divide-gray-100 dark:divide-gray-800">
              {recent.map((item) => (
                <li key={item.id} className="flex items-start justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-gray-800 dark:text-white/90">
                      {item.title}
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      {t("{count} penerima", { count: item.recipientCount })} ·{" "}
                      {formatDate(item.createdAt)}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${
                      item.status === "sending"
                        ? "bg-warning-50 text-warning-600 dark:bg-warning-500/15 dark:text-warning-400"
                        : "bg-success-50 text-success-600 dark:bg-success-500/15 dark:text-success-400"
                    }`}
                  >
                    {item.status === "sending" ? t("Mengirim…") : t("Terkirim")}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </aside>
    </div>
  );
}
