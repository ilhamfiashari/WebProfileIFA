"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

import { useT } from "@/i18n/client";
import { msg } from "@/i18n/translate";

// Rendered from not-found.tsx, error.tsx and global-error.tsx — some of which
// sit outside every route group, where no app CSS is guaranteed to be loaded.
// Styling is therefore self-contained (one <style> block, no Tailwind classes)
// and follows the visitor's theme: the `dark` class next-themes puts on <html>,
// or the OS preference when no theme has been chosen.

type Props = {
  code: string;
  title: string;
  description: string;
  /** Renders a "Try again" button wired to the error boundary's reset(). */
  onRetry?: () => void;
  /** Error reference (Next's digest), shown so a report can be traced in logs. */
  reference?: string;
};

function homeFor(pathname: string | null): { href: string; label: string } {
  if (pathname?.startsWith("/admin-ifa")) {
    return { href: "/admin-ifa", label: msg("Kembali ke Panel Admin") };
  }
  if (pathname?.startsWith("/dashboard-mahasiswa")) {
    return { href: "/dashboard-mahasiswa", label: msg("Kembali ke Dashboard") };
  }
  return { href: "/", label: msg("Kembali ke Beranda") };
}

const STYLES = `
.err-screen{
  --err-bg:#f8f9fc;--err-fg:#0f172a;--err-muted:#5b6478;--err-border:#dfe3ec;
  --err-card:#ffffff;--err-accent:#3b5bf5;--err-accent-fg:#ffffff;--err-track:#e3e7f4;
  min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px 16px;
  background:var(--err-bg);color:var(--err-fg);box-sizing:border-box;
  font-family:system-ui,-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;
}
html.dark .err-screen{
  --err-bg:#0b1020;--err-fg:#f1f4fb;--err-muted:#9aa4bd;--err-border:#27304a;
  --err-card:#121935;--err-accent:#6f8bff;--err-accent-fg:#0b1020;--err-track:#222b4a;
}
@media (prefers-color-scheme:dark){
  html:not(.light):not(.dark) .err-screen{
    --err-bg:#0b1020;--err-fg:#f1f4fb;--err-muted:#9aa4bd;--err-border:#27304a;
    --err-card:#121935;--err-accent:#6f8bff;--err-accent-fg:#0b1020;--err-track:#222b4a;
  }
}
.err-screen *{box-sizing:border-box}
.err-body{width:100%;max-width:520px;text-align:center}
.err-code{margin:0;font-size:clamp(72px,18vw,120px);font-weight:800;line-height:1;letter-spacing:-0.04em}
.err-bar{margin:14px auto 28px;width:112px;height:6px;border-radius:999px;background:var(--err-track);overflow:hidden}
.err-bar::after{content:"";display:block;width:42%;height:100%;border-radius:999px;background:var(--err-accent);animation:err-slide 2.4s ease-in-out infinite alternate}
@keyframes err-slide{from{transform:translateX(0)}to{transform:translateX(138%)}}
@media (prefers-reduced-motion:reduce){.err-bar::after{animation:none}}
.err-title{margin:0 0 12px;font-size:clamp(22px,5vw,30px);font-weight:700;line-height:1.25}
.err-desc{margin:0 auto;max-width:440px;font-size:15px;line-height:1.65;color:var(--err-muted)}
.err-actions{margin-top:32px;display:flex;flex-wrap:wrap;gap:12px;justify-content:center}
.err-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:44px;padding:0 20px;
  border-radius:10px;font:inherit;font-size:14px;font-weight:600;text-decoration:none;cursor:pointer;
  border:1px solid var(--err-border);background:var(--err-card);color:var(--err-fg);
  transition:transform .15s,box-shadow .15s,background .15s}
.err-btn:hover{transform:translateY(-1px);box-shadow:0 4px 14px rgba(15,23,42,.12)}
.err-btn:focus-visible{outline:2px solid var(--err-accent);outline-offset:2px}
.err-btn--primary{background:var(--err-accent);border-color:var(--err-accent);color:var(--err-accent-fg)}
.err-btn svg{width:18px;height:18px;flex:none}
.err-ref{margin:28px 0 0;font-size:12px;color:var(--err-muted)}
.err-ref code{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;padding:2px 6px;border-radius:6px;background:var(--err-track)}
`;

const iconProps = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  viewBox: "0 0 24 24",
  "aria-hidden": true,
} as const;

export default function ErrorScreen({ code, title, description, onRetry, reference }: Props) {
  const t = useT();
  const router = useRouter();
  const home = homeFor(usePathname());

  return (
    <main className="err-screen">
      <style>{STYLES}</style>
      <div className="err-body" role="alert">
        <p className="err-code" aria-label={`Error ${code}`}>
          {code}
        </p>
        <div className="err-bar" aria-hidden="true" />
        <h1 className="err-title">{title}</h1>
        <p className="err-desc">{description}</p>

        <div className="err-actions">
          {onRetry ? (
            <button type="button" className="err-btn err-btn--primary" onClick={onRetry}>
              <svg {...iconProps}>
                <path d="M21 12a9 9 0 1 1-3-6.7L21 8" />
                <path d="M21 3v5h-5" />
              </svg>
              {t("Coba Lagi")}
            </button>
          ) : (
            <Link href={home.href} className="err-btn err-btn--primary">
              <svg {...iconProps}>
                <path d="M3 10.5 12 3l9 7.5" />
                <path d="M5 9.5V21h14V9.5" />
              </svg>
              {t(home.label)}
            </Link>
          )}
          {onRetry ? (
            <Link href={home.href} className="err-btn">
              {t(home.label)}
            </Link>
          ) : (
            <button type="button" className="err-btn" onClick={() => router.back()}>
              <svg {...iconProps}>
                <path d="M19 12H5" />
                <path d="m12 19-7-7 7-7" />
              </svg>
              {t("Halaman Sebelumnya")}
            </button>
          )}
        </div>

        {reference ? (
          <p className="err-ref">
            {t("Kode referensi")}: <code>{reference}</code>
          </p>
        ) : null}
      </div>
    </main>
  );
}
