import Link from "next/link";

import { getT } from "@/i18n/server";

// Catches a URL that matches no route at all (outside every route group, so
// none of the app's Tailwind/theme CSS is guaranteed loaded here) — inline
// styles keep it looking right regardless. Distinct from
// (public)/not-found.tsx, which only fires for a route that exists but
// throws notFound() (e.g. a hidden menu's page).
export default async function RootNotFound() {
  const { t } = await getT();
  return (
    <div
      style={{
        fontFamily:
          'system-ui,"Segoe UI",Roboto,Helvetica,Arial,sans-serif,"Apple Color Emoji","Segoe UI Emoji"',
        height: "100vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        textAlign: "center",
      }}
    >
      <h1 style={{ margin: 0, fontSize: 24, fontWeight: 500 }}>404</h1>
      <p style={{ margin: 0, fontSize: 14, color: "#666" }}>{t("Halaman ini tidak ditemukan.")}</p>
      <Link href="/" style={{ marginTop: 8, fontSize: 14, color: "#0070f3" }}>
        {t("← Kembali ke situs")}
      </Link>
    </div>
  );
}
