"use client";

import {
  BellOff,
  KeyRound,
  LifeBuoy,
  LogIn,
  LogOut,
  type LucideIcon,
  RotateCcw,
  ShieldAlert,
  ShieldOff,
  Trash2,
} from "lucide-react";
import { useMemo, useState } from "react";

import { useLocale, useT } from "@/i18n/client";
import { msg } from "@/i18n/translate";
import { type SecurityEvent, formatDate, formatTime } from "../types";

const EVENT_INFO: Record<string, { label: string; icon: LucideIcon; tone: string }> = {
  login_success: {
    label: msg("Login berhasil"),
    icon: LogIn,
    tone: "bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400",
  },
  mfa_failed: {
    label: msg("Verifikasi gagal"),
    icon: ShieldAlert,
    tone: "bg-red-100 text-red-600 dark:bg-red-950 dark:text-red-400",
  },
  mfa_method_changed: {
    label: msg("Pengaturan MFA diubah"),
    icon: ShieldAlert,
    tone: "bg-blue-100 text-blue-600 dark:bg-blue-950 dark:text-blue-400",
  },
  passkey_added: {
    label: msg("Passkey ditambahkan"),
    icon: KeyRound,
    tone: "bg-blue-100 text-blue-600 dark:bg-blue-950 dark:text-blue-400",
  },
  passkey_removed: {
    label: msg("Passkey dihapus"),
    icon: ShieldOff,
    tone: "bg-amber-100 text-amber-600 dark:bg-amber-950 dark:text-amber-400",
  },
  session_revoked: {
    label: msg("Sesi dikeluarkan"),
    icon: LogOut,
    tone: "bg-blue-100 text-blue-600 dark:bg-blue-950 dark:text-blue-400",
  },
  sessions_revoked: {
    label: msg("Sesi lain dikeluarkan"),
    icon: LogOut,
    tone: "bg-blue-100 text-blue-600 dark:bg-blue-950 dark:text-blue-400",
  },
  deletion_requested: {
    label: msg("Permintaan hapus akun diajukan"),
    icon: Trash2,
    tone: "bg-amber-100 text-amber-600 dark:bg-amber-950 dark:text-amber-400",
  },
  deletion_cancelled: {
    label: msg("Permintaan hapus akun dibatalkan"),
    icon: RotateCcw,
    tone: "bg-blue-100 text-blue-600 dark:bg-blue-950 dark:text-blue-400",
  },
  step_up_failed: {
    label: msg("Verifikasi ulang gagal"),
    icon: ShieldAlert,
    tone: "bg-red-100 text-red-600 dark:bg-red-950 dark:text-red-400",
  },
  recovery_code_used: {
    label: msg("Kode pemulihan dipakai"),
    icon: LifeBuoy,
    tone: "bg-amber-100 text-amber-600 dark:bg-amber-950 dark:text-amber-400",
  },
  recovery_codes_generated: {
    label: msg("Kode pemulihan dibuat"),
    icon: LifeBuoy,
    tone: "bg-blue-100 text-blue-600 dark:bg-blue-950 dark:text-blue-400",
  },
  passphrase_set: {
    label: msg("Passphrase dibuat"),
    icon: KeyRound,
    tone: "bg-blue-100 text-blue-600 dark:bg-blue-950 dark:text-blue-400",
  },
  passphrase_changed: {
    label: msg("Passphrase diubah"),
    icon: KeyRound,
    tone: "bg-blue-100 text-blue-600 dark:bg-blue-950 dark:text-blue-400",
  },
  passphrase_reset: {
    label: msg("Passphrase diatur ulang"),
    icon: KeyRound,
    tone: "bg-amber-100 text-amber-600 dark:bg-amber-950 dark:text-amber-400",
  },
  security_alerts_disabled: {
    label: msg("Notifikasi keamanan dimatikan"),
    icon: BellOff,
    tone: "bg-amber-100 text-amber-600 dark:bg-amber-950 dark:text-amber-400",
  },
};

const FALLBACK_INFO = {
  label: msg("Aktivitas akun"),
  icon: ShieldAlert,
  tone: "bg-muted text-muted-foreground",
};

const ALL = "all";
const UNKNOWN_DEVICE = "unknown";

function deviceKey(event: SecurityEvent): string {
  return event.browser && event.os ? `${event.browser}|${event.os}` : UNKNOWN_DEVICE;
}

export function SecurityActivityList({ events }: { events: SecurityEvent[] }) {
  const t = useT();
  const locale = useLocale();
  const [typeFilter, setTypeFilter] = useState<string>(ALL);
  const [deviceFilter, setDeviceFilter] = useState<string>(ALL);

  const typeOptions = useMemo(() => [...new Set(events.map((event) => event.type))], [events]);
  const deviceOptions = useMemo(() => {
    const seen = new Map<string, { browser: string; os: string } | null>();
    for (const event of events) {
      const key = deviceKey(event);
      if (!seen.has(key)) {
        seen.set(key, event.browser && event.os ? { browser: event.browser, os: event.os } : null);
      }
    }
    return [...seen.entries()];
  }, [events]);

  const filtered = events.filter(
    (event) =>
      (typeFilter === ALL || event.type === typeFilter) &&
      (deviceFilter === ALL || deviceKey(event) === deviceFilter),
  );

  const groups = useMemo(() => {
    const byDay = new Map<string, SecurityEvent[]>();
    for (const event of filtered) {
      const day = formatDate(locale, event.createdAt);
      byDay.set(day, [...(byDay.get(day) ?? []), event]);
    }
    return [...byDay.entries()];
  }, [filtered, locale]);

  if (events.length === 0) {
    return (
      <p className="rounded-2xl border border-border bg-background p-8 text-center text-sm text-muted-foreground shadow-sm">
        {t("Belum ada aktivitas keamanan yang tercatat.")}
      </p>
    );
  }

  return (
    <div className="grid min-w-0 gap-4">
      <div className="flex flex-wrap gap-3">
        <label className="flex flex-col gap-1 text-xs text-muted-foreground">
          {t("Jenis aktivitas")}
          <select
            value={typeFilter}
            onChange={(event) => setTypeFilter(event.target.value)}
            className="rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
          >
            <option value={ALL}>{t("Semua Aktivitas")}</option>
            {typeOptions.map((type) => (
              <option key={type} value={type}>
                {t(EVENT_INFO[type]?.label ?? FALLBACK_INFO.label)}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-xs text-muted-foreground">
          {t("Perangkat")}
          <select
            value={deviceFilter}
            onChange={(event) => setDeviceFilter(event.target.value)}
            className="rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
          >
            <option value={ALL}>{t("Semua Perangkat")}</option>
            {deviceOptions.map(([key, device]) => (
              <option key={key} value={key}>
                {device ? `${device.browser} · ${device.os}` : t("Perangkat tidak diketahui")}
              </option>
            ))}
          </select>
        </label>
      </div>

      {groups.length === 0 ? (
        <p className="rounded-2xl border border-border bg-background p-8 text-center text-sm text-muted-foreground shadow-sm">
          {t("Tidak ada aktivitas yang cocok dengan filter ini.")}
        </p>
      ) : (
        groups.map(([day, items]) => (
          <div key={day} className="flex min-w-0 flex-col gap-2">
            <h2 className="px-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              {day}
            </h2>
            <ul className="min-w-0 divide-y divide-border rounded-2xl border border-border bg-background shadow-sm">
              {items.map((event) => {
                const info = EVENT_INFO[event.type] ?? FALLBACK_INFO;
                const Icon = info.icon;
                const device =
                  event.browser && event.os
                    ? t("{browser} di {os}", {
                        browser: event.browser,
                        os: event.os,
                      })
                    : null;
                const place = [event.city, event.country].filter(Boolean).join(", ");
                const subtitle = [device, place || null, event.ipAddress]
                  .filter(Boolean)
                  .join(" · ");
                return (
                  <li key={event.id} className="flex items-start gap-3 p-4">
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${info.tone}`}
                    >
                      <Icon className="h-5 w-5" aria-hidden />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-medium text-foreground">{t(info.label)}</p>
                          {event.newDevice && (
                            <span className="rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-700 dark:bg-blue-950 dark:text-blue-400">
                              {t("Perangkat Baru")}
                            </span>
                          )}
                          {event.newLocation && (
                            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-700 dark:bg-amber-950 dark:text-amber-400">
                              {t("Lokasi Baru")}
                            </span>
                          )}
                        </div>
                        <time
                          dateTime={event.createdAt}
                          className="shrink-0 text-xs text-muted-foreground"
                        >
                          {formatTime(locale, event.createdAt)}
                        </time>
                      </div>
                      {(event.detail || subtitle) && (
                        <p className="truncate text-xs text-muted-foreground">
                          {[event.detail, subtitle].filter(Boolean).join(" · ")}
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        ))
      )}
    </div>
  );
}
