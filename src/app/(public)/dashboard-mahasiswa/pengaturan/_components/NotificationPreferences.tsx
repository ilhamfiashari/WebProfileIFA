"use client";

import { Bell, BellRing } from "lucide-react";
import { useState } from "react";

import { accountFetch, errorMessage } from "../../../_lib/account-fetch";
import { SettingsRow, Switch } from "./SettingsRow";
import { useT } from "@/i18n/client";

type Key = "notifyEmail" | "notifyReminder";

export function NotificationPreferences({
  initial,
  canEdit,
}: {
  initial: { notifyEmail: boolean; notifyReminder: boolean };
  canEdit: boolean;
}) {
  const t = useT();
  const [values, setValues] = useState(initial);
  const [pending, setPending] = useState<Key | null>(null);
  const [error, setError] = useState("");

  const toggle = async (key: Key, next: boolean) => {
    setError("");
    setPending(key);
    // Optimistic: the switch moves at once and snaps back if the save fails.
    setValues((current) => ({ ...current, [key]: next }));
    try {
      await accountFetch("/api/user-account/preferences", {
        method: "PATCH",
        body: { [key]: next },
      });
    } catch (caught) {
      setValues((current) => ({ ...current, [key]: !next }));
      setError(errorMessage(caught, "Pengaturan gagal disimpan."));
    } finally {
      setPending(null);
    }
  };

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
            disabled={!canEdit || pending !== null}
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
            disabled={!canEdit || pending !== null}
            onCheckedChange={(next) => toggle("notifyReminder", next)}
          />
        }
      />
      {error && (
        <p role="alert" className="px-1 pb-2 text-xs text-red-600">
          {error}
        </p>
      )}
    </>
  );
}
