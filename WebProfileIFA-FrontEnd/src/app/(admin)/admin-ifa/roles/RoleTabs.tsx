"use client";

import { useT } from "@/i18n/client";
import { LayoutGrid, ListChecks, UploadCloud } from "lucide-react";
import { useState } from "react";
import type { ActivityItem } from "../activity-logs/labels";
import { ModulePermissionMatrix } from "./ModulePermissionMatrix";
import { RoleList } from "./RoleList";
import type { RoleDetail, RoleSummary, UploadRule } from "./types";
import { UploadRulesPanel } from "./UploadRulesPanel";

type Tab = "list" | "modules" | "uploads";

export function RoleTabs({
  roles,
  roleDetails,
  uploadRules,
  roleActivity,
  siteUserCount,
}: {
  roles: RoleSummary[];
  roleDetails: Record<string, RoleDetail>;
  uploadRules: UploadRule[];
  roleActivity: ActivityItem[];
  siteUserCount: number;
}) {
  const t = useT();
  const [tab, setTab] = useState<Tab>("list");
  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(roles[0]?.id ?? null);

  const tabs: { key: Tab; icon: React.ElementType; title: string; description: string }[] = [
    {
      key: "list",
      icon: ListChecks,
      title: t("Daftar Role"),
      description: t("Lihat dan kelola semua role"),
    },
    {
      key: "modules",
      icon: LayoutGrid,
      title: t("Hak Akses Modul"),
      description: t("Atur modul yang dapat diakses tiap role"),
    },
    {
      key: "uploads",
      icon: UploadCloud,
      title: t("Hak Akses Upload"),
      description: t("Kelola aturan upload, tipe file, dan ukuran"),
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-3 sm:grid-cols-3">
        {tabs.map((item) => {
          const Icon = item.icon;
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              aria-pressed={active}
              className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors ${
                active
                  ? "border-brand-500 bg-brand-50 dark:border-brand-500 dark:bg-brand-500/10"
                  : "border-gray-200 bg-white hover:bg-gray-50 dark:border-gray-800 dark:bg-white/3 dark:hover:bg-white/5"
              }`}
            >
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                  active
                    ? "bg-brand-500 text-white"
                    : "bg-gray-100 text-gray-500 dark:bg-white/5 dark:text-gray-400"
                }`}
              >
                <Icon className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-gray-800 dark:text-white/90">
                  {item.title}
                </p>
                <p className="truncate text-xs text-gray-500 dark:text-gray-400">
                  {item.description}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {tab === "list" && (
        <RoleList
          roles={roles}
          roleDetails={roleDetails}
          selectedRoleId={selectedRoleId}
          onSelectRole={setSelectedRoleId}
          siteUserCount={siteUserCount}
        />
      )}
      {tab === "modules" && (
        <ModulePermissionMatrix roles={roles} roleDetails={roleDetails} roleActivity={roleActivity} />
      )}
      {tab === "uploads" && <UploadRulesPanel rules={uploadRules} roles={roles} />}
    </div>
  );
}
