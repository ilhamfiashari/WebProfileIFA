"use client";

import { useEffect } from "react";

import { useT } from "@/i18n/client";
import ErrorScreen from "./ErrorScreen";

export default function ServerErrorScreen({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useT();
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <ErrorScreen
      code="500"
      title={t("Terjadi Kesalahan")}
      description={t(
        "Maaf, terjadi kendala saat memuat halaman ini. Silakan coba lagi beberapa saat lagi. Jika masalah berlanjut, hubungi admin dan sertakan kode referensi di bawah.",
      )}
      onRetry={reset}
      reference={error.digest}
    />
  );
}
