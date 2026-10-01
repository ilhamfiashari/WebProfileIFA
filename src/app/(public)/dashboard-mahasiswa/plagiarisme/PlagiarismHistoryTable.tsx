import { type Locale, intlTag } from "@/i18n/config";
import { getT } from "@/i18n/server";
import type { MyPlagiarismCheck } from "@/utils/api";
import { Download, Eye } from "lucide-react";
import { StatusBadge } from "../_components/StatusBadge";

function formatDate(locale: Locale, value: string) {
  return new Intl.DateTimeFormat(intlTag(locale), {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(value));
}

export async function PlagiarismHistoryTable({ items }: { items: MyPlagiarismCheck[] }) {
  const { t, locale } = await getT();
  if (items.length === 0) {
    return (
      <p className="mt-4 rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
        {t("Belum ada pengajuan cek plagiarisme.")}
      </p>
    );
  }

  return (
    <div className="mt-4 overflow-x-auto rounded-2xl border border-border">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
            <th className="px-4 py-3">{t("No")}</th>
            <th className="px-4 py-3">{t("Tanggal Pengajuan")}</th>
            <th className="px-4 py-3">{t("Dokumen")}</th>
            <th className="px-4 py-3">{t("Tanggal Hasil")}</th>
            <th className="px-4 py-3">{t("Similarity")}</th>
            <th className="px-4 py-3">{t("Status")}</th>
            <th className="px-4 py-3">{t("Aksi")}</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, index) => (
            <tr
              key={item.id}
              className={`border-b border-border last:border-0 ${index % 2 === 1 ? "bg-muted/20" : ""}`}
            >
              <td className="px-4 py-3 text-muted-foreground">{items.length - index}</td>
              <td className="px-4 py-3 font-medium text-foreground">
                {formatDate(locale, item.createdAt)}
              </td>
              <td className="px-4 py-3 text-muted-foreground">{item.bapDocumentName}</td>
              <td className="px-4 py-3 text-muted-foreground">
                {item.reviewedAt ? formatDate(locale, item.reviewedAt) : "—"}
              </td>
              <td className="px-4 py-3 font-medium text-foreground">
                {item.similarityPercent === null ? "—" : `${item.similarityPercent}%`}
              </td>
              <td className="px-4 py-3">
                <StatusBadge status={item.status} />
              </td>
              <td className="px-4 py-3">
                <div className="flex flex-wrap gap-3">
                  <a
                    href={`/api/plagiarism-check/${item.id}/file`}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    {t("Lihat BAP")}
                  </a>
                  {item.reviewedAt && item.similarityPercent !== null && (
                    <a
                      href={`/api/plagiarism-check/${item.id}/certificate`}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-300"
                    >
                      <Download className="h-3.5 w-3.5" />
                      {t("Unduh Surat PDF")}
                    </a>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
