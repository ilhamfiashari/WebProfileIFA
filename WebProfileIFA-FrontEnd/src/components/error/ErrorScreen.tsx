"use client";

import {
  Check,
  Laptop,
  Moon,
  Music,
  Palette as PaletteIcon,
  Scroll,
  Sparkles,
  SunMedium,
  Wrench,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import {
  LOCALES,
  LOCALE_COOKIE,
  LOCALE_COOKIE_MAX_AGE,
  LOCALE_LABELS,
  type Locale,
} from "@/i18n/config";
import { detectLocale } from "@/i18n/detect";
import { intlTag } from "@/i18n/config";
import { createT } from "@/i18n/translate";
import { backTarget } from "@/lib/navigationTrail";

// Rendered from not-found.tsx, error.tsx and global-error.tsx — some of which
// sit outside every route group (or even the root layout), where no app CSS or
// provider is guaranteed. So this screen is self-contained: it paints the full
// viewport itself, reads the visitor's saved theme ("theme" in localStorage,
// the same key the app's ThemeProvider uses) and language (the "lang" cookie),
// and offers its own switches for both.

type Kind = "notFound" | "serverError" | "maintenance";

type Props = {
  kind: Kind;
  /** Known on the server for not-found; otherwise detected on mount. */
  initialLocale?: Locale;
  /** Renders a "Try again" button wired to the error boundary's reset(). */
  onRetry?: () => void;
  /** Error reference (Next's digest), shown so a report can be traced in logs. */
  reference?: string;
  /** Overrides the kind's built-in description — used by maintenance mode's admin-set message. */
  description?: string;
  /** ISO datetime, shown as an expected-back time for the maintenance kind. */
  endAt?: string | null;
};

const THEME_KEY = "theme";
const THEMES = [
  "light",
  "dark",
  "retro",
  "cyberpunk",
  "paper",
  "aurora",
  "synthwave",
] as const;
type Theme = (typeof THEMES)[number];
const DARK_THEMES = new Set<Theme>([
  "dark",
  "cyberpunk",
  "aurora",
  "synthwave",
]);

type Palette = {
  bg: string;
  fg: string;
  muted: string;
  border: string;
  card: string;
  accent: string;
  accentFg: string;
};

// Mirrors the theme tokens in (public)/public.css.
const PALETTES: Record<Theme, Palette> = {
  light: {
    bg: "#f8f9fc",
    fg: "#0f172a",
    muted: "#5b6478",
    border: "#dfe3ec",
    card: "#ffffff",
    accent: "#3b5bf5",
    accentFg: "#ffffff",
  },
  dark: {
    bg: "#0b1020",
    fg: "#f1f4fb",
    muted: "#9aa4bd",
    border: "#27304a",
    card: "#121935",
    accent: "#6f8bff",
    accentFg: "#0b1020",
  },
  retro: {
    bg: "hsl(39 70% 90%)",
    fg: "hsl(20 80% 20%)",
    muted: "hsl(20 40% 30%)",
    border: "hsl(20 40% 70%)",
    card: "hsl(39 60% 85%)",
    accent: "hsl(20 80% 50%)",
    accentFg: "hsl(39 100% 97%)",
  },
  cyberpunk: {
    bg: "hsl(235 85% 8%)",
    fg: "hsl(180 100% 75%)",
    muted: "hsl(180 70% 55%)",
    border: "hsl(326 100% 60%)",
    card: "hsl(235 80% 12%)",
    accent: "hsl(326 100% 60%)",
    accentFg: "hsl(235 100% 98%)",
  },
  paper: {
    bg: "hsl(40 30% 95%)",
    fg: "hsl(25 50% 20%)",
    muted: "hsl(25 30% 40%)",
    border: "hsl(25 30% 80%)",
    card: "hsl(35 25% 92%)",
    accent: "hsl(25 95% 40%)",
    accentFg: "hsl(40 30% 98%)",
  },
  aurora: {
    bg: "hsl(220 40% 10%)",
    fg: "hsl(160 100% 90%)",
    muted: "hsl(160 70% 70%)",
    border: "hsl(280 80% 60%)",
    card: "hsl(220 35% 15%)",
    accent: "hsl(160 100% 50%)",
    accentFg: "hsl(220 40% 10%)",
  },
  synthwave: {
    bg: "hsl(260 15% 10%)",
    fg: "hsl(330 100% 90%)",
    muted: "hsl(330 70% 70%)",
    border: "hsl(300 100% 60%)",
    card: "hsl(260 15% 15%)",
    accent: "hsl(300 100% 60%)",
    accentFg: "hsl(260 15% 10%)",
  },
};

const vars = (p: Palette, dark: boolean) =>
  `--err-bg:${p.bg};--err-fg:${p.fg};--err-muted:${p.muted};--err-border:${p.border};--err-card:${p.card};--err-accent:${p.accent};--err-accent-fg:${p.accentFg};color-scheme:${dark ? "dark" : "light"};`;

const NO_THEME_CLASS = THEMES.map((name) => `:not(.${name})`).join("");

// The theme class on <html> wins; before one is applied (or when the visitor
// follows the system) the OS preference decides.
const THEME_CSS =
  `html{${vars(PALETTES.light, false)}}` +
  `@media (prefers-color-scheme:dark){html${NO_THEME_CLASS}{${vars(PALETTES.dark, true)}}}` +
  THEMES.map(
    (name) => `html.${name}{${vars(PALETTES[name], DARK_THEMES.has(name))}}`,
  ).join("");

const STYLES = `${THEME_CSS}
html,body{margin:0;padding:0;height:100%;overflow:hidden;overscroll-behavior:none;background:var(--err-bg)}
.err-screen{position:fixed;inset:0;z-index:9999;display:flex;flex-direction:column;
  padding:clamp(16px,4vw,48px);overflow:auto;background:color-mix(in srgb,var(--err-bg) 90%,var(--err-accent));color:var(--err-fg);box-sizing:border-box;
  font-family:system-ui,-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif}
.err-screen *{box-sizing:border-box}
.err-header{display:flex;justify-content:space-between;align-items:center;gap:12px;width:min(1100px,100%);margin:0 auto 24px}
.err-brand{display:inline-flex;align-items:center;border-radius:8px}
.err-brand img{display:block;width:94px;height:auto}
.err-tools{z-index:1;display:flex;align-items:center;gap:8px}
.err-header :focus-visible{outline:2px solid var(--err-accent);outline-offset:3px}
.err-seg{display:inline-flex;padding:2px;border:1px solid var(--err-border);border-radius:10px;background:var(--err-card)}
.err-seg button{border:0;border-radius:8px;padding:6px 10px;font:inherit;font-size:12px;font-weight:700;letter-spacing:.04em;
  background:transparent;color:var(--err-muted);cursor:pointer}
.err-seg button[aria-pressed="true"]{background:var(--err-accent);color:var(--err-accent-fg)}
.err-icon-btn{display:inline-flex;align-items:center;justify-content:center;width:36px;height:36px;border-radius:10px;
  border:1px solid var(--err-border);background:var(--err-card);color:var(--err-fg);cursor:pointer}
.err-icon-btn:hover,.err-seg button:hover{filter:brightness(.97)}
.err-icon-btn svg{width:18px;height:18px}
.err-menu-wrap{position:relative}
.err-menu{position:absolute;top:calc(100% + 8px);right:0;min-width:176px;padding:6px;border-radius:12px;
  border:1px solid var(--err-border);background:var(--err-card);box-shadow:0 12px 32px rgba(0,0,0,.28);text-align:left}
.err-menu-sep{height:1px;margin:6px 4px;background:var(--err-border)}
.err-menu-item{display:flex;align-items:center;gap:10px;width:100%;padding:8px 10px;border:0;border-radius:8px;
  background:transparent;color:var(--err-fg);font:inherit;font-size:14px;cursor:pointer;text-align:left}
.err-menu-item:hover,.err-menu-item:focus-visible{background:color-mix(in srgb,var(--err-fg) 10%,transparent);outline:none}
.err-menu-item svg{width:16px;height:16px;flex:none}
.err-menu-item .err-menu-check{margin-left:auto;color:var(--err-accent)}
.err-panel{width:min(1100px,100%);display:grid;grid-template-columns:minmax(0,1.14fr) minmax(0,1fr);
  margin:auto;overflow:hidden;border-radius:clamp(18px,3vw,34px);background:var(--err-card)}
.err-body{min-width:0;display:flex;flex-direction:column;justify-content:center;padding:clamp(26px,5vw,68px)}
.err-scene{position:relative;isolation:isolate;overflow:hidden;min-height:360px;display:grid;place-items:center;
  color:#e9f8ff;background:radial-gradient(ellipse at 50% 53%,#173866 0%,#10213e 49%,#0b172c 90%)}
.err-radar{position:absolute;left:50%;top:50%;width:clamp(208px,32vw,330px);aspect-ratio:1;transform:translate(-50%,-50%);
  border-radius:50%;border:1px solid #78ccfa69;
  background:repeating-radial-gradient(circle closest-side,transparent 0 24%,#78ccfa40 25%,transparent 25.5%),
    linear-gradient(90deg,transparent calc(50% - .5px),#78ccfa30 50%,transparent calc(50% + .5px)),
    linear-gradient(0deg,transparent calc(50% - .5px),#78ccfa30 50%,transparent calc(50% + .5px))}
.err-radar::before{content:"";position:absolute;inset:0;border-radius:50%;
  background:conic-gradient(from 20deg,transparent 0deg,#58cef15c 70deg,transparent 71deg);
  animation:err-sweep 12s linear 2}
.err-radar::after{content:"";position:absolute;width:6px;aspect-ratio:1;top:20%;right:24%;border-radius:50%;background:#99eaff;
  box-shadow:-147px 141px 0 -1px #8f9fff,17px 133px 0 -1px #99eaff}
@keyframes err-sweep{to{transform:rotate(1turn)}}
.err-code{z-index:1;margin:0;line-height:.95;letter-spacing:-.07em;font-size:clamp(78px,10vw,144px);font-weight:750;
  text-shadow:0 3px 24px #0a183a}
.err-status{margin:0 0 12px;font-size:13px;font-weight:650;color:var(--err-muted)}
.err-title{margin:0 0 16px;font-size:clamp(30px,4vw,51px);font-weight:750;line-height:1.04;letter-spacing:-.035em;text-wrap:balance}
.err-desc{margin:0;max-width:44ch;font-size:clamp(15px,1.4vw,17px);line-height:1.65;color:var(--err-muted)}
.err-actions{margin-top:28px;display:flex;flex-wrap:wrap;gap:10px}
@media(max-width:720px){
  .err-header{margin-bottom:18px}
  .err-panel{grid-template-columns:minmax(0,1fr)}
  .err-scene{min-height:clamp(180px,52vw,250px);grid-row:1}
  .err-radar{width:clamp(160px,46vw,210px)}
  .err-radar::after{box-shadow:-90px 86px 0 -1px #8f9fff}
}
@media(prefers-reduced-motion:reduce){
  .err-radar::before{animation:none}
  .err-screen .err-btn{transition:none;transform:none}
}
.err-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:44px;padding:0 20px;
  border-radius:10px;font:inherit;font-size:14px;font-weight:600;text-decoration:none;cursor:pointer;
  border:1px solid var(--err-border);background:var(--err-card);color:var(--err-fg);
  transition:transform .15s,box-shadow .15s}
.err-btn:hover{transform:translateY(-1px);box-shadow:0 4px 14px rgba(15,23,42,.14)}
.err-btn:focus-visible,.err-icon-btn:focus-visible,.err-seg button:focus-visible{outline:2px solid var(--err-accent);outline-offset:2px}
.err-btn--primary{background:var(--err-accent);border-color:var(--err-accent);color:var(--err-accent-fg)}
.err-btn svg{width:18px;height:18px;flex:none}
.err-ref{margin:28px 0 0;font-size:12px;color:var(--err-muted)}
.err-ref code{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;padding:2px 6px;border-radius:6px;background:color-mix(in srgb,var(--err-fg) 12%,transparent)}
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

function homeFor(pathname: string): { href: string; label: string } {
  if (pathname.startsWith("/admin-ifa")) {
    return { href: "/admin-ifa", label: "Kembali ke Panel Admin" };
  }
  if (pathname.startsWith("/dashboard-mahasiswa")) {
    return { href: "/dashboard-mahasiswa", label: "Kembali ke Dashboard" };
  }
  return { href: "/", label: "Kembali ke Beranda" };
}

const isTheme = (value: unknown): value is Theme =>
  THEMES.some((name) => name === value);

function persistLocale(next: Locale) {
  document.documentElement.lang = next;
  document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=${LOCALE_COOKIE_MAX_AGE}; samesite=lax`;
  // Best effort: also saves the choice on a signed-in student's account.
  fetch("/api/locale", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ locale: next }),
  }).catch(() => undefined);
}

type Choice = Theme | "system";

// Same choices, order and icons as the site's own theme menu.
const THEME_MENU: {
  value: Choice;
  label: string;
  icon: LucideIcon;
  separated?: boolean;
}[] = [
  { value: "light", label: "Light", icon: SunMedium },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "retro", label: "Retro", icon: PaletteIcon, separated: true },
  { value: "cyberpunk", label: "Cyberpunk", icon: Zap },
  { value: "paper", label: "Paper", icon: Scroll },
  { value: "aurora", label: "Aurora", icon: Sparkles },
  { value: "synthwave", label: "Synthwave", icon: Music },
  { value: "system", label: "System", icon: Laptop, separated: true },
];

/** Applies a choice the way the app's ThemeProvider does: a theme class on
 * <html>, with "system" resolved to light or dark right now. */
function applyChoice(choice: Choice) {
  const theme: Theme =
    choice === "system"
      ? window.matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light"
      : choice;
  const root = document.documentElement;
  root.classList.remove(...THEMES);
  root.classList.add(theme);
  root.style.colorScheme = DARK_THEMES.has(theme) ? "dark" : "light";
}

function saveChoice(choice: Choice) {
  try {
    window.localStorage.setItem(THEME_KEY, choice);
  } catch {
    // Not persisted, still applied for this view.
  }
}

export default function ErrorScreen({
  kind,
  initialLocale,
  onRetry,
  reference,
  description: descriptionOverride,
  endAt,
}: Props) {
  const [locale, setLocale] = useState<Locale>(initialLocale ?? "id");
  const [choice, setChoice] = useState<Choice>("system");
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const [location, setLocation] = useState({
    path: "/",
    back: null as string | null,
  });
  const t = useMemo(() => createT(locale), [locale]);

  useLayoutEffect(() => {
    if (!initialLocale) setLocale(detectLocale());

    // A saved theme is applied here because outside the route groups no
    // ThemeProvider exists to do it; "system"/unset is left to the CSS.
    let stored: string | null = null;
    try {
      stored = window.localStorage.getItem(THEME_KEY);
    } catch {
      // Storage blocked — fall through to the system theme.
    }
    const saved: Choice = isTheme(stored) ? stored : "system";
    applyChoice(saved);
    setChoice(saved);

    const path = window.location.pathname;
    setLocation({ path, back: backTarget(path + window.location.search) });
  }, [initialLocale]);

  const chooseLocale = (next: Locale) => {
    if (next === locale) return;
    setLocale(next);
    persistLocale(next);
  };

  const chooseTheme = (next: Choice) => {
    saveChoice(next);
    applyChoice(next);
    setChoice(next);
    setMenuOpen(false);
  };

  useEffect(() => {
    if (!menuOpen) return;
    const close = (event: Event) => {
      if (event instanceof KeyboardEvent && event.key !== "Escape") return;
      if (
        event instanceof MouseEvent &&
        menuRef.current?.contains(event.target as Node)
      )
        return;
      setMenuOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [menuOpen]);

  const ActiveIcon =
    THEME_MENU.find((item) => item.value === choice)?.icon ?? Laptop;
  const home = homeFor(location.path);
  const code = kind === "notFound" ? "404" : kind === "serverError" ? "500" : null;
  const title =
    kind === "notFound"
      ? t("Halaman Tidak Ditemukan")
      : kind === "serverError"
        ? t("Terjadi Kesalahan")
        : t("Sedang Pemeliharaan");
  const description =
    (descriptionOverride ? t(descriptionOverride) : undefined) ??
    (kind === "notFound"
      ? t(
          "Maaf, halaman yang Anda cari tidak tersedia atau mungkin telah dipindahkan. Silakan periksa kembali alamat URL atau kembali ke halaman utama.",
        )
      : kind === "serverError"
        ? t(
            "Maaf, terjadi kendala saat memuat halaman ini. Silakan coba lagi beberapa saat lagi. Jika masalah berlanjut, hubungi admin dan sertakan kode referensi di bawah.",
          )
        : t(
            "Situs sedang dalam pemeliharaan. Mohon maaf atas ketidaknyamanannya, silakan kembali lagi nanti.",
          ));
  const endAtLabel =
    kind === "maintenance" && endAt
      ? (() => {
          const date = new Date(endAt);
          return Number.isNaN(date.getTime())
            ? null
            : new Intl.DateTimeFormat(intlTag(locale), {
                dateStyle: "long",
                timeStyle: "short",
              }).format(date);
        })()
      : null;

  const homeIcon = (
    <svg {...iconProps}>
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5 9.5V21h14V9.5" />
    </svg>
  );

  return (
    <main className="err-screen" lang={locale}>
      <style>{STYLES}</style>

      <header className="err-header">
        {/* Recover through a full navigation even if the router failed. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a className="err-brand" href="/" aria-label={t("Kembali ke Beranda")}>
          {/* A static URL keeps the logo independent of Next's image optimizer. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/logo.png" width="965" height="400" alt="IFA" />
        </a>
        <div className="err-tools">
          <div className="err-seg" role="group" aria-label={t("Bahasa")}>
            {LOCALES.map((code) => (
              <button
                key={code}
                type="button"
                aria-pressed={locale === code}
                title={LOCALE_LABELS[code]}
                onClick={() => chooseLocale(code)}
              >
                {code.toUpperCase()}
              </button>
            ))}
          </div>
          <div className="err-menu-wrap" ref={menuRef}>
            <button
              type="button"
              className="err-icon-btn"
              onClick={() => setMenuOpen((open) => !open)}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-label={t("Toggle theme")}
              title={t("Toggle theme")}
            >
              <ActiveIcon aria-hidden="true" />
            </button>
            {menuOpen && (
              <div className="err-menu" role="menu">
                {THEME_MENU.map(({ value, label, icon: Icon, separated }) => (
                  <div key={value} role="none">
                    {separated && (
                      <div className="err-menu-sep" role="separator" />
                    )}
                    <button
                      type="button"
                      role="menuitemradio"
                      aria-checked={choice === value}
                      className="err-menu-item"
                      onClick={() => chooseTheme(value)}
                    >
                      <Icon aria-hidden="true" />
                      <span>{t(label)}</span>
                      {choice === value && (
                        <Check className="err-menu-check" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </header>

      <section className="err-panel" aria-labelledby="err-title">
        <div className="err-body">
          {code && <p className="err-status">HTTP {code}</p>}
          <h1 className="err-title" id="err-title">{title}</h1>
          <p className="err-desc">{description}</p>
          {endAtLabel && (
            <p className="err-desc" style={{ marginTop: 12 }}>
              {t("Diperkirakan selesai: {date}", { date: endAtLabel })}
            </p>
          )}

          {kind !== "maintenance" && (
            <div className="err-actions">
              {onRetry ? (
                <button
                  type="button"
                  className="err-btn err-btn--primary"
                  onClick={onRetry}
                >
                  <svg {...iconProps}>
                    <path d="M21 12a9 9 0 1 1-3-6.7L21 8" />
                    <path d="M21 3v5h-5" />
                  </svg>
                  {t("Coba Lagi")}
                </button>
              ) : (
                // A full navigation (not client-side routing): error boundaries can
                // sit above the router, and it also clears any broken client state.
                <a href={home.href} className="err-btn err-btn--primary">
                  {homeIcon}
                  {t(home.label)}
                </a>
              )}
              {onRetry && (
                <a href={home.href} className="err-btn">
                  {t(home.label)}
                </a>
              )}
              {location.back && (
                <a href={location.back} className="err-btn">
                  <svg {...iconProps}>
                    <path d="M19 12H5" />
                    <path d="m12 19-7-7 7-7" />
                  </svg>
                  {t("Halaman Sebelumnya")}
                </a>
              )}
            </div>
          )}

          {reference ? (
            <p className="err-ref">
              {t("Kode referensi")} <code>{reference}</code>
            </p>
          ) : null}
        </div>
        <div className="err-scene" aria-hidden="true">
          <div className="err-radar" />
          {code ? <span className="err-code">{code}</span> : <Wrench size={64} strokeWidth={1.5} />}
        </div>
      </section>
    </main>
  );
}
