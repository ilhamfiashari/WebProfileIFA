import Switch from "@/components/form/switch/Switch";
import Badge from "@/components/ui/badge/Badge";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "@/components/ui/table";
import { getT } from "@/i18n/server";
import { requireAdminUser } from "@/lib/adminAuth";
import {
  Bell,
  Bot,
  ChevronRight,
  CircleHelp,
  ClipboardList,
  ExternalLink,
  FileText,
  ListChecks,
  MessageSquare,
  Power,
  ShieldCheck,
  Smile,
  User,
} from "lucide-react";

// The chatbot has no backend model yet, so this page is the finished layout
// with honest empty states: no figures are invented, and every control that
// would change something is disabled until the feature exists.

const CARD = "rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3";
const TILE =
  "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300";

function StatCard({
  icon: Icon,
  tone,
  label,
  note,
}: {
  icon: React.ElementType;
  tone: string;
  label: string;
  note: string;
}) {
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
      <span className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full ${tone}`}>
        <Icon className="h-6 w-6" />
      </span>
      <div className="min-w-0">
        <p className="text-sm text-gray-500 dark:text-gray-400">{label}</p>
        <p className="text-3xl font-bold text-gray-800 dark:text-white/90">—</p>
        <p className="text-xs text-gray-400">{note}</p>
      </div>
    </div>
  );
}

function ActionRow({
  icon: Icon,
  title,
  description,
  toggle,
}: {
  icon: React.ElementType;
  title: string;
  description: string;
  toggle?: boolean;
}) {
  return (
    <li
      aria-disabled="true"
      className="flex items-center gap-3 py-3 opacity-70 first:pt-0 last:pb-0"
    >
      <span className={TILE}>
        <Icon className="h-5 w-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-gray-800 dark:text-white/90">{title}</p>
        <p className="text-xs text-gray-500 dark:text-gray-400">{description}</p>
      </div>
      {toggle ? (
        <Switch label="" disabled />
      ) : (
        <ChevronRight className="h-4 w-4 shrink-0 text-gray-400" />
      )}
    </li>
  );
}

export default async function ChatbotPerwalianPage() {
  await requireAdminUser();
  const { t } = await getT();

  const topics = [
    t("KRS dan Mata Kuliah"),
    t("Bimbingan"),
    t("Tugas Akhir"),
    t("Jadwal Akademik"),
    t("Lainnya"),
  ];
  const noData = t("Belum ada data");

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-title-sm font-bold text-gray-800 dark:text-white/90">
            {t("Chatbot Perwalian")}
          </h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            {t("Kelola konten, pengaturan, dan pantau percakapan chatbot perwalian.")}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Badge size="sm" color="warning">
            {t("Belum aktif")}
          </Badge>
          <span
            aria-disabled="true"
            title={t("Segera hadir")}
            className="inline-flex cursor-not-allowed items-center gap-2 rounded-lg bg-white px-4 py-3 text-sm font-medium text-gray-400 ring-1 ring-gray-300 ring-inset dark:bg-gray-800 dark:text-gray-500 dark:ring-gray-700"
          >
            {t("Lihat Chat Publik")}
            <ExternalLink className="h-4 w-4" />
          </span>
        </div>
      </div>

      <p className="rounded-2xl border border-warning-200 bg-warning-50 px-5 py-3 text-sm text-warning-700 dark:border-warning-500/30 dark:bg-warning-500/10 dark:text-warning-400">
        {t(
          "Fitur chatbot perwalian belum berjalan. Tampilan ini disiapkan lebih dulu; data dan pengaturan akan aktif setelah chatbot dirilis.",
        )}
      </p>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          icon={MessageSquare}
          tone="bg-blue-light-50 text-blue-light-600 dark:bg-blue-light-500/15"
          label={t("Total Percakapan")}
          note={noData}
        />
        <StatCard
          icon={User}
          tone="bg-success-50 text-success-600 dark:bg-success-500/15"
          label={t("Pengguna Unik")}
          note={noData}
        />
        <StatCard
          icon={Smile}
          tone="bg-brand-50 text-brand-600 dark:bg-brand-500/15"
          label={t("Tingkat Kepuasan")}
          note={noData}
        />
      </div>

      <section className={CARD}>
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 className="font-semibold text-gray-800 dark:text-white/90">
            {t("Percakapan Terbaru")}
          </h2>
          <span className="text-sm font-medium text-gray-400">{t("Lihat Semua")}</span>
        </div>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="border-b border-gray-100 dark:border-gray-800">
              <TableRow>
                {[t("Waktu"), t("Mahasiswa"), t("Topik"), t("Status"), t("Aksi")].map((label) => (
                  <TableCell
                    key={label}
                    isHeader
                    className="px-4 py-3 text-start text-theme-xs font-medium text-gray-500 dark:text-gray-400"
                  >
                    {label}
                  </TableCell>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow>
                <TableCell
                  colSpan={5}
                  className="px-4 py-10 text-center text-sm text-gray-500 dark:text-gray-400"
                >
                  {t("Belum ada percakapan.")}
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className={CARD}>
          <h2 className="mb-4 font-semibold text-gray-800 dark:text-white/90">
            {t("Kelola Konten Chatbot")}
          </h2>
          <ul className="divide-y divide-gray-100 dark:divide-gray-800">
            <ActionRow
              icon={CircleHelp}
              title={t("FAQ & Jawaban")}
              description={t("Kelola pertanyaan umum dan jawaban.")}
            />
            <ActionRow
              icon={FileText}
              title={t("Dokumen Referensi")}
              description={t("Upload dokumen (PDF, DOCX, URL).")}
            />
            <ActionRow
              icon={ClipboardList}
              title={t("Template Jawaban")}
              description={t("Atur template untuk respon tertentu.")}
            />
            <ActionRow
              icon={ListChecks}
              title={t("Menu Cepat")}
              description={t("Kelola tombol menu di chatbot.")}
            />
          </ul>
        </section>

        <section className={CARD}>
          <h2 className="mb-4 font-semibold text-gray-800 dark:text-white/90">
            {t("Pengaturan Chatbot")}
          </h2>
          <ul className="divide-y divide-gray-100 dark:divide-gray-800">
            <ActionRow
              icon={Power}
              title={t("Status Chatbot")}
              description={t("Aktif / Nonaktif chatbot.")}
              toggle
            />
            <ActionRow
              icon={Bot}
              title={t("Model AI")}
              description={t("Pilih model dan atur parameter.")}
            />
            <ActionRow
              icon={ShieldCheck}
              title={t("Batas Topik")}
              description={t("Atur topik yang diizinkan.")}
            />
            <ActionRow
              icon={Bell}
              title={t("Notifikasi Admin")}
              description={t("Dapatkan notifikasi percakapan penting.")}
              toggle
            />
          </ul>
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className={CARD}>
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="font-semibold text-gray-800 dark:text-white/90">
              {t("Statistik Topik Pertanyaan")}
            </h2>
            <span className="text-sm font-medium text-gray-400">{t("Lihat Detail")}</span>
          </div>
          <ul className="space-y-4">
            {topics.map((topic) => (
              <li key={topic} className="flex items-center gap-4 text-sm">
                <span className="w-40 shrink-0 text-gray-700 dark:text-gray-300">{topic}</span>
                <span className="h-2 flex-1 rounded-full bg-gray-100 dark:bg-white/10" />
                <span className="w-8 shrink-0 text-right text-gray-400">—</span>
              </li>
            ))}
          </ul>
        </section>

        <section className={CARD}>
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="font-semibold text-gray-800 dark:text-white/90">
              {t("Aktivitas Sistem")}
            </h2>
            <span className="text-sm font-medium text-gray-400">{t("Lihat Semua")}</span>
          </div>
          <p className="py-8 text-center text-sm text-gray-500 dark:text-gray-400">
            {t("Belum ada aktivitas.")}
          </p>
        </section>
      </div>
    </div>
  );
}
