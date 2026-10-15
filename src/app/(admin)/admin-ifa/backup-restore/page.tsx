import { getT } from "@/i18n/server";
import { getBackupSettings, listBackups } from "@/lib/adminApi";
import { getAdminToken } from "@/lib/adminAuth";
import { Clock, Cloud, Database, Shield } from "lucide-react";
import { redirect } from "next/navigation";
import { BackupList } from "./BackupList";
import { BackupSettingsCards } from "./BackupSettingsCards";
import { CreateBackupButton } from "./CreateBackupButton";

function StatCard({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: React.ElementType;
  label: string;
  value: string | number;
  tone: "brand" | "success" | "indigo" | "warning";
}) {
  const tones = {
    brand: "bg-brand-50 text-brand-500 dark:bg-brand-500/15 dark:text-brand-400",
    success: "bg-success-50 text-success-600 dark:bg-success-500/15 dark:text-success-400",
    indigo: "bg-indigo-100 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400",
    warning: "bg-warning-50 text-warning-600 dark:bg-warning-500/15 dark:text-warning-400",
  } as const;
  return (
    <div className="flex items-start gap-4 rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
      <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${tones[tone]}`}>
        <Icon className="h-6 w-6" strokeWidth={1.75} />
      </span>
      <div className="min-w-0">
        <p className="text-2xl font-bold text-gray-800 dark:text-white/90">{value}</p>
        <p className="text-sm font-medium text-gray-700 dark:text-gray-300">{label}</p>
      </div>
    </div>
  );
}

export default async function BackupRestorePage() {
  const { t } = await getT();
  const token = await getAdminToken();
  if (!token) redirect("/login-admin-ifa");

  const [backups, settings] = await Promise.all([listBackups(token), getBackupSettings(token)]);

  const totalBackup = backups.length;
  const berhasil = backups.filter((b) => b.status === "success").length;
  const terakhir = backups[0]
    ? new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" }).format(
        new Date(backups[0].createdAt),
      )
    : "—";

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
            <Cloud className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-title-sm font-bold text-gray-800 dark:text-white/90">
              {t("Backup & Restore")}
            </h1>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              {t("Kelola pencadangan data, snapshot sistem, dan pemulihan database maupun file aplikasi.")}
            </p>
          </div>
        </div>
        <CreateBackupButton />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={Database} label={t("Total Backup")} value={totalBackup} tone="brand" />
        <StatCard
          icon={Shield}
          label={t("Backup Otomatis")}
          value={settings.autoBackupEnabled ? t(settings.frequency) : t("Nonaktif")}
          tone="success"
        />
        <StatCard icon={Shield} label={t("Berhasil")} value={berhasil} tone="indigo" />
        <StatCard icon={Clock} label={t("Backup Terakhir")} value={terakhir} tone="warning" />
      </div>

      <BackupList initial={backups} />

      <BackupSettingsCards initial={settings} backups={backups} />
    </div>
  );
}
