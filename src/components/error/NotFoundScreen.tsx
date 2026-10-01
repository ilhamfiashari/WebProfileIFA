"use client";

import { useT } from "@/i18n/client";
import ErrorScreen from "./ErrorScreen";

export default function NotFoundScreen() {
  const t = useT();
  return (
    <ErrorScreen
      code="404"
      title={t("Halaman Tidak Ditemukan")}
      description={t(
        "Maaf, halaman yang Anda cari tidak tersedia atau mungkin telah dipindahkan. Silakan periksa kembali alamat URL atau kembali ke halaman utama.",
      )}
    />
  );
}
