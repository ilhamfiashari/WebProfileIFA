"use client";

import { useT } from "@/i18n/client";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { useEffect, useState } from "react";

type MediaEntry = {
  filename: string;
  url: string;
  uploadedAt: string;
};

export default function MediaPickerModal({
  open,
  onOpenChange,
  onSelect,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (url: string) => void;
}) {
  const t = useT();
  const [items, setItems] = useState<MediaEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    setError("");
    fetch("/api/admin/uploads/images")
      .then((res) => {
        if (!res.ok) throw new Error(t("Gagal memuat media"));
        return res.json();
      })
      .then((data: MediaEntry[]) => setItems(data))
      .catch(() => setError(t("Gagal memuat daftar media.")))
      .finally(() => setLoading(false));
  }, [open, t]);

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50 data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 grid w-[calc(100%-2rem)] max-w-2xl -translate-x-1/2 -translate-y-1/2 gap-4 rounded-2xl border border-gray-200 bg-white p-6 shadow-xl dark:border-gray-800 dark:bg-gray-900">
          <div className="flex items-center justify-between">
            <Dialog.Title className="text-base font-semibold text-gray-800 dark:text-white/90">
              {t("Pilih dari Media")}
            </Dialog.Title>
            <Dialog.Close
              className="rounded-full p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-white/5 dark:hover:text-gray-300"
              aria-label={t("Tutup")}
            >
              <X className="h-4 w-4" />
            </Dialog.Close>
          </div>

          {loading && <p className="text-sm text-gray-500 dark:text-gray-400">{t("Memuat…")}</p>}
          {error && <p className="text-sm text-error-500">{error}</p>}
          {!loading && !error && items.length === 0 && (
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {t("Belum ada gambar yang pernah diunggah.")}
            </p>
          )}

          {items.length > 0 && (
            <div className="grid max-h-96 grid-cols-3 gap-3 overflow-y-auto sm:grid-cols-4">
              {items.map((item) => (
                <button
                  key={item.filename}
                  type="button"
                  onClick={() => {
                    onSelect(item.url);
                    onOpenChange(false);
                  }}
                  className="group relative aspect-square overflow-hidden rounded-lg border border-gray-200 focus:outline-hidden focus:ring-3 focus:ring-brand-500/20 dark:border-gray-800"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- admin-only thumbnail grid */}
                  <img
                    src={item.url}
                    alt=""
                    className="h-full w-full object-cover transition group-hover:opacity-80"
                  />
                </button>
              ))}
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
