"use client";

import {
  ALargeSmall,
  Accessibility,
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  ArrowUpDown,
  AudioLines,
  BookOpenText,
  CaseSensitive,
  Contrast,
  Droplets,
  Focus,
  Hourglass,
  ImageOff,
  Info,
  type LucideIcon,
  MousePointer2,
  MoveHorizontal,
  RotateCcw,
  Type,
  Underline,
  X,
} from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

import { useLocale, useT } from "@/i18n/client";
import { cn } from "../../_lib/utils";
import {
  A11Y_DEFAULTS,
  A11Y_RANGE,
  type A11yKey,
  type A11yPrefs,
  applyPrefs,
  clearAppliedPrefs,
  loadPrefs,
  savePrefs,
} from "./accessibility-prefs";
import { VISIBILITY_EVENT, isButtonHidden, setButtonHidden } from "./menu-visibility";
import { speak, speakLong, speechSupported, stopSpeaking } from "./speech";

type Tile = {
  key: A11yKey;
  label: string;
  icon: LucideIcon;
};

// Alignment cycles left -> center -> right -> justify; the tile's icon follows.
const ALIGN_ICONS: LucideIcon[] = [AlignLeft, AlignLeft, AlignCenter, AlignRight, AlignJustify];

// Order follows the design: voice, text size, then the visual, reading and
// pointer aids. Text size is two tiles (bigger / smaller) over one setting.
const TILES: Tile[] = [
  { key: "voice", label: "Voice mode", icon: AudioLines },
  { key: "textSize", label: "Bigger text", icon: ALargeSmall },
  { key: "textSize", label: "Smaller text", icon: Type },
  { key: "saturation", label: "Saturation", icon: Droplets },
  { key: "contrast", label: "Contrast+", icon: Contrast },
  { key: "hideImages", label: "Hide images", icon: ImageOff },
  { key: "align", label: "Text alignment", icon: AlignLeft },
  { key: "dyslexia", label: "Dyslexia friendly", icon: CaseSensitive },
  { key: "lineHeight", label: "Line height", icon: ArrowUpDown },
  { key: "pauseMotion", label: "Pause animations", icon: Hourglass },
  { key: "cursor", label: "Large cursor", icon: MousePointer2 },
  { key: "spacing", label: "Text spacing", icon: MoveHorizontal },
  { key: "underline", label: "Underline links", icon: Underline },
  { key: "tooltips", label: "Tooltips", icon: Info },
  { key: "focus", label: "Highlight focus", icon: Focus },
];

const SPEECH_TILE = "Read page";

/** The nearest element worth announcing, and what to say for it. */
function describe(node: EventTarget | null): string {
  if (!(node instanceof Element) || node.closest(".a11y-root")) return "";
  const target = node.closest(
    "a, button, [role=button], h1, h2, h3, h4, h5, h6, p, li, img, label, figcaption, td, th, [aria-label]",
  );
  if (!target) return "";
  return (
    target.getAttribute("aria-label") ||
    (target as HTMLImageElement).alt ||
    (target as HTMLElement).innerText ||
    ""
  );
}

function Dots({ count, level }: { count: number; level: number }) {
  if (count <= 1) return null;
  return (
    <span aria-hidden="true" className="flex gap-1">
      {Array.from({ length: count }, (_, index) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: fixed-length decoration
          key={index}
          className={cn(
            "h-1.5 w-1.5 rounded-full",
            index < level ? "bg-primary" : "bg-muted-foreground/30",
          )}
        />
      ))}
    </span>
  );
}

export function AccessibilityMenu() {
  const t = useT();
  const locale = useLocale();
  const lang = locale === "id" ? "id-ID" : "en-US";

  const [open, setOpen] = useState(false);
  const [buttonHidden, setHiddenState] = useState(false);
  const [prefs, setPrefs] = useState<A11yPrefs>(A11Y_DEFAULTS);
  const [reading, setReading] = useState(false);
  const [canSpeak, setCanSpeak] = useState(false);
  const [tip, setTip] = useState<{ text: string; x: number; y: number } | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => {
    const stored = loadPrefs();
    setPrefs(stored);
    applyPrefs(stored);
    setCanSpeak(speechSupported());
    setHiddenState(isButtonHidden());
    return () => {
      clearAppliedPrefs();
      stopSpeaking();
    };
  }, []);

  // The footer link can bring the button back, so follow the shared flag.
  useEffect(() => {
    const sync = () => {
      const hidden = isButtonHidden();
      setHiddenState(hidden);
      if (hidden) setOpen(false);
    };
    window.addEventListener(VISIBILITY_EVENT, sync);
    return () => window.removeEventListener(VISIBILITY_EVENT, sync);
  }, []);

  const update = useCallback((next: A11yPrefs) => {
    setPrefs(next);
    applyPrefs(next);
    savePrefs(next);
  }, []);

  const toggleTile = (tile: Tile) => {
    const [min, max] = A11Y_RANGE[tile.key];
    const current = prefs[tile.key];
    let next: number;
    if (tile.key === "textSize") {
      // Two tiles share one setting: each steps its own way, back to normal at the end.
      const bigger = tile.label === "Bigger text";
      if (bigger) next = current < 0 || current >= max ? 0 : current + 1;
      else next = current > 0 || current <= min ? 0 : current - 1;
    } else {
      next = current >= max ? 0 : current + 1;
    }
    if (tile.key === "voice" && next === 0) stopSpeaking();
    update({ ...prefs, [tile.key]: next });
  };

  const reset = () => {
    stopSpeaking();
    setReading(false);
    update({ ...A11Y_DEFAULTS });
  };

  const toggleReading = () => {
    if (reading) {
      stopSpeaking();
      setReading(false);
      return;
    }
    const main = document.querySelector("main");
    const text = (main as HTMLElement | null)?.innerText ?? "";
    setReading(true);
    speakLong(text, lang, () => setReading(false));
  };

  // Voice mode: announce what the pointer rests on or keyboard focus lands on.
  useEffect(() => {
    if (!prefs.voice || !canSpeak) return;
    let timer: number | undefined;
    const say = (event: Event, delay: number) => {
      window.clearTimeout(timer);
      const text = describe(event.target);
      if (!text) return;
      timer = window.setTimeout(() => speak(text, lang), delay);
    };
    const onOver = (event: Event) => say(event, 450);
    const onFocus = (event: Event) => say(event, 0);
    document.addEventListener("pointerover", onOver);
    document.addEventListener("focusin", onFocus);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("pointerover", onOver);
      document.removeEventListener("focusin", onFocus);
    };
  }, [prefs.voice, canSpeak, lang]);

  // Tooltips: show an element's title / aria-label next to it, on hover and focus.
  useEffect(() => {
    if (!prefs.tooltips) {
      setTip(null);
      return;
    }
    const show = (event: Event) => {
      const node = event.target;
      if (!(node instanceof Element) || node.closest(".a11y-root")) return setTip(null);
      const holder = node.closest("[title], [aria-label]");
      const text = holder?.getAttribute("title") || holder?.getAttribute("aria-label");
      if (!holder || !text) return setTip(null);
      const rect = holder.getBoundingClientRect();
      setTip({
        text,
        x: Math.min(Math.max(rect.left, 8), window.innerWidth - 248),
        y: rect.bottom + 8 > window.innerHeight - 48 ? rect.top - 40 : rect.bottom + 8,
      });
    };
    const hide = () => setTip(null);
    document.addEventListener("pointerover", show);
    document.addEventListener("focusin", show);
    document.addEventListener("pointerout", hide);
    document.addEventListener("focusout", hide);
    window.addEventListener("scroll", hide, { passive: true });
    return () => {
      document.removeEventListener("pointerover", show);
      document.removeEventListener("focusin", show);
      document.removeEventListener("pointerout", hide);
      document.removeEventListener("focusout", hide);
      window.removeEventListener("scroll", hide);
    };
  }, [prefs.tooltips]);

  // Panel: Escape / outside click closes it, focus goes in on open and back on close.
  useEffect(() => {
    if (!open) return;
    panelRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    const onDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!panelRef.current?.contains(target) && !buttonRef.current?.contains(target)) {
        setOpen(false);
      }
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open]);

  const tileState = (tile: Tile) => {
    const value = prefs[tile.key];
    const [, max] = A11Y_RANGE[tile.key];
    if (tile.key === "textSize") {
      const bigger = tile.label === "Bigger text";
      const level = bigger ? Math.max(value, 0) : Math.max(-value, 0);
      return { level, steps: bigger ? max : -A11Y_RANGE.textSize[0], active: level > 0 };
    }
    return { level: value, steps: max, active: value > 0 };
  };

  return (
    <div className="a11y-root print:hidden">
      {!buttonHidden && (
        <div className="fixed bottom-4 right-4 z-60">
          <button
            ref={buttonRef}
            type="button"
            aria-expanded={open}
            aria-controls="a11y-panel"
            aria-label={t("Accessibility menu")}
            onClick={() => setOpen((value) => !value)}
            className="flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/40 transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <Accessibility className="h-7 w-7" aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label={t("Hide accessibility button")}
            title={t("Hide accessibility button")}
            onClick={() => {
              setOpen(false);
              setButtonHidden(true);
            }}
            className="absolute -right-1.5 -top-1.5 flex h-6 w-6 items-center justify-center rounded-full border border-border bg-background text-foreground shadow-md transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {open && !buttonHidden && (
        <div
          id="a11y-panel"
          ref={panelRef}
          role="dialog"
          aria-label={t("Accessibility menu")}
          tabIndex={-1}
          className="fixed bottom-20 right-4 z-60 flex max-h-[calc(100dvh-6.5rem)] w-[min(26rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-2xl focus:outline-none"
        >
          <div className="flex items-start gap-3 p-4 pb-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
              <Accessibility className="h-6 w-6" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="text-lg font-bold leading-tight">{t("Accessibility menu")}</h2>
              <p className="text-sm text-muted-foreground">
                {t("Adjust the look and interaction to make the site more comfortable to use.")}
              </p>
            </div>
            <button
              type="button"
              aria-label={t("Close menu")}
              onClick={() => {
                setOpen(false);
                buttonRef.current?.focus();
              }}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <div className="grid flex-1 grid-cols-3 gap-2 overflow-y-auto px-4 pb-2">
            {TILES.map((tile) => {
              const { level, steps, active } = tileState(tile);
              const Icon = tile.key === "align" ? ALIGN_ICONS[level] : tile.icon;
              const disabled = tile.key === "voice" && !canSpeak;
              return (
                <button
                  key={`${tile.key}-${tile.label}`}
                  type="button"
                  disabled={disabled}
                  aria-pressed={active}
                  aria-label={
                    active && steps > 1
                      ? `${t(tile.label)}: ${t("level {n} of {max}", { n: level, max: steps })}`
                      : t(tile.label)
                  }
                  title={disabled ? t("Your browser does not support speech") : undefined}
                  onClick={() => toggleTile(tile)}
                  className={cn(
                    "flex min-h-[5.25rem] flex-col items-center justify-center gap-1.5 rounded-xl border p-2 text-center text-xs font-semibold leading-tight transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
                    active
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border bg-background hover:bg-accent",
                  )}
                >
                  <Icon className="h-7 w-7" aria-hidden="true" />
                  <span>{t(tile.label)}</span>
                  <Dots count={steps} level={level} />
                </button>
              );
            })}
            <button
              type="button"
              disabled={!canSpeak}
              aria-pressed={reading}
              onClick={toggleReading}
              title={!canSpeak ? t("Your browser does not support speech") : undefined}
              className={cn(
                "flex min-h-[5.25rem] flex-col items-center justify-center gap-1.5 rounded-xl border p-2 text-center text-xs font-semibold leading-tight transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
                reading
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border bg-background hover:bg-accent",
              )}
            >
              <BookOpenText className="h-7 w-7" aria-hidden="true" />
              <span>{reading ? t("Stop reading") : t(SPEECH_TILE)}</span>
            </button>
          </div>

          <div className="p-4 pt-1">
            <button
              type="button"
              onClick={reset}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              {t("Reset all accessibility settings")}
            </button>
          </div>
        </div>
      )}

      {tip && (
        <div
          role="tooltip"
          className="pointer-events-none fixed z-60 max-w-60 rounded-md bg-foreground px-2.5 py-1.5 text-xs font-medium text-background shadow-lg"
          style={{ left: tip.x, top: tip.y }}
        >
          {tip.text}
        </div>
      )}
    </div>
  );
}
