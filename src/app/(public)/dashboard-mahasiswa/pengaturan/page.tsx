import {
  Clock,
  Info,
  KeyRound,
  Laptop,
  Mail,
  ShieldCheck,
  SlidersHorizontal,
  UserCog,
  Lock,
} from "lucide-react";
import { callUserAccount } from "@/lib/userAccountApi";
import { getCurrentSession } from "@/lib/userSession";
import { DataAndDeletion } from "./_components/DataAndDeletion";
import { MfaSettings } from "./_components/MfaSettings";
import { NotificationPreferences } from "./_components/NotificationPreferences";
import { PassphraseSettings } from "./_components/PassphraseSettings";
import {
  SettingsBadge,
  SettingsCard,
  SettingsRow,
} from "./_components/SettingsRow";
import type { DriveStep } from "driver.js";
import { PageTour } from "../_components/PageTour";
import { LanguagePreference } from "./_components/LanguagePreference";
import { ThemePreference } from "./_components/ThemePreference";
import type { AccountSettings } from "./types";
import { getT } from "@/i18n/server";
import { msg } from "@/i18n/translate";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("Pengaturan") };
}

export default async function PengaturanPage() {
  const { t } = await getT();
  const session = await getCurrentSession();
  if (!session) return null;

  const result = await callUserAccount<AccountSettings>("/settings", {
    identity: { email: session.user.email, sid: session.sid },
  });

  if (!result.ok || !result.data) {
    return (
      <div className="flex flex-col gap-6">
        <h1 className="font-heading text-2xl text-foreground">
          {t("Pengaturan")}
        </h1>
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600 dark:border-red-900 dark:bg-red-950">
          {t("Pengaturan belum bisa dimuat. Coba muat ulang halaman.")}
        </p>
      </div>
    );
  }

  const settings = result.data;

  const tourSteps: DriveStep[] = [
    {
      element: "[data-tour=pengaturan-akun-keamanan]",
      popover: {
        title: t("Akun & Keamanan"),
        description: t(
          "Aktifkan MFA, lihat sesi login yang sedang aktif, dan cek riwayat keamanan akun kamu dari sini.",
        ),
      },
    },
    {
      element: "[data-tour=pengaturan-preferensi-aplikasi]",
      popover: {
        title: t("Preferensi Aplikasi"),
        description: t(
          "Atur notifikasi, tema terang/gelap, dan bahasa tampilan sesuai keinginanmu.",
        ),
      },
    },
    {
      element: "[data-tour=pengaturan-tips-keamanan]",
      popover: {
        title: t("Tips Keamanan Akun"),
        description: t(
          "Beberapa tips cepat untuk menjaga akun kamu tetap aman, termasuk saran mengaktifkan MFA.",
        ),
      },
    },
    {
      element: "[data-tour=pengaturan-pengelolaan-akun]",
      popover: {
        title: t("Pengelolaan Akun"),
        description: t(
          "Kalau suatu saat kamu perlu menghapus akun atau data, mulai dari sini.",
        ),
      },
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageTour pageKey="pengaturan" steps={tourSteps} />
      <div>
        <h1 className="font-heading text-2xl text-foreground">
          {t("Pengaturan")}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t("Atur preferensi akun dan notifikasi pribadimu.")}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_340px]">
        <div className="flex flex-col gap-6">
          <div data-tour="pengaturan-akun-keamanan">
            <SettingsCard
              icon={Lock}
              title={t("Akun & Keamanan")}
              description={t("Kelola keamanan akun dan akses login kamu.")}
            >
              <SettingsRow
                icon={Mail}
                title={t("Verifikasi Email")}
                description={t("Email dari akun Google yang kamu pakai login.")}
                trailing={
                  <SettingsBadge
                    tone={settings.emailVerified ? "success" : "muted"}
                  >
                    {settings.emailVerified
                      ? t("Terverifikasi")
                      : t("Belum terverifikasi")}
                  </SettingsBadge>
                }
              />
              <MfaSettings initial={settings.mfa} email={settings.email} />
              <SettingsRow
                icon={Laptop}
                title={t("Sesi Login Aktif")}
                description={t("Lihat dan kelola perangkat yang sedang login.")}
                href="/dashboard-mahasiswa/pengaturan/sesi"
                chevron
                trailing={
                  <span className="text-xs text-muted-foreground">
                    {t("{count} aktif", { count: settings.activeSessionCount })}
                  </span>
                }
              />
              <SettingsRow
                icon={Clock}
                title={t("Riwayat Keamanan")}
                description={t(
                  "Lihat aktivitas login dan perubahan penting pada akun kamu.",
                )}
                href="/dashboard-mahasiswa/pengaturan/riwayat-keamanan"
                chevron
              />
            </SettingsCard>
          </div>

          <SettingsCard
            icon={KeyRound}
            title={t("Passphrase")}
            description={t("Pengaman tambahan untuk perubahan keamanan akun.")}
          >
            <PassphraseSettings
              initial={settings.passphrase}
              email={settings.email}
              mfa={settings.mfa}
            />
          </SettingsCard>
        </div>

        <div data-tour="pengaturan-preferensi-aplikasi">
          <SettingsCard
            icon={SlidersHorizontal}
            title={t("Preferensi Aplikasi")}
            description={t("Atur tampilan dan notifikasi sesuai kebutuhan.")}
          >
            <NotificationPreferences
              initial={{
                notifyEmail: settings.notifyEmail,
                notifyReminder: settings.notifyReminder,
              }}
              security={settings.securityNotifications}
              canEdit={settings.isStudent}
            />
            <ThemePreference />
            <LanguagePreference />
          </SettingsCard>
        </div>

        <aside className="flex flex-col gap-6 xl:col-start-3 xl:row-span-2 xl:row-start-1">
          <div className="rounded-2xl border border-blue-300/50 bg-blue-50 p-5 dark:border-blue-800 dark:bg-blue-950/20">
            <h2 className="mb-3 flex items-center gap-2 font-heading text-lg text-foreground">
              <Info
                className="h-5 w-5 text-blue-600 dark:text-blue-400"
                aria-hidden
              />
              {t("Informasi Pengaturan")}
            </h2>
            <p className="mb-3 text-sm text-muted-foreground">
              {t(
                "Pengaturan di halaman ini hanya berlaku untuk preferensi akun kamu sebagai pengguna.",
              )}
            </p>
            <p className="text-sm text-muted-foreground">
              {t(
                "Data akademik seperti jadwal bimbingan, data dosen pembimbing, skema, dan lainnya tetap dikelola oleh dosen pembimbing atau admin sistem.",
              )}
            </p>
          </div>

          <div
            className="rounded-2xl border border-emerald-300/50 bg-emerald-50 p-5 dark:border-emerald-800 dark:bg-emerald-950/20"
            data-tour="pengaturan-tips-keamanan"
          >
            <h2 className="mb-3 flex items-center gap-2 font-heading text-lg text-foreground">
              <ShieldCheck
                className="h-5 w-5 text-emerald-600 dark:text-emerald-400"
                aria-hidden
              />
              {t("Tips Keamanan Akun")}
            </h2>
            <p className="text-sm text-muted-foreground">
              {t(
                "Aktifkan Multi-Factor Authentication (MFA) untuk keamanan akun yang lebih baik. Selalu pastikan nomor HP dan email kamu tetap aktif dan terbaru agar tidak ketinggalan informasi penting.",
              )}
            </p>
          </div>
        </aside>

        <div className="xl:col-span-2" data-tour="pengaturan-pengelolaan-akun">
          <SettingsCard
            icon={UserCog}
            title={t("Pengelolaan Akun")}
            description={t("Kelola status keanggotaan akun kamu.")}
          >
            <DataAndDeletion
              deletionRequest={settings.deletionRequest}
              canRequestDeletion={settings.isStudent}
            />
          </SettingsCard>
        </div>
      </div>
    </div>
  );
}
