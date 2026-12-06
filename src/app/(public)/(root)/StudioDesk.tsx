"use client";

import { MessageSquareQuote, RefreshCw, Volume2, VolumeX, X } from "lucide-react";
import {
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import type { StudioCopy } from "@/i18n/dictionary/studio";
import { ClassicKeyboard } from "./ClassicKeyboard";
import { CrtReflection } from "./CrtReflection";
import { DESK_REGION } from "./desk-geometry";
import type { CableId, NetHitShapes } from "./desk-network";
import type { DeskController, DeskPlate } from "./desk-renderer";
import { type DeskSettings, setDeskSettings } from "./desk-settings";
import { LampLight } from "./lamp-light";
import type { FrameClock } from "./render-clock";
import { studioAudio } from "./studio-audio";
import styles from "./StudioDesk.module.css";
import { StudioPopover } from "./StudioPopover";
import { getNetStats, requestStudioIotReading, subscribeNetStats } from "./studio-net";
import { mascotClipUrl } from "./studio-mascot-voice";
import {
  preferredMascotVoice,
  PROFESSOR_LINES,
  professorGreeting,
} from "./studio-robot-speech";
import { type HomeSummary, type HomeSummaryVisibility, StudioHologram } from "./StudioHologram";

const PLATE_W = 1774;
const PLATE_H = 887;
const pct = (value: number, total: number) => `${((value / total) * 100).toFixed(3)}%`;

/**
 * Live desk objects of the classic studio: the 3D keyboard and mouse on the
 * photographed mousepad (three.js, loaded lazily once the page is idle) and
 * the brass lamp's light, which follows the desk settings, and the elastic
 * professor figure beside the simulated hardware monitor.
 */
export function StudioDesk({
  clock,
  plates,
  plate,
  settings,
  powerOn,
  amber,
  reducedMotion,
  labels,
  net,
  mascots,
  locale,
  homeSummary,
  homeVisible,
}: {
  clock: FrameClock;
  plates: RefObject<HTMLElement | null>;
  plate: DeskPlate;
  settings: DeskSettings;
  powerOn: boolean;
  amber: boolean;
  reducedMotion: boolean;
  labels: StudioCopy["desk"];
  net: StudioCopy["net"];
  mascots: StudioCopy["mascots"];
  locale: "id" | "en";
  homeSummary?: HomeSummary;
  homeVisible?: HomeSummaryVisibility;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const handle = useRef<HTMLDivElement>(null);
  const dim = useRef<HTMLCanvasElement>(null);
  const add = useRef<HTMLCanvasElement>(null);
  const shade = useRef<HTMLCanvasElement>(null);
  const desk = useRef<DeskController | null>(null);
  const lamp = useRef<LampLight | null>(null);
  const [ready, setReady] = useState(false);
  const [dragging, setDragging] = useState(false);
  const mouseDownAt = useRef<{ x: number; y: number } | null>(null);
  const [shapes, setShapes] = useState<NetHitShapes | null>(null);
  const [open, setOpen] = useState<OpenNet | null>(null);
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [figure, setFigure] = useState<[number, number, number, number] | null>(null);
  const [speech, setSpeech] = useState<{ text: string; index: number } | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const speechQueue = useRef<number[] | null>(null);
  const lastSpeechIdx = useRef<number | null>(null);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const clipRef = useRef<HTMLAudioElement | null>(null);
  const speechTimer = useRef<number | null>(null);
  const mascotVoice = useSyncExternalStore(
    studioAudio.subscribe,
    studioAudio.getMascotEnabled,
    () => false,
  );
  const en = locale === "en";
  const latest = useRef({ settings, plate, powerOn, amber, reducedMotion });
  useEffect(() => {
    latest.current = { settings, plate, powerOn, amber, reducedMotion };
  });

  const stopSpeech = useCallback(() => {
    if (clipRef.current) {
      const clip = clipRef.current;
      clipRef.current = null;
      clip.onplay = clip.onended = clip.onerror = null;
      clip.pause();
      clip.removeAttribute("src");
      clip.load();
    }
    if (utteranceRef.current) {
      utteranceRef.current.onstart =
        utteranceRef.current.onend =
        utteranceRef.current.onerror =
          null;
      utteranceRef.current = null;
    }
    if (typeof window !== "undefined") {
      window.speechSynthesis?.cancel();
    }
    setSpeaking(false);
  }, []);

  const scheduleHideSpeech = useCallback((ms: number) => {
    if (speechTimer.current) window.clearTimeout(speechTimer.current);
    speechTimer.current = window.setTimeout(() => {
      setSpeech(null);
      setSpeaking(false);
    }, ms);
  }, []);

  const speakText = useCallback(
    (text: string) => {
      if (typeof window === "undefined") return;
      stopSpeech();

      // Preferred: pre-rendered natural male neural voice (same on every device).
      const clipUrl = mascotClipUrl(locale, text);
      if (clipUrl) {
        const clip = new Audio(clipUrl);
        clip.volume = 0.95;
        clipRef.current = clip;
        clip.onplay = () => {
          setSpeaking(true);
          scheduleHideSpeech(2600 + text.length * 105);
        };
        clip.onended = () => {
          if (clipRef.current === clip) clipRef.current = null;
          setSpeaking(false);
          scheduleHideSpeech(2400);
        };
        clip.onerror = () => {
          if (clipRef.current === clip) clipRef.current = null;
          setSpeaking(false);
        };
        void clip.play().catch(() => {
          if (clipRef.current === clip) clipRef.current = null;
          setSpeaking(false);
        });
        return;
      }

      // Fallback: browser speech synthesis (male voice if the device has one).
      if (!("speechSynthesis" in window) || !("SpeechSynthesisUtterance" in window)) {
        return;
      }
      const engine = window.speechSynthesis;
      const message = new SpeechSynthesisUtterance(text);
      message.lang = locale === "en" ? "en-US" : "id-ID";
      const { voice } = preferredMascotVoice(engine.getVoices(), locale);
      if (voice) message.voice = voice;
      // Keep the voice's own natural timbre: no pitch shifting (it sounds artificial).
      message.rate = 0.97;
      message.pitch = 1;
      message.volume = 0.95;
      message.onstart = () => {
        setSpeaking(true);
        scheduleHideSpeech(2600 + text.length * 105);
      };
      message.onend = () => {
        utteranceRef.current = null;
        setSpeaking(false);
        scheduleHideSpeech(2400);
      };
      message.onerror = () => {
        utteranceRef.current = null;
        setSpeaking(false);
      };
      utteranceRef.current = message;
      engine.speak(message);
    },
    [locale, scheduleHideSpeech, stopSpeech],
  );

  const nextNarration = useCallback(
    (forceSpeak = false) => {
      let line;
      let displayIndex: number;
      if (!speechQueue.current) {
        speechQueue.current = [];
        line = professorGreeting(new Date().getHours());
        displayIndex = 0;
      } else {
        if (!speechQueue.current.length) {
          const order = PROFESSOR_LINES.map((_, idx) => idx);
          for (let i = order.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [order[i], order[j]] = [order[j], order[i]];
          }
          if (order[order.length - 1] === lastSpeechIdx.current && order.length > 1) {
            order.unshift(order.pop()!);
          }
          speechQueue.current = order;
        }
        const idx = speechQueue.current.pop()!;
        lastSpeechIdx.current = idx;
        line = PROFESSOR_LINES[idx];
        displayIndex = idx + 1;
      }
      const text = line[locale === "en" ? 1 : 0];
      setSpeech({ text, index: displayIndex });
      scheduleHideSpeech(5200 + text.length * 62);
      if (forceSpeak || studioAudio.getMascotEnabled()) {
        speakText(text);
      } else {
        stopSpeech();
      }
    },
    [locale, scheduleHideSpeech, speakText, stopSpeech],
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.speechSynthesis?.getVoices();
    const onVoices = () => window.speechSynthesis?.getVoices();
    window.speechSynthesis?.addEventListener?.("voiceschanged", onVoices);
    return () => {
      window.speechSynthesis?.removeEventListener?.("voiceschanged", onVoices);
      if (speechTimer.current) window.clearTimeout(speechTimer.current);
      stopSpeech();
    };
  }, [stopSpeech]);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 768px)");
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!mascotVoice) stopSpeech();
  }, [mascotVoice, stopSpeech]);

  useEffect(() => {
    if (!speech) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        stopSpeech();
        setSpeech(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [speech, stopSpeech]);

  // The lamp light layer: cheap 2D canvases, created at once.
  useEffect(() => {
    if (!dim.current || !add.current || !shade.current || !plates.current) return;
    const made = new LampLight({
      dim: dim.current,
      add: add.current,
      shade: shade.current,
      plates: plates.current,
      clock,
    });
    lamp.current = made;
    return () => {
      made.dispose();
      lamp.current = null;
    };
  }, [clock, plates]);

  // The 3D desk: lazily loaded after first paint, when the browser is idle.
  useEffect(() => {
    let cancelled = false;
    let made: DeskController | null = null;
    const start = () => {
      import("./desk-renderer")
        .then(({ DeskController: Controller }) => {
          if (cancelled || !canvas.current) return;
          try {
            made = new Controller({
              canvas: canvas.current,
              clock,
              onMouseRect: (x, y, w, h) => {
                const el = handle.current;
                if (!el) return;
                el.style.left = pct(x, PLATE_W);
                el.style.top = pct(y, PLATE_H);
                el.style.width = pct(w, PLATE_W);
                el.style.height = pct(h, PLATE_H);
              },
              onNetShapes: setShapes,
              onContextLost: () => setReady(false),
            });
          } catch {
            return;
          }
          desk.current = made;
          const { settings: s, plate: p, powerOn: on, amber: a, reducedMotion: r } = latest.current;
          made.setPlate(p);
          made.setRgb(s.rgbMode, s.rgbColor, s.rgbBrightness);
          made.setCrt(on, a);
          made.setMotion(!r);
          made.setNetActivity(s.netActivity);
          made.setProfessorMotion(s.professorMotion && !r);
          setFigure(made.professorRect());
          made.setLamp(lamp.current?.level ?? (s.lampOn ? s.lampLevel : 0), s.lampTone);
          setReady(true);
        })
        .catch(() => {});
    };
    const idle = "requestIdleCallback" in window;
    const id = idle
      ? window.requestIdleCallback(start, { timeout: 2500 })
      : window.setTimeout(start, 900);
    return () => {
      cancelled = true;
      if (idle) window.cancelIdleCallback(id);
      else window.clearTimeout(id);
      made?.dispose();
      desk.current = null;
    };
  }, [clock]);

  useEffect(() => desk.current?.setPlate(plate), [plate, ready]);
  useEffect(() => {
    desk.current?.setRgb(settings.rgbMode, settings.rgbColor, settings.rgbBrightness);
  }, [settings.rgbMode, settings.rgbColor, settings.rgbBrightness, ready]);
  useEffect(() => desk.current?.setCrt(powerOn, amber), [powerOn, amber, ready]);
  useEffect(() => desk.current?.setMotion(!reducedMotion), [reducedMotion, ready]);
  useEffect(
    () => desk.current?.setNetActivity(settings.netActivity),
    [settings.netActivity, ready],
  );
  useEffect(
    () => desk.current?.setProfessorMotion(settings.professorMotion && !reducedMotion),
    [settings.professorMotion, reducedMotion, ready],
  );
  // The professor turns his head toward a mouse or pen pointer over the studio.
  useEffect(() => {
    const root = plates.current;
    if (!root || !ready) return;
    const move = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      const rect = root.getBoundingClientRect();
      desk.current?.professorLook(
        ((event.clientX - rect.left) / rect.width) * PLATE_W,
        ((event.clientY - rect.top) / rect.height) * PLATE_H,
      );
    };
    const leave = () => desk.current?.professorLook(null);
    root.addEventListener("pointermove", move, { passive: true });
    root.addEventListener("pointerleave", leave);
    return () => {
      root.removeEventListener("pointermove", move);
      root.removeEventListener("pointerleave", leave);
    };
  }, [plates, ready]);
  useEffect(() => lamp.current?.setPlate(plate), [plate]);
  useEffect(() => {
    lamp.current?.setTarget(
      settings.lampOn ? settings.lampLevel : 0,
      settings.lampTone,
      !reducedMotion,
      (level) => desk.current?.setLamp(level, settings.lampTone),
    );
  }, [settings.lampOn, settings.lampLevel, settings.lampTone, reducedMotion]);

  const toPlate = (event: ReactPointerEvent) => {
    const rect = canvas.current?.getBoundingClientRect();
    if (!rect) return null;
    return [
      DESK_REGION.x + ((event.clientX - rect.left) / rect.width) * DESK_REGION.width,
      DESK_REGION.y + ((event.clientY - rect.top) / rect.height) * DESK_REGION.height,
    ] as const;
  };

  const closeSpeech = () => {
    stopSpeech();
    setSpeech(null);
  };

  const mascotBubble =
    speech && figure && ready ? (
      <div
        className={isMobile ? `${styles.mascotBubble} ${styles.mascotModal}` : styles.mascotBubble}
        data-mascot-speech
        data-speaking={speaking}
        role="dialog"
        aria-modal={isMobile || undefined}
        aria-label={en ? "Desk mascot narration" : "Narasi maskot meja"}
        style={
          isMobile
            ? undefined
            : ({
                "--mascot-x": pct((figure[0] + figure[2]) / 2, PLATE_W),
                "--mascot-y": pct(figure[1], PLATE_H),
              } as CSSProperties)
        }
        onPointerDown={(event) => event.stopPropagation()}
      >
        <div className={styles.mascotBubbleHead}>
          <span className={styles.mascotTitle}>
            <MessageSquareQuote size={isMobile ? 15 : 13} aria-hidden="true" />
            <span>Mini IFA</span>
            {speaking && (
              <span className={styles.voiceWave} aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
            )}
          </span>
          <span className={styles.mascotCounter}>
            {speech.index === 0
              ? en
                ? "Greeting"
                : "Sapaan"
              : `${speech.index}/${PROFESSOR_LINES.length}`}
          </span>
          <button
            type="button"
            className={styles.mascotClose}
            aria-label={en ? "Close narration" : "Tutup narasi"}
            onClick={closeSpeech}
          >
            <X size={isMobile ? 15 : 13} aria-hidden="true" />
          </button>
        </div>
        <p className={styles.mascotText} role="status">
          {speech.text}
        </p>
        <div className={styles.mascotActions}>
          <button
            type="button"
            className={styles.mascotBtn}
            aria-pressed={mascotVoice}
            title={
              mascotVoice
                ? en
                  ? "Human voice on (click to mute)"
                  : "Suara manusia aktif (klik untuk matikan)"
                : en
                  ? "Human voice muted (click to hear narration)"
                  : "Suara manusia mati (klik untuk dengar narasi)"
            }
            onClick={() => {
              const next = !mascotVoice;
              studioAudio.setMascotEnabled(next);
              if (next && speech) speakText(speech.text);
              else stopSpeech();
            }}
          >
            {mascotVoice ? (
              <Volume2 size={isMobile ? 15 : 13} aria-hidden="true" />
            ) : (
              <VolumeX size={isMobile ? 15 : 13} aria-hidden="true" />
            )}
            <span>
              {mascotVoice
                ? en
                  ? "Voice On"
                  : "Suara Aktif"
                : en
                  ? "Voice Off"
                  : "Suara Mati"}
            </span>
          </button>
          <button
            type="button"
            className={styles.mascotBtn}
            onClick={() => {
              desk.current?.professorPoke();
              nextNarration();
            }}
          >
            <RefreshCw size={isMobile ? 14 : 12} aria-hidden="true" />
            <span>{en ? "Next story" : "Cerita lain"}</span>
          </button>
        </div>
      </div>
    ) : null;

  return (
    <>
      <CrtReflection plates={plates} plate={plate} powerOn={powerOn} amber={amber} />
      <canvas ref={dim} className={styles.lampDim} data-idle="true" aria-hidden="true" />
      <canvas ref={add} className={styles.lampAdd} data-idle="true" aria-hidden="true" />
      <canvas ref={shade} className={styles.lampShade} aria-hidden="true" />
      <button
        type="button"
        className={styles.lampSwitch}
        aria-pressed={settings.lampOn}
        aria-label={settings.lampOn ? labels.lampOff : labels.lampOn}
        title={settings.lampOn ? labels.lampOff : labels.lampOn}
        data-lamp-switch
        onClick={() => setDeskSettings({ lampOn: !settings.lampOn })}
      />
      <canvas
        ref={canvas}
        className={styles.desk}
        data-ready={ready}
        data-desk-renderer
        aria-hidden="true"
      />
      <ClassicKeyboard copy={labels} settings={settings} locale={locale} />
      <div
        ref={handle}
        className={styles.mouseHandle}
        data-ready={ready}
        data-dragging={dragging}
        data-desk-mouse
        aria-hidden="true"
        onPointerDown={(event) => {
          if (event.pointerType !== "mouse" || event.button !== 0) return;
          const point = toPlate(event);
          if (!point || !desk.current?.beginDrag(point[0], point[1])) return;
          mouseDownAt.current = { x: event.clientX, y: event.clientY };
          event.currentTarget.setPointerCapture(event.pointerId);
          event.preventDefault();
          setDragging(true);
        }}
        onPointerMove={(event) => {
          if (!dragging) return;
          const point = toPlate(event);
          if (point) desk.current?.drag(point[0], point[1]);
        }}
        onPointerUp={(event) => {
          const down = mouseDownAt.current;
          mouseDownAt.current = null;
          desk.current?.endDrag();
          setDragging(false);
          if (down && Math.hypot(event.clientX - down.x, event.clientY - down.y) < 4) {
            desk.current?.toggleMouseLogo();
          }
        }}
        onPointerCancel={() => {
          mouseDownAt.current = null;
          desk.current?.endDrag();
          setDragging(false);
        }}
      />
      {figure && ready && (
        <button
          type="button"
          className={styles.figureHit}
          data-professor
          aria-label={mascots.professorLabel}
          title={mascots.professorTitle}
          style={{
            left: pct(figure[0], PLATE_W),
            top: pct(figure[1], PLATE_H),
            width: pct(figure[2] - figure[0], PLATE_W),
            height: pct(figure[3] - figure[1], PLATE_H),
          }}
          onPointerEnter={(event) => {
            if (event.pointerType !== "touch") desk.current?.professorHover();
          }}
          onClick={() => {
            desk.current?.professorPoke();
            requestStudioIotReading();
            nextNarration();
          }}
        />
      )}
      {mascotBubble &&
        (isMobile && typeof document !== "undefined"
          ? createPortal(
              <div
                className={styles.mascotBackdrop}
                onClick={(event) => {
                  if (event.target === event.currentTarget) closeSpeech();
                }}
              >
                {mascotBubble}
              </div>,
              document.body,
            )
          : mascotBubble)}
      {shapes && ready && (
        <NetHitLayer
          shapes={shapes}
          copy={net}
          locale={locale}
          open={open}
          phoneOpen={phoneOpen}
          onOpen={(next) => {
            setOpen(next);
            if (next) setPhoneOpen(false);
          }}
          onPhoneClick={() => {
            setOpen(null);
            setPhoneOpen((prev) => !prev);
            desk.current?.pulsePhone();
          }}
        />
      )}
      {phoneOpen && shapes && ready && (
        <StudioHologram
          x={pct((shapes.phone[0] + shapes.phone[2]) / 2, PLATE_W)}
          y={pct(shapes.phone[1] + 10, PLATE_H)}
          locale={locale}
          summary={homeSummary}
          visible={homeVisible}
          onClose={() => setPhoneOpen(false)}
          onSwitchScreen={() => desk.current?.togglePhone()}
        />
      )}
      {open && <NetPopover open={open} copy={net} locale={locale} onClose={() => setOpen(null)} />}
    </>
  );
}

type OpenNet =
  | { kind: "router"; x: number; y: number }
  | { kind: "iot"; x: number; y: number }
  | { kind: "cable"; id: CableId; x: number; y: number };

/** Transparent, focusable targets over the 3D router, IoT board, smartphone and cables. */
function NetHitLayer({
  shapes,
  copy,
  locale,
  open,
  phoneOpen,
  onOpen,
  onPhoneClick,
}: {
  shapes: NetHitShapes;
  copy: StudioCopy["net"];
  locale: "id" | "en";
  open: OpenNet | null;
  phoneOpen: boolean;
  onOpen: (value: OpenNet | null) => void;
  onPhoneClick: () => void;
}) {
  const box = (
    kind: "router" | "iot",
    [x0, y0, x1, y1]: [number, number, number, number],
    label: string,
  ) => (
    <button
      type="button"
      className={styles.netHit}
      data-net-hit={kind}
      aria-label={label}
      aria-expanded={open?.kind === kind}
      style={{
        left: pct(x0, PLATE_W),
        top: pct(y0, PLATE_H),
        width: pct(x1 - x0, PLATE_W),
        height: pct(y1 - y0, PLATE_H),
      }}
      onClick={() =>
        onOpen(
          open?.kind === kind
            ? null
            : {
                kind,
                x: kind === "router" ? x1 - 18 : x1,
                y: (y0 + y1) / 2 + (kind === "router" ? 30 : 0),
              },
        )
      }
    />
  );
  const phoneLabel =
    locale === "id"
      ? "Ponsel meja — klik untuk melihat ringkasan beranda"
      : "Desk phone — click to open homepage summary";
  return (
    <>
      {box("router", shapes.router, copy.routerOpen)}
      {box("iot", shapes.iot, copy.iotOpen)}
      <button
        type="button"
        className={styles.netHit}
        data-net-hit="phone"
        aria-label={phoneLabel}
        aria-expanded={phoneOpen}
        title={phoneLabel}
        style={{
          left: pct(shapes.phone[0], PLATE_W),
          top: pct(shapes.phone[1], PLATE_H),
          width: pct(shapes.phone[2] - shapes.phone[0], PLATE_W),
          height: pct(shapes.phone[3] - shapes.phone[1], PLATE_H),
        }}
        onClick={onPhoneClick}
      />
      <svg
        className={styles.cableHits}
        viewBox={`0 0 ${PLATE_W} ${PLATE_H}`}
        preserveAspectRatio="none"
        aria-hidden="false"
      >
        {(Object.keys(shapes.cables) as CableId[]).map((id) => {
          const pts = shapes.cables[id];
          const mid = pts[Math.floor(pts.length / 2)];
          const toggle = () =>
            onOpen(
              open?.kind === "cable" && open.id === id
                ? null
                : { kind: "cable", id, x: mid[0], y: mid[1] },
            );
          return (
            // biome-ignore lint/a11y/useSemanticElements: an SVG stroke cannot be a <button>.
            <path
              key={id}
              d={pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("")}
              role="button"
              tabIndex={0}
              aria-label={copy.cableOpen.replace("{name}", copy.cables[id].name)}
              data-net-cable={id}
              onClick={toggle}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  toggle();
                }
              }}
            />
          );
        })}
      </svg>
    </>
  );
}

function formatUptime(seconds: number, locale: "id" | "en") {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return locale === "id" ? `${h} j ${m} mnt` : `${h} h ${m} min`;
}

function NetPopover({
  open,
  copy,
  locale,
  onClose,
}: {
  open: OpenNet;
  copy: StudioCopy["net"];
  locale: "id" | "en";
  onClose: () => void;
}) {
  const stats = useSyncExternalStore(subscribeNetStats, getNetStats, getNetStats);
  const number = new Intl.NumberFormat(locale === "id" ? "id-ID" : "en-US", {
    maximumFractionDigits: 1,
  });
  const common = {
    x: open.x,
    y: open.y,
    badge: copy.simulated,
    note: copy.note,
    closeLabel: copy.close,
    onClose,
  };
  if (open.kind === "router") {
    const load =
      stats.load < 0.25 ? copy.loads.low : stats.load < 0.6 ? copy.loads.mid : copy.loads.high;
    return (
      <StudioPopover
        {...common}
        title={copy.router}
        tone="#3d9bff"
        rows={[
          { label: copy.lanIp, value: "192.168.1.1" },
          { label: copy.wanIp, value: "203.0.113.2" },
          { label: copy.wifi, value: copy.wifiValue },
          { label: copy.ssid, value: "IFA-LAB-DEMO" },
          { label: copy.devices, value: number.format(stats.clients) },
          { label: copy.packets, value: number.format(stats.packets) },
          { label: copy.traffic, value: `${number.format(stats.bytes / 1e6)} MB` },
          { label: copy.load, value: load },
          { label: copy.rtt, value: `${number.format(stats.rtt)} ms` },
          { label: copy.uptime, value: formatUptime(stats.uptime, locale) },
        ]}
      />
    );
  }
  if (open.kind === "iot")
    return (
      <StudioPopover
        {...common}
        title={copy.iot}
        tone="#3dff6a"
        rows={[
          { label: copy.iotIp, value: "10.10.0.12" },
          { label: copy.iotSensors, value: copy.iotSensorsValue },
          { label: copy.iotLink, value: copy.iotLinkValue },
        ]}
      />
    );
  const cable = copy.cables[open.id];
  return (
    <StudioPopover
      {...common}
      title={`${copy.cable}: ${cable.name}`}
      tone={open.id === "wan" ? "#6cb8ff" : open.id === "iot" ? "#ffb84d" : "#9dffc8"}
      rows={[
        { label: copy.source, value: cable.from },
        { label: copy.destination, value: cable.to },
        { label: copy.medium, value: cable.medium },
      ]}
    />
  );
}
