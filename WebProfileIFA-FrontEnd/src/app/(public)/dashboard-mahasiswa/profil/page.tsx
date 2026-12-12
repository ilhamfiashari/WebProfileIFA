import { StudentPageHeader } from "@/app/(public)/dashboard-mahasiswa/_components/StudentPageHeader";
import type { DriveStep } from "driver.js";
import { CheckCircle2, FileSignature, Info, Landmark } from "lucide-react";
import { getCurrentUser } from "@/lib/userSession";
import { getMyThesisProfile } from "@/utils/api";
import { PageTour } from "../_components/PageTour";
import { ProfilForm } from "./ProfilForm";
import { getT } from "@/i18n/server";
import { msg } from "@/i18n/translate";

const SIGNATURE_KETENTUAN = [
  msg("Format file: PNG atau JPG"),
  msg("Ukuran maksimal: 1 MB"),
  msg("Disarankan dengan latar belakang transparan"),
  msg("Pastikan tanda tangan terlihat jelas dan rapi"),
  msg("Bisa diunggah dari file, atau digambar langsung di layar"),
];

function initials(name: string | null) {
  if (!name) return "?";
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

export default async function ProfilPage() {
  const { t } = await getT();
  const user = await getCurrentUser();
  if (!user) return null;

  const { profile } = await getMyThesisProfile(user.email);
  if (!profile) return null;

  const isDone = profile.status === "Selesai";

  const tourSteps: DriveStep[] = [
    {
      element: "[data-tour=profil-header]",
      popover: {
        title: t("Identitas kamu"),
        description: t(
          "Kartu ini menampilkan identitas dan status Tugas Akhir kamu saat ini, langsung dari data dosen pembimbing.",
        ),
      },
    },
    {
      element: "[data-tour=profil-form]",
      popover: {
        title: t("Ubah data"),
        description: t(
          "Kamu bisa mengubah Nama, No HP, dan Judul TA di sini. Klik tombol edit untuk mulai mengubah.",
        ),
      },
    },
    {
      element: "[data-tour=profil-info-edit]",
      popover: {
        title: t("Mana yang bisa diubah?"),
        description: t(
          "Lihat di sini field mana yang bisa kamu ubah sendiri dan mana yang hanya bisa diubah dosen pembimbing.",
        ),
      },
    },
    {
      element: "[data-tour=profil-tanda-tangan]",
      popover: {
        title: t("Tentang Tanda Tangan"),
        description: t(
          "Tanda tangan yang kamu unggah di form di atas akan dipakai otomatis di dokumen-dokumen resmi seperti lembar persetujuan.",
        ),
      },
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <StudentPageHeader
        title={<>{t("Profil")}</>}
        description={
          <>{t("Nama dan judul TA bisa diubah sendiri. Field lain dikelola dosen pembimbing.")}</>
        }
      />
      <PageTour pageKey="profil" steps={tourSteps} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_360px]">
        <div className="flex flex-col gap-6">
          <div
            className="rounded-2xl border border-border bg-background p-5 shadow-sm"
            data-tour="profil-header"
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xl font-bold text-primary">
                  {initials(profile.name)}
                </div>
                <div>
                  <p className="text-lg font-semibold text-foreground">{profile.name || "-"}</p>
                  <p className="text-sm text-muted-foreground">
                    {t("NIM")} {profile.nim}
                  </p>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Landmark className="h-3.5 w-3.5" />
                    {t("Program Tugas Akhir · Skema")} {t(profile.scheme || "Reguler")}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-xs text-muted-foreground">{t("Status TA")}</p>
                <span
                  className={`mt-1 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                    isDone
                      ? "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-400"
                      : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${isDone ? "bg-blue-500" : "bg-emerald-500"}`}
                  />
                  {t(profile.status)}
                </span>
                <p className="mt-2 max-w-48 text-xs italic text-muted-foreground">
                  {isDone
                    ? t("Selamat! Tugas akhir kamu sudah selesai.")
                    : t("Terus semangat, selangkah lagi menuju hasil terbaik!")}
                </p>
              </div>
            </div>
          </div>

          <div data-tour="profil-form">
            <ProfilForm profile={profile} email={user.email} />
          </div>
        </div>

        <div className="flex flex-col gap-6">
          <div
            className="rounded-2xl border border-blue-300/50 bg-blue-50 p-5 dark:border-blue-800 dark:bg-blue-950/20"
            data-tour="profil-info-edit"
          >
            <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-foreground">
              <Info className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              {t("Informasi Penting")}
            </h2>
            <p className="mb-3 text-xs text-foreground">
              {t(
                "Beberapa data hanya dapat diubah oleh kamu, sementara data lainnya dikelola oleh dosen pembimbing.",
              )}
            </p>
            <div className="flex flex-col gap-3 text-xs">
              <div>
                <p className="font-semibold text-foreground">{t("Dapat diedit oleh mahasiswa")}</p>
                <p className="text-muted-foreground">
                  {t("Nama, No HP, dan Judul yang diusulkan dapat kamu ubah sendiri.")}
                </p>
              </div>
              <div>
                <p className="font-semibold text-foreground">
                  {t("Tidak dapat diubah oleh mahasiswa")}
                </p>
                <p className="text-muted-foreground">
                  {t("NIM, Email, Skema, dan Status dikelola oleh dosen pembimbing.")}
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-emerald-300/50 bg-emerald-50 p-5 dark:border-emerald-800 dark:bg-emerald-950/20">
            <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-foreground">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              {t("Sudah sesuai?")}
            </h2>
            <p className="text-xs text-muted-foreground">
              {t(
                "Pastikan semua data kamu sudah benar. Jika ada kesalahan pada data yang tidak bisa diubah, silakan hubungi dosen pembimbing.",
              )}
            </p>
          </div>

          <div
            className="rounded-2xl border border-amber-300/50 bg-amber-50 p-5 dark:border-amber-800 dark:bg-amber-950/20"
            data-tour="profil-tanda-tangan"
          >
            <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-foreground">
              <FileSignature className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              {t("Tentang Tanda Tangan")}
            </h2>
            <p className="mb-3 text-xs text-muted-foreground">
              {t(
                "Tanda tangan yang kamu unggah akan digunakan pada dokumen yang dihasilkan oleh sistem, seperti lembar persetujuan seminar, dan dokumen resmi lainnya.",
              )}
            </p>
            <p className="mb-1.5 text-xs font-semibold text-foreground">{t("Ketentuan:")}</p>
            <ul className="flex flex-col gap-1.5 text-xs text-muted-foreground">
              {SIGNATURE_KETENTUAN.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <span className="mt-1 h-1 w-1 shrink-0 rounded-full bg-amber-600 dark:bg-amber-400" />
                  {t(item)}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
