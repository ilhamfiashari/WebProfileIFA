import { getT } from "@/i18n/server";
import { PlusIcon } from "@/icons";
import { listThesisStudentsWithProgress } from "@/lib/adminApi";
import { getAdminToken } from "@/lib/adminAuth";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileSignature,
  GraduationCap,
  Rocket,
  ScrollText,
  Users,
} from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ThesisStudentsTable } from "../ThesisStudentsTable";

function StatChip({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: React.ElementType;
  label: string;
  value: number;
  tone: "brand" | "success" | "error" | "warning" | "indigo" | "purple" | "teal" | "cyan";
}) {
  const tones = {
    brand: "bg-brand-50 text-brand-500 dark:bg-brand-500/15 dark:text-brand-400",
    success: "bg-success-50 text-success-600 dark:bg-success-500/15 dark:text-success-400",
    error: "bg-error-50 text-error-500 dark:bg-error-500/15 dark:text-error-400",
    warning: "bg-warning-50 text-warning-600 dark:bg-warning-500/15 dark:text-warning-400",
    indigo: "bg-indigo-50 text-indigo-500 dark:bg-indigo-500/15 dark:text-indigo-400",
    purple: "bg-purple-50 text-purple-600 dark:bg-purple-500/15 dark:text-purple-400",
    teal: "bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-400",
    cyan: "bg-cyan-50 text-cyan-600 dark:bg-cyan-500/15 dark:text-cyan-400",
  } as const;

  return (
    <div className="flex items-center gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3 dark:border-gray-800 dark:bg-white/3">
      <span
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${tones[tone]}`}
      >
        <Icon className="h-4.5 w-4.5" strokeWidth={1.75} />
      </span>
      <div>
        <p className="text-lg font-bold text-gray-800 dark:text-white/90">{value}</p>
        <p className="text-xs text-gray-500 dark:text-gray-400">{label}</p>
      </div>
    </div>
  );
}

export default async function AdminBimbinganMahasiswaPage({
  searchParams,
}: {
  searchParams: Promise<{ tahap?: string }>;
}) {
  const { tahap } = await searchParams;
  const { t } = await getT();
  const token = await getAdminToken();
  if (!token) redirect("/login-admin-ifa");
  const items = await listThesisStudentsWithProgress(token);

  const activeCount = items.filter((item) => item.status === "Berjalan").length;
  const regulerCount = items.filter((item) => (item.scheme || "Reguler") === "Reguler").length;
  const capstoneCount = items.filter((item) => item.scheme === "Capstone").length;
  const ttgCount = items.filter((item) => item.scheme === "Teknologi Tepat Guna").length;
  const doneCount = items.filter((item) => item.status === "Selesai").length;
  const needsAttentionCount = items.filter((item) => item.needsAttention).length;
  const proposalApprovedCount = items.filter((item) => item.proposalApproved).length;
  const sidangApprovedCount = items.filter((item) => item.sidangApproved).length;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link href="/admin-ifa/bimbingan" className="text-sm text-brand-500 hover:text-brand-600">
            {t("← Kembali ke ringkasan")}
          </Link>
          <h1 className="mt-1 text-title-sm font-bold text-gray-800 dark:text-white/90">
            {t("Daftar Mahasiswa Bimbingan")}
          </h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            {t("Kelola data mahasiswa yang sedang dibimbing.")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin-ifa/schedule"
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5"
          >
            {t("Atur jadwal bimbingan")}
          </Link>
          <Link
            href="/admin-ifa/bimbingan/new"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-medium text-white shadow-theme-xs hover:bg-brand-600"
          >
            <PlusIcon className="size-4" />
            {t("Tambah mahasiswa")}
          </Link>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <StatChip icon={Users} label={t("Total mahasiswa")} value={items.length} tone="brand" />
        <StatChip icon={Clock} label={t("Sedang berjalan")} value={activeCount} tone="warning" />
        <StatChip
          icon={AlertTriangle}
          label={t("Perlu perhatian")}
          value={needsAttentionCount}
          tone="error"
        />
        <StatChip
          icon={CheckCircle2}
          label={t("Selesai bimbingan")}
          value={doneCount}
          tone="success"
        />
        <StatChip
          icon={GraduationCap}
          label={t("Skema Reguler")}
          value={regulerCount}
          tone="indigo"
        />
        <StatChip icon={Rocket} label={t("Skema Capstone")} value={capstoneCount} tone="purple" />
        <StatChip
          icon={ScrollText}
          label={t("Skema Teknologi Tepat Guna")}
          value={ttgCount}
          tone="cyan"
        />
        <StatChip
          icon={FileSignature}
          label={t("Selesai Seminar Proposal")}
          value={proposalApprovedCount}
          tone="teal"
        />
        <StatChip
          icon={FileSignature}
          label={t("Selesai Sidang Akhir")}
          value={sidangApprovedCount}
          tone="success"
        />
      </div>

      <ThesisStudentsTable items={items} initialStage={tahap} />
    </div>
  );
}
