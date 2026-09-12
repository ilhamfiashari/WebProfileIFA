import { Eye } from "lucide-react";
import type { MyPlagiarismCheck } from "@/utils/api";
import { StatusBadge } from "../_components/StatusBadge";

function formatDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(value));
}

export function PlagiarismHistoryTable({ items }: { items: MyPlagiarismCheck[] }) {
  if (items.length === 0) {
    return (
      <p className="mt-4 rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
        Belum ada pengajuan cek plagiarisme.
      </p>
    );
  }

  return (
    <div className="mt-4 overflow-x-auto rounded-2xl border border-border">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
            <th className="px-4 py-3">No</th>
            <th className="px-4 py-3">Tanggal Pengajuan</th>
            <th className="px-4 py-3">Dokumen</th>
            <th className="px-4 py-3">Tanggal Hasil</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3">Aksi</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, index) => (
            <tr
              key={item.id}
              className={`border-b border-border last:border-0 ${index % 2 === 1 ? "bg-muted/20" : ""}`}
            >
              <td className="px-4 py-3 text-muted-foreground">{items.length - index}</td>
              <td className="px-4 py-3 font-medium text-foreground">{formatDate(item.createdAt)}</td>
              <td className="px-4 py-3 text-muted-foreground">{item.bapDocumentName}</td>
              <td className="px-4 py-3 text-muted-foreground">
                {item.reviewedAt ? formatDate(item.reviewedAt) : "—"}
              </td>
              <td className="px-4 py-3">
                <StatusBadge status={item.status} />
              </td>
              <td className="px-4 py-3">
                <a
                  href={`/api/plagiarism-check/${item.id}/file`}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
                >
                  <Eye className="h-3.5 w-3.5" />
                  Lihat BAP
                </a>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
