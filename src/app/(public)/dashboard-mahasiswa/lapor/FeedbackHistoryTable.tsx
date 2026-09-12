"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { useState } from "react";
import type { MyFeedbackReport } from "@/utils/api";

function formatDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(value));
}

const STATUS_STYLES: Record<string, string> = {
  Baru: "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400",
  Ditinjau: "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-400",
  Selesai: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400",
};

const TYPE_STYLES: Record<string, string> = {
  Bug: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-400",
  "Saran Fitur": "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-400",
};

function Pill({ label, className }: { label: string; className?: string }) {
  return (
    <span
      className={`rounded-full px-2.5 py-1 text-xs font-semibold ${className ?? "bg-muted text-muted-foreground"}`}
    >
      {label}
    </span>
  );
}

export function FeedbackHistoryTable({ items }: { items: MyFeedbackReport[] }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const active = items.find((item) => item.id === openId) ?? null;

  if (items.length === 0) {
    return (
      <p className="mt-4 rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
        Belum ada laporan yang dikirim.
      </p>
    );
  }

  return (
    <>
      <div className="mt-4 overflow-x-auto rounded-2xl border border-border">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
              <th className="px-4 py-3">No</th>
              <th className="px-4 py-3">Tanggal</th>
              <th className="px-4 py-3">Jenis</th>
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
                <td className="px-4 py-3">
                  <Pill label={item.type} className={TYPE_STYLES[item.type]} />
                </td>
                <td className="px-4 py-3">
                  <Pill label={item.status} className={STATUS_STYLES[item.status]} />
                </td>
                <td className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => setOpenId(item.id)}
                    className="text-xs font-semibold text-primary hover:underline"
                  >
                    Detail
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Dialog.Root open={!!active} onOpenChange={(open) => !open && setOpenId(null)}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 grid w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 gap-4 rounded-2xl border border-border bg-background p-6 shadow-xl">
            {active && (
              <>
                <div className="flex items-center justify-between">
                  <Dialog.Title className="text-sm font-semibold text-foreground">
                    Detail Laporan
                  </Dialog.Title>
                  <Dialog.Close
                    className="rounded-full p-1.5 text-muted-foreground hover:bg-accent"
                    aria-label="Tutup"
                  >
                    <X className="h-4 w-4" />
                  </Dialog.Close>
                </div>
                <div className="flex items-center gap-2">
                  <Pill label={active.type} className={TYPE_STYLES[active.type]} />
                  <Pill label={active.status} className={STATUS_STYLES[active.status]} />
                  <span className="text-xs text-muted-foreground">{formatDate(active.createdAt)}</span>
                </div>
                <p className="whitespace-pre-wrap text-sm text-foreground">{active.message}</p>
                {active.screenshotName && (
                  // eslint-disable-next-line @next/next/no-img-element -- own-uploaded screenshot streamed from the backend, not worth next/image's remote-host config
                  <img
                    src={`/api/feedback-reports/me/${active.id}/screenshot`}
                    alt="Screenshot laporan"
                    className="max-h-80 w-full rounded-lg border border-border object-contain"
                  />
                )}
              </>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
