import { type AdminEvent, formatDateTime } from "./types";

const EVENTS: Record<string, { title: string; dot: string }> = {
  login_success: { title: "Successful login", dot: "bg-success-500" },
  login_failed: { title: "Failed login attempt", dot: "bg-error-500" },
  mfa_failed: { title: "Failed MFA verification", dot: "bg-error-500" },
  password_changed: { title: "Password changed", dot: "bg-blue-light-500" },
  password_reset: { title: "Password reset", dot: "bg-warning-500" },
  mfa_method_changed: { title: "MFA settings changed", dot: "bg-blue-light-500" },
  passkey_added: { title: "Passkey added", dot: "bg-blue-light-500" },
  passkey_removed: { title: "Passkey removed", dot: "bg-warning-500" },
  session_revoked: { title: "Session signed out", dot: "bg-blue-light-500" },
  sessions_revoked: { title: "Other sessions signed out", dot: "bg-blue-light-500" },
};

export function SecurityActivity({ events }: { events: AdminEvent[] }) {
  if (events.length === 0) {
    return <p className="text-sm text-gray-500 dark:text-gray-400">No security activity yet.</p>;
  }

  return (
    <ul className="flex flex-col gap-4">
      {events.map((event) => {
        const info = EVENTS[event.type] ?? { title: event.type, dot: "bg-gray-400" };
        const device = event.browser && event.os ? `${event.browser} on ${event.os}` : null;
        const subtitle = [event.detail, device, event.ipAddress].filter(Boolean).join(" · ");
        return (
          <li key={event.id} className="flex items-start gap-3">
            <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${info.dot}`} aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-gray-800 dark:text-white/90">{info.title}</p>
              {subtitle && (
                <p className="truncate text-xs text-gray-500 dark:text-gray-400">{subtitle}</p>
              )}
            </div>
            <time
              dateTime={event.createdAt}
              className="shrink-0 text-xs text-gray-500 dark:text-gray-400"
            >
              {formatDateTime(event.createdAt)}
            </time>
          </li>
        );
      })}
    </ul>
  );
}
