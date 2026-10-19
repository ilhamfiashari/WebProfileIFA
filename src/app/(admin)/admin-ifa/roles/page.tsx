import { getT } from "@/i18n/server";
import {
  getRoleActivity,
  getRoleDetail,
  getSiteUsersSummary,
  listAdminUsersSummary,
  listRoles,
  listUploadRules,
} from "@/lib/adminApi";
import { getAdminToken } from "@/lib/adminAuth";
import { PlusIcon } from "@/icons";
import { CheckCircle2, ShieldCheck, Users as UsersIcon } from "lucide-react";
import { Package } from "lucide-react";
import type { DriveStep } from "driver.js";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AdminPageTour } from "../_shared/AdminPageTour";
import { RoleTabs } from "./RoleTabs";

function StatCard({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: React.ElementType;
  label: string;
  value: number;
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

export default async function AdminRolesPage() {
  const { t } = await getT();
  const token = await getAdminToken();
  if (!token) redirect("/login-admin-ifa");

  const [roles, adminUsers, uploadRules, roleActivity, siteUsersSummary] = await Promise.all([
    listRoles(token),
    listAdminUsersSummary(token),
    listUploadRules(token),
    getRoleActivity(token),
    getSiteUsersSummary(token),
  ]);
  const details = await Promise.all(roles.map((role) => getRoleDetail(token, role.id)));
  const roleDetails = Object.fromEntries(
    roles.map((role, index) => [role.id, details[index]]).filter(([, detail]) => detail),
  );

  const totalRole = roles.length;
  const roleAktif = roles.filter((r) => r.isActive).length;
  const roleKustom = roles.filter((r) => !r.isSystem).length;
  const totalPenggunaTerpetakan = adminUsers.filter((u) => u.roleId).length;

  const tourSteps: DriveStep[] = [
    {
      element: "[data-tour=roles-tambah]",
      popover: {
        title: t("Tambah Role"),
        description: t("Buat role baru beserta kategori dan izin modulnya dari sini."),
      },
    },
    {
      element: "[data-tour=roles-stat-cards]",
      popover: {
        title: t("Ringkasan role"),
        description: t(
          "Jumlah total role, yang aktif, yang kustom (bukan bawaan sistem), dan berapa pengguna yang sudah dipetakan ke sebuah role.",
        ),
      },
    },
    {
      element: "[data-tour=roles-tabs]",
      popover: {
        title: t("Kelola role"),
        description: t(
          "Lihat daftar role, atur izin tiap modul, dan tetapkan aturan upload file — semuanya lewat tab-tab ini.",
        ),
      },
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <AdminPageTour pageKey="admin-roles" steps={tourSteps} />
      <div className="flex items-center justify-between">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-title-sm font-bold text-gray-800 dark:text-white/90">
              {t("Daftar Role")}
            </h1>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              {t("Kelola peran pengguna dan hak akses pada sistem.")}
            </p>
          </div>
        </div>
        <Link
          href="/admin-ifa/roles/new"
          className="inline-flex items-center gap-2 rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-medium text-white shadow-theme-xs hover:bg-brand-600"
          data-tour="roles-tambah"
        >
          <PlusIcon className="size-4" />
          {t("Tambah Role")}
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" data-tour="roles-stat-cards">
        <StatCard icon={ShieldCheck} label={t("Total Role")} value={totalRole} tone="brand" />
        <StatCard icon={CheckCircle2} label={t("Role Aktif")} value={roleAktif} tone="success" />
        <StatCard icon={Package} label={t("Role Kustom")} value={roleKustom} tone="indigo" />
        <StatCard
          icon={UsersIcon}
          label={t("Total Pengguna Terpetakan")}
          value={totalPenggunaTerpetakan}
          tone="warning"
        />
      </div>

      <div data-tour="roles-tabs">
        <RoleTabs
          roles={roles}
          roleDetails={roleDetails}
          uploadRules={uploadRules}
          roleActivity={roleActivity}
          siteUserCount={siteUsersSummary?.totalUsers ?? 0}
        />
      </div>
    </div>
  );
}
