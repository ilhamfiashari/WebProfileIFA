"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { Calendar, Laptop, MapPin, Network, ShieldAlert, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { useT, useLocale } from "@/i18n/client";

export type LoginRiskLevel = "low" | "medium" | "high";

export type SuspiciousLogin = {
  id: string;
  browser: string | null;
  os: string | null;
  city: string | null;
  country: string | null;
  ipAddress: string | null;
  riskLevel: LoginRiskLevel;
  createdAt: string;
};

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  login: SuspiciousLogin;
  onConfirm: () => void;
  onSecure: () => void;
  securing?: boolean;
};

// Plain Tailwind palette classes only (no admin-only `error-*`/`warning-*`
// theme tokens) so this renders correctly in both the admin and the
// student-dashboard CSS bundle.
const RISK_STYLES: Record<LoginRiskLevel, { label: string; className: string }> = {
  low: {
    label: "Rendah",
    className: "bg-green-50 text-green-600 dark:bg-green-500/15 dark:text-green-400",
  },
  medium: {
    label: "Sedang",
    className: "bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400",
  },
  high: {
    label: "Tinggi",
    className: "bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-400",
  },
};

function describeDevice(browser: string | null, os: string | null, label: string): string {
  if (browser && os) return `${browser} di ${os}`;
  return browser ?? os ?? label;
}

function describeLocation(city: string | null, country: string | null, label: string): string {
  const parts = [city, country].filter((value): value is string => Boolean(value));
  return parts.length > 0 ? parts.join(", ") : label;
}

/**
 * Shared between the admin panel and the student dashboard: both expose an
 * identical `newDevice`/`newLocation`-flagged login through their own
 * `/activity/suspicious` endpoint, so this presentational modal only needs
 * the resolved fields, not where they came from.
 */
export function UnusualLoginModal({ open, onOpenChange, login, onConfirm, onSecure, securing }: Props) {
  const t = useT();
  const locale = useLocale();
  const risk = RISK_STYLES[login.riskLevel];

  const time = new Intl.DateTimeFormat(locale === "en" ? "en-US" : "id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(login.createdAt));

  const rows: { icon: ReactNode; label: string; value: ReactNode }[] = [
    { icon: <Calendar className="h-4 w-4" aria-hidden />, label: t("Waktu"), value: time },
    {
      icon: <Laptop className="h-4 w-4" aria-hidden />,
      label: t("Perangkat"),
      value: describeDevice(login.browser, login.os, t("Perangkat tidak diketahui")),
    },
    {
      icon: <MapPin className="h-4 w-4" aria-hidden />,
      label: t("Lokasi"),
      value: describeLocation(login.city, login.country, t("Lokasi tidak diketahui")),
    },
    {
      icon: <Network className="h-4 w-4" aria-hidden />,
      label: t("Alamat IP"),
      value: login.ipAddress ?? "—",
    },
  ];

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[100000] bg-black/60 backdrop-blur-sm data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <Dialog.Content
          className="fixed left-1/2 top-1/2 z-[100000] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-gray-200 bg-white p-6 shadow-2xl duration-200 data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[state=closed]:slide-out-to-bottom-2 data-[state=open]:slide-in-from-bottom-2 dark:border-gray-800 dark:bg-gray-900 sm:p-7"
          onEscapeKeyDown={(event) => event.preventDefault()}
          onPointerDownOutside={(event) => event.preventDefault()}
        >
          <div className="flex items-start gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-500 dark:bg-red-500/15 dark:text-red-400">
              <ShieldAlert className="h-6 w-6 animate-pulse" aria-hidden />
            </span>
            <div>
              <Dialog.Title className="text-lg font-semibold text-gray-900 dark:text-white/90">
                {t("Login Tidak Lazim Terdeteksi")}
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-sm leading-relaxed text-gray-500 dark:text-gray-400">
                {t(
                  "Kami mendeteksi akses ke akun Anda dari perangkat dan lokasi yang belum pernah digunakan sebelumnya. Mohon konfirmasi apakah aktivitas ini memang Anda lakukan.",
                )}
              </Dialog.Description>
            </div>
          </div>

          <div className="mt-5 divide-y divide-gray-100 rounded-xl border border-gray-100 bg-gray-50/80 dark:divide-white/5 dark:border-white/5 dark:bg-white/[0.03]">
            {rows.map((row) => (
              <div key={row.label} className="flex items-center justify-between gap-4 px-4 py-3">
                <span className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
                  {row.icon}
                  {row.label}
                </span>
                <span className="text-sm font-medium text-gray-800 dark:text-white/90">
                  {row.value}
                </span>
              </div>
            ))}
            <div className="flex items-center justify-between gap-4 px-4 py-3">
              <span className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
                <TriangleAlert className="h-4 w-4" aria-hidden />
                {t("Tingkat Risiko")}
              </span>
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${risk.className}`}
              >
                {t(risk.label)}
              </span>
            </div>
          </div>

          <div className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600 dark:border-red-900 dark:bg-red-950 dark:text-red-400">
            <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <p>
              {t(
                "Jika ini bukan Anda, segera amankan akun untuk melindungi data dan menghentikan sesi mencurigakan.",
              )}
            </p>
          </div>

          <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onConfirm}
              className="inline-flex items-center justify-center rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5"
            >
              {t("Ya, Ini Saya")}
            </button>
            <button
              type="button"
              onClick={onSecure}
              disabled={securing}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-70"
            >
              <ShieldAlert className="h-4 w-4" aria-hidden />
              {t("Amankan Akun")}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
