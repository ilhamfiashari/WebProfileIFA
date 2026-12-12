"use client";

import { useT } from "@/i18n/client";
import { msg } from "@/i18n/translate";
import { useRef, useState } from "react";
import { adminFetch, errorMessage } from "../../_lib/admin-fetch";
import { SettingRow, SettingSwitch } from "./SettingSwitch";

export type AdminNotificationPrefs = {
  enabled: boolean;
  newLogin: boolean;
  failedAttempts: boolean;
  securityChanges: boolean;
};

const CATEGORIES: {
  key: Exclude<keyof AdminNotificationPrefs, "enabled">;
  title: string;
  description: string;
}[] = [
  {
    key: "newLogin",
    title: msg("Sign-in from a new device or location"),
    description: msg(
      "An alert when someone signs in from a device, city, or country you haven't used before.",
    ),
  },
  {
    key: "failedAttempts",
    title: msg("Repeated failed sign-in or verification attempts"),
    description: msg("A sign that someone is trying to guess your password or account codes."),
  },
  {
    key: "securityChanges",
    title: msg("Account security changes"),
    description: msg("Password changed, MFA changed, a recovery code used, or a session revoked."),
  },
];

export function NotificationsCard({
  initial,
  email,
}: {
  initial: AdminNotificationPrefs;
  email: string | null;
}) {
  const t = useT();
  const [prefs, setPrefs] = useState(initial);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  // Switches whose PATCH is still in flight are disabled, so requests for the
  // same key never overlap and a response can't arrive out of order.
  const [pending, setPending] = useState<ReadonlySet<keyof AdminNotificationPrefs>>(new Set());
  // Last value the server confirmed (or the initial load); rollback target.
  const confirmed = useRef(initial);

  const update = async (key: keyof AdminNotificationPrefs, value: boolean) => {
    if (pending.has(key)) return;
    setPending((current) => new Set(current).add(key));
    setPrefs((current) => ({ ...current, [key]: value }));
    setError("");
    setNotice(value ? "" : t("We'll send a confirmation email that this alert was turned off."));
    try {
      const saved = await adminFetch<AdminNotificationPrefs>("/api/admin/security/notifications", {
        method: "PATCH",
        body: { [key]: value },
      });
      confirmed.current = { ...confirmed.current, [key]: saved[key] };
      setPrefs((current) => ({ ...current, [key]: saved[key] }));
    } catch (caught) {
      setPrefs((current) => ({ ...current, [key]: confirmed.current[key] }));
      setNotice("");
      setError(t(errorMessage(caught)));
    } finally {
      setPending((current) => {
        const next = new Set(current);
        next.delete(key);
        return next;
      });
    }
  };

  const divider = "divide-y divide-gray-100 dark:divide-gray-800";

  return (
    <div className="flex flex-col">
      <div className={divider}>
        <SettingRow
          id="admin-notify-master"
          title={t("Security email notifications")}
          description={t("Send email to {email} for important security events.", {
            email: email ?? t("your admin email"),
          })}
        >
          <SettingSwitch
            labelledBy="admin-notify-master"
            checked={prefs.enabled}
            disabled={pending.has("enabled")}
            onChange={(next) => update("enabled", next)}
          />
        </SettingRow>
      </div>

      <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-gray-400 dark:text-gray-500">
        {t("Send email when")}
      </p>
      <div className={divider}>
        {CATEGORIES.map((category) => (
          <SettingRow
            key={category.key}
            id={`admin-notify-${category.key}`}
            title={t(category.title)}
            description={t(category.description)}
          >
            <SettingSwitch
              labelledBy={`admin-notify-${category.key}`}
              checked={prefs[category.key]}
              disabled={!prefs.enabled || pending.has("enabled") || pending.has(category.key)}
              onChange={(next) => update(category.key, next)}
            />
          </SettingRow>
        ))}
        <SettingRow
          id="admin-notify-always"
          title={t("Verification codes & password reset")}
          description={t(
            "Essential emails for signing in and recovering your account can't be turned off.",
          )}
        >
          <span className="shrink-0 rounded-full bg-success-50 px-2.5 py-1 text-xs font-medium text-success-600 dark:bg-success-500/15 dark:text-success-500">
            {t("Always on")}
          </span>
        </SettingRow>
      </div>

      <div aria-live="polite" className="min-h-0">
        {error && <p className="mt-2 text-xs text-error-600">{error}</p>}
        {notice && !error && (
          <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">{notice}</p>
        )}
      </div>
    </div>
  );
}
