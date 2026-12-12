"use client";

import { Bell, BellRing, Fingerprint, ShieldAlert, ShieldCheck } from "lucide-react";
import { useRef, useState } from "react";

import { accountFetch, errorMessage } from "../../../_lib/account-fetch";
import type { SecurityNotificationPrefs } from "../types";
import { SettingsRow, Switch } from "./SettingsRow";
import { useT } from "@/i18n/client";
import { msg } from "@/i18n/translate";

// Keys are the backend's field names, so a switch's key is also its PATCH body.
type Key =
  | "notifyEmail"
  | "notifyReminder"
  | "notifySecurityEmail"
  | "notifyNewLogin"
  | "notifyFailedAttempts"
  | "notifySecurityChanges";

type Values = Record<Key, boolean>;

const SECURITY_CATEGORIES: {
  key: Exclude<Key, "notifyEmail" | "notifyReminder" | "notifySecurityEmail">;
  icon: typeof Bell;
  title: string;
  description: string;
}[] = [
  {
    key: "notifyNewLogin",
    icon: Fingerprint,
    title: msg("Login dari perangkat atau lokasi baru"),
    description: msg(
      "Peringatan bila ada login dari perangkat, kota, atau negara yang belum pernah dipakai.",
    ),
  },
  {
    key: "notifyFailedAttempts",
    icon: ShieldAlert,
    title: msg("Percobaan verifikasi gagal berulang"),
    description: msg("Tanda ada yang mencoba menebak passphrase atau kode akunmu."),
  },
  {
    key: "notifySecurityChanges",
    icon: ShieldCheck,
    title: msg("Perubahan keamanan akun"),
    description: msg("Passphrase diganti, MFA berubah, kode pemulihan dipakai, atau sesi dicabut."),
  },
];

export function NotificationPreferences({
  initial,
  security,
  canEdit,
}: {
  initial: { notifyEmail: boolean; notifyReminder: boolean };
  security: SecurityNotificationPrefs;
  /** Gates the student-only switches; the security alerts belong to the account. */
  canEdit: boolean;
}) {
  const t = useT();
  const start: Values = {
    notifyEmail: initial.notifyEmail,
    notifyReminder: initial.notifyReminder,
    notifySecurityEmail: security.enabled,
    notifyNewLogin: security.newLogin,
    notifyFailedAttempts: security.failedAttempts,
    notifySecurityChanges: security.securityChanges,
  };
  const [values, setValues] = useState<Values>(start);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  // Switches whose PATCH is still in flight are disabled, so two requests for
  // the same key never overlap and a response can't arrive out of order.
  const [pending, setPending] = useState<ReadonlySet<Key>>(new Set());
  // Last value the server confirmed (or the initial load): the rollback target.
  const confirmed = useRef<Values>(start);

  const toggle = async (key: Key, next: boolean) => {
    if (pending.has(key)) return;
    setError("");
    setNotice("");
    setPending((current) => new Set(current).add(key));
    // Optimistic: the switch moves at once and snaps back if the save fails.
    setValues((current) => ({ ...current, [key]: next }));
    try {
      await accountFetch("/api/user-account/preferences", {
        method: "PATCH",
        body: { [key]: next },
      });
      confirmed.current = { ...confirmed.current, [key]: next };
      if (!next && isSecurityKey(key)) {
        setNotice(t("Kami akan mengirim email konfirmasi bahwa notifikasi ini dimatikan."));
      }
    } catch (caught) {
      setValues((current) => ({ ...current, [key]: confirmed.current[key] }));
      setError(t(errorMessage(caught, "Pengaturan gagal disimpan.")));
    } finally {
      setPending((current) => {
        const remaining = new Set(current);
        remaining.delete(key);
        return remaining;
      });
    }
  };

  const masterOn = values.notifySecurityEmail;
  const masterPending = pending.has("notifySecurityEmail");

  return (
    <>
      <SettingsRow
        icon={Bell}
        title={t("Notifikasi Email")}
        description={t("Terima informasi penting melalui email.")}
        trailing={
          <Switch
            label={t("Notifikasi Email")}
            checked={values.notifyEmail}
            disabled={!canEdit || pending.has("notifyEmail")}
            onCheckedChange={(next) => toggle("notifyEmail", next)}
          />
        }
      />
      <SettingsRow
        icon={BellRing}
        title={t("Notifikasi Pengingat Bimbingan")}
        description={t("Terima pengingat jadwal bimbingan.")}
        trailing={
          <Switch
            label={t("Notifikasi Pengingat Bimbingan")}
            checked={values.notifyReminder}
            disabled={!canEdit || pending.has("notifyReminder")}
            onCheckedChange={(next) => toggle("notifyReminder", next)}
          />
        }
      />

      <p className="border-t border-border px-1 pb-1 pt-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {t("Kirim email saat")}
      </p>
      <SettingsRow
        icon={ShieldCheck}
        title={t("Notifikasi keamanan")}
        description={t("Terima email untuk kejadian keamanan penting di akunmu.")}
        className="border-t-0"
        trailing={
          <Switch
            label={t("Notifikasi keamanan")}
            checked={masterOn}
            disabled={masterPending}
            onCheckedChange={(next) => toggle("notifySecurityEmail", next)}
          />
        }
      />
      {SECURITY_CATEGORIES.map((category) => (
        <SettingsRow
          key={category.key}
          icon={category.icon}
          title={t(category.title)}
          description={t(category.description)}
          trailing={
            <Switch
              label={t(category.title)}
              checked={values[category.key]}
              disabled={!masterOn || masterPending || pending.has(category.key)}
              onCheckedChange={(next) => toggle(category.key, next)}
            />
          }
        />
      ))}

      <div aria-live="polite">
        {error && (
          <p role="alert" className="px-1 pb-2 text-xs text-red-600">
            {error}
          </p>
        )}
        {notice && !error && <p className="px-1 pb-2 text-xs text-muted-foreground">{notice}</p>}
      </div>
    </>
  );
}

function isSecurityKey(key: Key): boolean {
  return key !== "notifyEmail" && key !== "notifyReminder";
}
