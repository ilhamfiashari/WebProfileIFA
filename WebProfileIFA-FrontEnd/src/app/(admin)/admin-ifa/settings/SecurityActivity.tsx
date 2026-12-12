import { getT } from "@/i18n/server";
import { msg } from "@/i18n/translate";
import { type AdminEvent, formatDateTime } from "./types";

const EVENTS: Record<string, { title: string; dot: string }> = {
  login_success: { title: msg("Successful login"), dot: "bg-success-500" },
  login_failed: { title: msg("Failed login attempt"), dot: "bg-error-500" },
  mfa_failed: { title: msg("Failed MFA verification"), dot: "bg-error-500" },
  password_changed: { title: msg("Password changed"), dot: "bg-blue-light-500" },
  password_reset: { title: msg("Password reset"), dot: "bg-warning-500" },
  mfa_method_changed: { title: msg("MFA settings changed"), dot: "bg-blue-light-500" },
  passkey_added: { title: msg("Passkey added"), dot: "bg-blue-light-500" },
  passkey_removed: { title: msg("Passkey removed"), dot: "bg-warning-500" },
  session_revoked: { title: msg("Session signed out"), dot: "bg-blue-light-500" },
  sessions_revoked: { title: msg("Other sessions signed out"), dot: "bg-blue-light-500" },
  step_up_failed: { title: msg("Failed identity re-verification"), dot: "bg-error-500" },
  recovery_code_used: { title: msg("Recovery code used"), dot: "bg-warning-500" },
  recovery_codes_generated: { title: msg("Recovery codes generated"), dot: "bg-blue-light-500" },
  security_alerts_disabled: { title: msg("Security alert emails turned off"), dot: "bg-warning-500" },
};

export async function SecurityActivity({ events }: { events: AdminEvent[] }) {
  const { t, locale } = await getT();
  if (events.length === 0) {
    return (
      <p className="text-sm text-gray-500 dark:text-gray-400">{t("No security activity yet.")}</p>
    );
  }

  return (
    <ul className="flex flex-col gap-4">
      {events.map((event) => {
        const info = EVENTS[event.type] ?? { title: event.type, dot: "bg-gray-400" };
        const device =
          event.browser && event.os
            ? t("{browser} on {os}", { browser: event.browser, os: event.os })
            : null;
        const place = [event.city, event.country].filter(Boolean).join(", ");
        const subtitle = [event.detail, device, place || null, event.ipAddress]
          .filter(Boolean)
          .join(" · ");
        return (
          <li key={event.id} className="flex items-start gap-3">
            <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${info.dot}`} aria-hidden />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-medium text-gray-800 dark:text-white/90">
                  {t(info.title)}
                </p>
                {event.newDevice && (
                  <span className="rounded-full bg-blue-light-50 px-2 py-0.5 text-xs font-medium text-blue-light-700 dark:bg-blue-light-500/15 dark:text-blue-light-300">
                    {t("New Device")}
                  </span>
                )}
                {event.newLocation && (
                  <span className="rounded-full bg-warning-50 px-2 py-0.5 text-xs font-medium text-warning-700 dark:bg-warning-500/15 dark:text-warning-300">
                    {t("New Location")}
                  </span>
                )}
              </div>
              {subtitle && (
                <p className="truncate text-xs text-gray-500 dark:text-gray-400">{subtitle}</p>
              )}
            </div>
            <time
              dateTime={event.createdAt}
              className="shrink-0 text-xs text-gray-500 dark:text-gray-400"
            >
              {formatDateTime(event.createdAt, locale)}
            </time>
          </li>
        );
      })}
    </ul>
  );
}
