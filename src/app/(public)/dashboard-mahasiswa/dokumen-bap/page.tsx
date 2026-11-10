import { StudentPageHeader } from "@/app/(public)/dashboard-mahasiswa/_components/StudentPageHeader";
import type { DriveStep } from "driver.js";
import { getT } from "@/i18n/server";
import { msg } from "@/i18n/translate";
import { getCurrentUser } from "@/lib/userSession";
import { getMyPlagiarismCheckHistory } from "@/utils/api";
import { Info } from "lucide-react";
import { PageTour } from "../_components/PageTour";
import { type BapDocumentItem, DokumenBapManager } from "./DokumenBapManager";

const INFO_ITEMS = [
  msg(
    "Dokumen BAP Sidang Akhir adalah lampiran yang kamu unggah saat mengajukan cek plagiarisme (Turnitin).",
  ),
  msg("Setiap pengajuan cek plagiarisme menghasilkan satu dokumen di daftar ini."),
  msg("Ajukan cek plagiarisme baru untuk menambah atau memperbarui dokumen."),
];

function formatLongDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(value));
}

export default async function DokumenBapPage() {
  const { t } = await getT();
  const user = await getCurrentUser();
  if (!user) return null;

  const history = await getMyPlagiarismCheckHistory(user.email);

  const items: BapDocumentItem[] = history.map((check) => ({
    id: check.id,
    name: check.bapDocumentName,
    status: check.status,
    date: check.createdAt,
    dateLabel: t("Diajukan {date}", { date: formatLongDate(check.createdAt) }),
    downloadHref: `/api/plagiarism-check/${check.id}/file`,
    downloadLabel: t("Unduh"),
  }));

  const tourSteps: DriveStep[] = [
    {
      element: "[data-tour=dokumen-bap-manager]",
      popover: {
        title: t("Daftar Dokumen BAP"),
        description: t(
          "Cari, filter berdasarkan status, atau ubah tampilan daftar-grid, lalu unduh dokumen BAP mana pun dari sini.",
        ),
      },
    },
    {
      element: "[data-tour=dokumen-bap-info]",
      popover: {
        title: t("Informasi"),
        description: t(
          "Dokumen BAP dibuat otomatis setiap kali kamu mengajukan cek plagiarisme — bukan sesuatu yang diunggah terpisah.",
        ),
      },
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <StudentPageHeader
        title={<>{t("Dokumen BAP")}</>}
        description={
          <>
            {t(
              "Dokumen BAP Sidang Akhir yang kamu lampirkan pada setiap pengajuan cek plagiarisme.",
            )}
          </>
        }
      />
      <PageTour pageKey="dokumen-bap" steps={tourSteps} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
        {items.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border bg-background p-10 text-center">
            <p className="text-sm text-muted-foreground">
              {t(
                "Belum ada dokumen BAP. Dokumen akan muncul setelah kamu mengajukan cek plagiarisme.",
              )}
            </p>
            <a
              href="/dashboard-mahasiswa/plagiarisme"
              className="text-sm font-semibold text-primary hover:underline"
            >
              {t("Ajukan Cek Plagiarisme →")}
            </a>
          </div>
        ) : (
          <div data-tour="dokumen-bap-manager">
            <DokumenBapManager items={items} />
          </div>
        )}

        <div
          className="rounded-2xl border border-blue-200/60 bg-blue-50 p-5 dark:border-blue-900 dark:bg-blue-950/20"
          data-tour="dokumen-bap-info"
        >
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-foreground">
            <Info className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            {t("Informasi")}
          </h2>
          <ul className="flex flex-col gap-2 text-xs text-foreground">
            {INFO_ITEMS.map((item) => (
              <li key={item} className="flex items-start gap-2">
                <span className="mt-1 h-1 w-1 shrink-0 rounded-full bg-blue-600 dark:bg-blue-400" />
                {t(item)}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
