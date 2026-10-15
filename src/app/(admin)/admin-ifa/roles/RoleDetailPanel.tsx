"use client";

import Badge from "@/components/ui/badge/Badge";
import { useT } from "@/i18n/client";
import { ROLE_MODULES } from "@/lib/roleModules";
import { PencilLine, ShieldCheck, Tag, UploadCloud, Users } from "lucide-react";
import Link from "next/link";
import type { RoleDetail } from "./types";

export function RoleDetailPanel({ role }: { role: RoleDetail | undefined }) {
  const t = useT();

  if (!role) {
    return (
      <div className="flex h-full min-h-64 items-center justify-center rounded-2xl border border-dashed border-gray-200 p-8 text-center text-sm text-gray-400 dark:border-gray-700">
        {t("Pilih role untuk melihat detail.")}
      </div>
    );
  }

  const moduleLabels = role.isSystem
    ? [t("Semua Modul")]
    : role.modulePermissions
        .filter((p) => p.canView)
        .map((p) => ROLE_MODULES.find((m) => m.key === p.moduleKey)?.label ?? p.moduleKey)
        .map((label) => t(label));

  return (
    <div className="flex h-full flex-col gap-5 rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="truncate text-sm font-bold text-gray-800 dark:text-white/90">
                {role.name}
              </h3>
              <Badge size="sm" color={role.isActive ? "success" : "light"}>
                {role.isActive ? t("Aktif") : t("Nonaktif")}
              </Badge>
            </div>
            {role.description && (
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{role.description}</p>
            )}
          </div>
        </div>
        <Link
          href={`/admin-ifa/roles/${encodeURIComponent(role.id)}/edit`}
          className="flex shrink-0 items-center gap-1.5 rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5"
        >
          <PencilLine className="h-3.5 w-3.5" />
          {t("Edit Role")}
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl border border-gray-100 p-3 dark:border-gray-800">
          <div className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
            <Users className="h-3.5 w-3.5" />
            {t("Jumlah Anggota")}
          </div>
          <p className="mt-1 text-lg font-bold text-gray-800 dark:text-white/90">
            {role.memberCount}
          </p>
          <Link
            href={`/admin-ifa/roles/${encodeURIComponent(role.id)}/members`}
            className="text-xs font-medium text-brand-500 hover:underline"
          >
            {t("Lihat semua anggota →")}
          </Link>
        </div>
        <div className="rounded-xl border border-gray-100 p-3 dark:border-gray-800">
          <div className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
            <Tag className="h-3.5 w-3.5" />
            {t("Kategori Role")}
          </div>
          <p className="mt-1.5">
            <Badge size="sm" color={role.isSystem ? "dark" : "primary"}>
              {role.category ? t(role.category) : t("Tanpa kategori")}
            </Badge>
          </p>
        </div>
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between">
          <p className="text-xs font-semibold text-gray-600 dark:text-gray-300">
            {t("Hak Akses Modul")}
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {moduleLabels.length === 0 ? (
            <span className="text-xs text-gray-400">{t("Belum ada modul yang diizinkan.")}</span>
          ) : (
            moduleLabels.map((label) => (
              <Badge key={label} size="sm" color="info">
                {label}
              </Badge>
            ))
          )}
        </div>
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <UploadCloud className="h-3.5 w-3.5 text-gray-500 dark:text-gray-400" />
            <p className="text-xs font-semibold text-gray-600 dark:text-gray-300">
              {t("Hak Akses Upload")}
            </p>
          </div>
        </div>
        <Badge size="sm" color={role.isSystem ? "info" : "light"}>
          {role.isSystem
            ? t("Semua endpoint upload")
            : t("{count} aturan upload", { count: role.uploadRuleCount })}
        </Badge>
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between">
          <p className="text-xs font-semibold text-gray-600 dark:text-gray-300">
            {t("Anggota Role ({count})", { count: role.memberCount })}
          </p>
          <Link
            href={`/admin-ifa/roles/${encodeURIComponent(role.id)}/members`}
            className="text-xs font-medium text-brand-500 hover:underline"
          >
            {t("Kelola Anggota →")}
          </Link>
        </div>
        {role.users.length === 0 ? (
          <p className="text-xs text-gray-400">{t("Belum ada admin yang memakai role ini.")}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-gray-100 dark:divide-gray-800">
            {role.users.slice(0, 5).map((member) => (
              <li key={member.id} className="flex items-center gap-2 py-2">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gray-100 text-xs font-semibold text-gray-600 dark:bg-white/5 dark:text-gray-300">
                  {member.username.slice(0, 2).toUpperCase()}
                </span>
                <span className="truncate text-sm text-gray-700 dark:text-gray-300">
                  {member.username}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
