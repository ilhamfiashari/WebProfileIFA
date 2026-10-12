"use client";

import { useT } from "@/i18n/client";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";

/** PDF preview only — the caller decides when to open this (docx/xlsx
 * download instead, see ChatbotMutuDocumentsPanel's openDocument()). */
export function ChatbotMutuDocumentPreviewModal({
  title,
  fileUrl,
  onClose,
}: {
  title: string;
  fileUrl: string;
  onClose: () => void;
}) {
  const t = useT();

  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-99999 bg-gray-900/60" />
        <Dialog.Content className="fixed inset-4 z-99999 flex flex-col overflow-hidden rounded-2xl bg-white shadow-xl dark:bg-gray-900 sm:inset-8 md:inset-12">
          <div className="flex items-center justify-between border-b border-gray-200 px-4 py-3 dark:border-gray-800">
            <Dialog.Title className="truncate text-sm font-semibold text-gray-800 dark:text-white/90">
              {title}
            </Dialog.Title>
            <Dialog.Close
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-white/5"
              aria-label={t("Tutup")}
            >
              <X className="size-4" />
            </Dialog.Close>
          </div>
          <iframe
            src={fileUrl}
            title={title}
            className="h-full w-full flex-1 bg-gray-100 dark:bg-gray-950"
          />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
