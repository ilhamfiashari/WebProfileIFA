"use client";

import { Check, ChevronDown, Clock3, Gauge, LampDesk, MapPin, Monitor, Moon, Pause, Play, RefreshCw, ShieldCheck, Sparkles, Sun } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { LOCALE_COOKIE, LOCALE_COOKIE_MAX_AGE, type Locale } from "@/i18n/config";
import { createT } from "@/i18n/translate";
import { PUBLIC_THEMES, type PublicTheme } from "@/app/(public)/_components/common/theme-provider";
import { useWindowWeather, WeatherLandscape, windowWeatherLabel } from "@/app/(public)/(root)/WeatherWindow";
import { MaintenanceClock, MaintenanceGlobe, MaintenanceMonitor } from "./MaintenanceDesk";
import "@/styles/theme-tokens.css";
import styles from "./MaintenanceScreen.module.css";

type Choice = PublicTheme | "system";
const darkThemes: readonly string[] = ["dark", "cyberpunk", "aurora", "synthwave"];
const themeNames: Record<Choice, [string, string]> = {
  system: ["Otomatis", "Automatic"], light: ["Terang", "Light"], dark: ["Gelap", "Dark"],
  retro: ["Retro", "Retro"], cyberpunk: ["Cyberpunk", "Cyberpunk"], paper: ["Kertas", "Paper"],
  aurora: ["Aurora", "Aurora"], synthwave: ["Synthwave", "Synthwave"],
};

function persistLocale(value: Locale) {
  document.documentElement.lang = value;
  document.cookie = `${LOCALE_COOKIE}=${value}; path=/; max-age=${LOCALE_COOKIE_MAX_AGE}; samesite=lax`;
  void fetch("/api/locale", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ locale: value }) }).catch(() => {});
}

function persistTheme(value: Choice) {
  try { localStorage.setItem("theme", value); } catch { /* The current page still follows the selected mode. */ }
  const root = document.documentElement;
  root.classList.remove(...PUBLIC_THEMES);
  const resolved = value === "system" ? window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light" : value;
  root.classList.add(resolved);
  root.style.colorScheme = darkThemes.includes(resolved) ? "dark" : "light";
}
const copy = {
  id: {
    status: "Status layanan", title: ["Kami sedang", "merawat sistem."],
    description: "Layanan sedang ditingkatkan untuk pengalaman yang lebih cepat, aman, dan nyaman. Kami segera kembali.",
    benefits: [["Performa lebih baik", "Lebih cepat dan stabil"], ["Keamanan terjaga", "Perlindungan data Anda"], ["Pengalaman baru", "Fitur yang lebih nyaman"]],
    estimate: "Perkiraan selesai", ongoing: "Dalam pengerjaan", noSchedule: "Jadwal selesai akan diperbarui.", overdue: "Jadwal sedang diperbarui", checking: "Memeriksa jadwal…",
    minute: "menit", hour: "jam", check: "Periksa kembali", thanks: "Terima kasih sudah menunggu.", theme: "Mode tampilan", language: "Bahasa", pause: "Jeda animasi", play: "Lanjutkan animasi", lamp: "Lampu meja", location: "Perbarui lokasi cuaca", unavailable: "Cuaca belum tersedia", loadingWeather: "Memuat cuaca…",
  },
  en: {
    status: "Service status", title: ["A little maintenance.", "A better experience."],
    description: "We are improving the service to make it faster, safer, and more comfortable to use. We will be back soon.",
    benefits: [["Better performance", "Faster and more stable"], ["Security first", "Keeping your data safe"], ["A better experience", "Thoughtful improvements"]],
    estimate: "Expected completion", ongoing: "Work in progress", noSchedule: "The completion time will be updated.", overdue: "Schedule being updated", checking: "Checking the schedule…",
    minute: "min", hour: "hr", check: "Check availability", thanks: "Thank you for your patience.", theme: "Appearance", language: "Language", pause: "Pause animation", play: "Resume animation", lamp: "Desk lamp", location: "Update weather location", unavailable: "Weather unavailable", loadingWeather: "Loading weather…",
  },
};

export default function MaintenanceScreen({
  locale: initialLocale = "id",
  message,
  endAt,
}: {
  locale?: Locale;
  message?: string;
  endAt?: string | null;
}) {
  const [locale, setLocale] = useState<Locale>(initialLocale);
  const [choice, setChoice] = useState<Choice>("system");
  const [systemDark, setSystemDark] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [lamp, setLamp] = useState(true);
  const [now, setNow] = useState<number | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const weather = useWindowWeather();
  const words = copy[locale];
  // Weather follows local day/night; appearance follows the same OS preference as the main website.
  const night = weather.isNight;
  const theme = choice === "system" ? systemDark ? "dark" : "light" : choice;
  const motionPaused = paused || reduced;
  const finish = endAt ? Date.parse(endAt) : NaN;
  const hasFinish = Number.isFinite(finish);
  const remaining = hasFinish && now !== null ? Math.ceil((finish - now) / 60000) : null;
  const estimate = !hasFinish ? words.ongoing : remaining === null ? words.checking : remaining <= 0 ? words.overdue : remaining < 60 ? `${remaining} ${words.minute}` : `${Math.floor(remaining / 60)} ${words.hour}${remaining % 60 ? ` ${remaining % 60} ${words.minute}` : ""}`;
  const finishLabel = hasFinish ? new Intl.DateTimeFormat(locale === "id" ? "id-ID" : "en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }).format(finish) + " WIB" : null;
  const benefitIcons = [Gauge, ShieldCheck, Sparkles];
  const defaultNotice = "Situs sedang dalam pemeliharaan. Mohon maaf atas ketidaknyamanannya, silakan kembali lagi nanti.";
  const customMessage = message?.trim() && message.trim() !== defaultNotice ? createT(locale)(message.trim()) : null;

  useEffect(() => {
    try {
      const stored = localStorage.getItem("theme");
      if (stored === "system" || PUBLIC_THEMES.some((value) => value === stored)) setChoice(stored as Choice);
    } catch { /* A blocked preference store does not prevent rendering. */ }
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const colorPreference = window.matchMedia("(prefers-color-scheme: dark)");
    const updateColor = () => setSystemDark(colorPreference.matches);
    updateColor();
    colorPreference.addEventListener("change", updateColor);
    const update = () => setReduced(preference.matches);
    update();
    preference.addEventListener("change", update);
    const clock = window.setInterval(() => setNow(Date.now()), 1000);
    setNow(Date.now());
    return () => { window.clearInterval(clock); preference.removeEventListener("change", update); colorPreference.removeEventListener("change", updateColor); };
  }, []);

  useEffect(() => {
    if (!hasFinish) return;
    const delay = Math.max(finish - Date.now(), 0) + 3000;
    if (delay > 2_147_483_647) return;
    let poll: number | undefined;
    const reloadIfVisible = () => { if (document.visibilityState === "visible") window.location.reload(); };
    const start = window.setTimeout(() => {
      reloadIfVisible();
      poll = window.setInterval(reloadIfVisible, 20_000);
    }, delay);
    return () => { window.clearTimeout(start); window.clearInterval(poll); };
  }, [finish, hasFinish]);

  useEffect(() => {
    if (!menuOpen) return;
    const close = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent && event.key !== "Escape") return;
      if (event instanceof MouseEvent && menuRef.current?.contains(event.target as Node)) return;
      setMenuOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", close); };
  }, [menuOpen]);

  const chooseLocale = (value: Locale) => {
    setLocale(value);
    persistLocale(value);
  };
  const chooseTheme = (value: Choice) => {
    setChoice(value); setMenuOpen(false);
    persistTheme(value);
  };

  return (
    <main className={`${styles.page} ${theme}`} data-theme={theme} data-paused={motionPaused} lang={locale}>
      <section className={styles.room} data-night={night} data-lamp={lamp} aria-label={locale === "id" ? "Pemeliharaan layanan IFA" : "IFA service maintenance"}>
        <div className={styles.outside}><WeatherLandscape data={weather} locale={locale} night={night} /></div>
        <div className={styles.windowScrim} aria-hidden="true" />
        <header className={styles.header}>
          <div className={styles.brand}><Image src="/images/logo.png" alt="IFA" width={965} height={400} /><span>{words.status}</span></div>
          <div className={styles.tools}>
            <div className={styles.languages} role="group" aria-label={words.language}>{(["id", "en"] as const).map((value) => <button key={value} type="button" aria-pressed={value === locale} onClick={() => chooseLocale(value)}>{value.toUpperCase()}</button>)}</div>
            <button type="button" className={styles.iconButton} onClick={() => setPaused((value) => !value)} disabled={reduced} aria-label={motionPaused ? words.play : words.pause} aria-pressed={motionPaused} title={motionPaused ? words.play : words.pause}>{motionPaused ? <Play /> : <Pause />}</button>
            <div className={styles.themeControl} ref={menuRef}>
              <button type="button" className={styles.themeButton} aria-label={words.theme} aria-expanded={menuOpen} aria-haspopup="menu" onClick={() => setMenuOpen((value) => !value)}>{night ? <Moon /> : <Sun />}<span>{themeNames[choice][locale === "en" ? 1 : 0]}</span><ChevronDown /></button>
              {menuOpen && <div className={styles.themeMenu} role="menu" aria-label={words.theme}>{(["system", ...PUBLIC_THEMES] as Choice[]).map((value) => <button key={value} type="button" role="menuitemradio" aria-checked={value === choice} onClick={() => chooseTheme(value)}>{value === "system" ? <Monitor /> : darkThemes.includes(value) ? <Moon /> : <Sun />}<span>{themeNames[value][locale === "en" ? 1 : 0]}</span>{value === choice && <Check />}</button>)}</div>}
            </div>
          </div>
        </header>

        <div className={styles.copy}>
          <h1>{words.title.map((line) => <span key={line}>{line}{" "}</span>)}</h1>
          <p className={styles.description}>{customMessage ?? words.description}</p>
          <ul className={styles.benefits}>{words.benefits.map(([title, detail], index) => { const Icon = benefitIcons[index]; return <li key={title}><Icon aria-hidden="true" /><div><strong>{title}</strong><span>{detail}</span></div></li>; })}</ul>
        </div>

        <aside className={styles.estimate} aria-label={words.estimate}>
          <Clock3 aria-hidden="true" /><div><span>{words.estimate}</span><strong>{estimate}</strong><small>{finishLabel ?? words.noSchedule}</small></div>
          <div className={styles.activity} role="progressbar" aria-label={words.ongoing}><i /></div>
        </aside>

        <div className={styles.studio}>
          <div className={styles.deskPlane}>
            <Image src="/images/maintenance/workspace.webp" alt="" width={1586} height={992} className={styles.deskArtwork} priority unoptimized draggable={false} />
            <span className={styles.lampLight} aria-hidden="true" /><span className={styles.lampPool} aria-hidden="true" />
            <MaintenanceMonitor locale={locale} paused={motionPaused} />
            <MaintenanceClock locale={locale} paused={motionPaused} />
            <MaintenanceGlobe paused={motionPaused} />
            <div className={styles.routerLeds} aria-hidden="true"><i /><i /><i /><i /></div>
            <div className={styles.keyboardLight} aria-hidden="true" />
            <svg viewBox="0 0 100 100" className={styles.networkMap} aria-hidden="true"><path d="M8 65 Q25 8 46 43 Q64 16 91 57" /><path d="M8 65 Q45 81 91 57" />{[[8,65],[28,29],[46,43],[69,35],[91,57]].map(([cx,cy], i) => <circle key={cx} cx={cx} cy={cy} r="2" style={{ animationDelay: `${i * .7}s` }} />)}</svg>
            <button className={styles.physicalLamp} type="button" aria-label={words.lamp} aria-pressed={lamp} title={words.lamp} onClick={() => setLamp((value) => !value)} />
          </div>
        </div>

        <footer className={styles.footer}>
          <button type="button" className={styles.weatherStatus} onClick={weather.locate} title={words.location}><MapPin aria-hidden="true" /><span>{weather.locationName ?? (locale === "en" ? "Area name unavailable" : "Nama daerah belum tersedia")}<small>{weather.weather ? `${Math.round(weather.weather.temperature)}°C · ${windowWeatherLabel(weather.scene, locale, weather.intensity)}` : weather.loading ? words.loadingWeather : words.unavailable}</small></span></button>
          <div className={styles.footerActions}><button type="button" className={styles.iconButton} aria-label={words.lamp} aria-pressed={lamp} title={words.lamp} onClick={() => setLamp((value) => !value)}><LampDesk /></button><button type="button" className={styles.retry} onClick={() => window.location.reload()}><RefreshCw aria-hidden="true" />{words.check}</button></div>
          <span className={styles.thanks}>{words.thanks}</span>
        </footer>
      </section>
    </main>
  );
}
