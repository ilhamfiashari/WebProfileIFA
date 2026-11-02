import { getT } from "@/i18n/server";
import { getAdminToken, requireAdminUser } from "@/lib/adminAuth";
import type { DriveStep } from "driver.js";
import {
  Bell,
  CalendarClock,
  History,
  Laptop,
  Lock,
  Mail,
  ShieldCheck,
  SlidersHorizontal,
  User,
} from "lucide-react";
import type { ReactNode } from "react";
import { AdminPageTour } from "../_shared/AdminPageTour";
import { ActiveSessionsList } from "./ActiveSessionsCard";
import { AppPreferencesCard } from "./AppPreferencesCard";
import { ChangePasswordForm } from "./ChangePasswordForm";
import { MfaCard } from "./MfaCard";
import { type AdminNotificationPrefs, NotificationsCard } from "./NotificationsCard";
import { SecurityActivity } from "./SecurityActivity";
import {
  type AdminEvent,
  type AdminOverview,
  type AdminSessionItem,
  formatDateTime,
  timeAgo,
} from "./types";

const API_URL = process.env.API_URL || "http://localhost:3000/api";

async function load<T>(path: string, token: string): Promise<T | null> {
  try {
    const res = await fetch(`${API_URL}${path}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    return res.ok ? ((await res.json()) as T) : null;
  } catch (error) {
    console.error(`Failed to load ${path}:`, error);
    return null;
  }
}

function Card({
  icon: Icon,
  title,
  description,
  aside,
  children,
}: {
  icon: typeof Lock;
  title: string;
  description: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3 md:p-6">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gray-100 dark:bg-white/5">
            <Icon className="h-5 w-5 text-gray-700 dark:text-gray-300" aria-hidden />
          </span>
          <div>
            <h2 className="text-base font-semibold text-gray-800 dark:text-white/90">{title}</h2>
            <p className="text-xs text-gray-500 dark:text-gray-400">{description}</p>
          </div>
        </div>
        {aside}
      </div>
      {children}
    </section>
  );
}

function SummaryItem({
  icon: Icon,
  label,
  children,
}: {
  icon: typeof Lock;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex items-center gap-3">
      <Icon className="h-6 w-6 shrink-0 text-gray-500 dark:text-gray-400" aria-hidden />
      <div className="min-w-0">
        <p className="text-xs text-gray-500 dark:text-gray-400">{label}</p>
        <div className="truncate text-sm font-medium text-gray-800 dark:text-white/90">
          {children}
        </div>
      </div>
    </div>
  );
}

export default async function AdminSettingsPage() {
  const { t, locale } = await getT();
  await requireAdminUser();
  const token = (await getAdminToken()) ?? "";

  const [overview, sessions, events, notifications] = await Promise.all([
    load<AdminOverview>("/admin-security/overview", token),
    load<AdminSessionItem[]>("/admin-security/sessions", token),
    load<AdminEvent[]>("/admin-security/activity?limit=8", token),
    load<AdminNotificationPrefs>("/admin-security/notifications", token),
  ]);

  if (!overview) {
    return (
      <div className="flex flex-col gap-6">
        <h1 className="text-title-sm font-bold text-gray-800 dark:text-white/90">
          {t("Settings")}
        </h1>
        <p className="rounded-xl border border-error-500 bg-error-50 px-4 py-3 text-sm text-error-600 dark:bg-error-500/15">
          {t("Settings couldn't be loaded. Reload the page to try again.")}
        </p>
      </div>
    );
  }

  const now = new Date().getTime();
  const mfaOn = overview.mfa.method !== "none";

  const tourSteps: DriveStep[] = [
    {
      element: "[data-tour=settings-account-summary]",
      popover: {
        title: t("Ringkasan akun"),
        description: t(
          "Username, role, email, login terakhir, dan status keamanan akun admin kamu ada di sini.",
        ),
      },
    },
    {
      element: "[data-tour=settings-security-cards]",
      popover: {
        title: t("Keamanan akun"),
        description: t("Ganti password dan aktifkan MFA untuk melindungi akun admin kamu."),
      },
    },
    {
      element: "[data-tour=settings-preferences-cards]",
      popover: {
        title: t("Notifikasi dan preferensi"),
        description: t(
          "Atur email peringatan keamanan, tema, mode fokus, dan unduh jadwal sebagai kalender (.ics). Perangkat yang sedang login juga ada di sini.",
        ),
      },
    },
    {
      element: "[data-tour=settings-security-activity]",
      popover: {
        title: t("Riwayat keamanan"),
        description: t("Cek aktivitas keamanan terbaru di akun kamu."),
      },
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <AdminPageTour pageKey="admin-settings" steps={tourSteps} />
      <h1 className="text-title-sm font-bold text-gray-800 dark:text-white/90">{t("Settings")}</h1>

      <div data-tour="settings-account-summary">
        <Card
          icon={User}
          title={t("Account Summary")}
          description={t("Your account information and security status.")}
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <SummaryItem icon={User} label={t("Username")}>
              {overview.username}
            </SummaryItem>
            <SummaryItem icon={ShieldCheck} label={t("Role")}>
              <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs text-brand-600 dark:bg-brand-500/15 dark:text-brand-400">
                {overview.role}
              </span>
            </SummaryItem>
            <SummaryItem icon={Mail} label={t("Email")}>
              {overview.email ?? t("Not configured")}
            </SummaryItem>
            <SummaryItem icon={CalendarClock} label={t("Last login")}>
              {overview.lastLoginAt
                ? formatDateTime(overview.lastLoginAt, locale)
                : t("First login")}
            </SummaryItem>
            <SummaryItem icon={ShieldCheck} label={t("Security status")}>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs ${
                  mfaOn
                    ? "bg-success-50 text-success-600 dark:bg-success-500/15 dark:text-success-500"
                    : "bg-error-50 text-error-600 dark:bg-error-500/15 dark:text-error-500"
                }`}
              >
                {mfaOn ? t("MFA Enabled") : t("MFA Disabled")}
              </span>
            </SummaryItem>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-2">
        <div className="flex flex-col gap-6" data-tour="settings-security-cards">
          <Card
            icon={Lock}
            title={t("Change Password")}
            description={t("Use a strong password to keep your account secure.")}
          >
            <ChangePasswordForm
              mfaMethod={overview.mfa.method}
              maskedEmail={overview.mfa.maskedEmail}
            />
          </Card>

          <Card
            icon={ShieldCheck}
            title={t("Multi-Factor Authentication")}
            description={t("Add an extra layer of protection to your account.")}
            aside={
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
                  mfaOn
                    ? "bg-success-50 text-success-600 dark:bg-success-500/15 dark:text-success-500"
                    : "bg-error-50 text-error-600 dark:bg-error-500/15 dark:text-error-500"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${mfaOn ? "bg-success-500" : "bg-error-500"}`}
                />
                {mfaOn ? t("Enabled") : t("Disabled")}
              </span>
            }
          >
            <MfaCard initial={overview.mfa} />
          </Card>
        </div>

        <div className="flex flex-col gap-6" data-tour="settings-preferences-cards">
          <Card
            icon={Bell}
            title={t("Email Notifications")}
            description={t("Choose which security events are emailed to you.")}
          >
            {notifications ? (
              <NotificationsCard initial={notifications} email={overview.email} />
            ) : (
              <p className="text-sm text-error-600">{t("Couldn't load notification settings.")}</p>
            )}
          </Card>

          <Card
            icon={SlidersHorizontal}
            title={t("App Preferences")}
            description={t("Personalize the admin panel on this device.")}
          >
            <AppPreferencesCard />
          </Card>

          <Card
            icon={Laptop}
            title={t("Active Sessions")}
            description={t("These are the devices that are currently signed in to your account.")}
          >
            {sessions ? (
              <ActiveSessionsList
                sessions={sessions.map((session) => ({
                  ...session,
                  createdLabel: formatDateTime(session.createdAt, locale),
                  lastSeenLabel: timeAgo(session.lastSeenAt, now, t),
                }))}
              />
            ) : (
              <p className="text-sm text-error-600">{t("Couldn't load sessions.")}</p>
            )}
          </Card>
        </div>
      </div>

      <div data-tour="settings-security-activity">
        <Card
          icon={History}
          title={t("Security Activity")}
          description={t("Recent security-related activities on your account.")}
        >
          {events ? (
            <SecurityActivity events={events} />
          ) : (
            <p className="text-sm text-error-600">{t("Couldn't load activity.")}</p>
          )}
        </Card>
      </div>
    </div>
  );
}
