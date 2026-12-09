import { MASCOT_VOICE_CLIPS } from "./studio-mascot-voice-manifest";
import { preferredMascotVoice, type RobotLocale } from "./studio-robot-speech";

/** FNV-1a (32-bit) over UTF-8 bytes. Must match scripts/generate-mascot-voice.py. */
function fnv1a(text: string): string {
  let hash = 0x811c9dc5;
  for (const byte of new TextEncoder().encode(text)) {
    hash ^= byte;
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

/**
 * URL of the pre-rendered natural male voice clip (neural TTS) for a narration
 * line, or null when none exists (caller falls back to browser speech).
 */
export function mascotClipUrl(locale: RobotLocale, text: string): string | null {
  const name = `${locale}-${fnv1a(text)}`;
  return MASCOT_VOICE_CLIPS.has(name) ? `/audio/mascot/${name}.mp3` : null;
}

export type PlayCallbacks = {
  volume?: number;
  onStart?: (durationMs: number | null) => void;
  onEnd?: () => void;
};

/**
 * Resilient mascot speech player shared by Classic Mini IFA and Panorama Robot.
 *
 * Key reliability fixes:
 * 1. Reuses ONE persistent HTMLAudioElement (never strips src + calls .load(),
 *    which triggers decode/abort races in Safari & Chrome on rapid clicks).
 * 2. Tracks a monotonic playback sequence ID so stale events from a cancelled
 *    clip never silence or hide a newly started narration.
 * 3. Preloads queued clips so clicking "Next story" starts instantaneously.
 * 4. Automatically retries once on transient MP3 errors and falls back cleanly
 *    to Web Speech API (with a post-cancel yield so Chromium never drops it).
 */
export function createMascotVoicePlayer() {
  let audio: HTMLAudioElement | null = null;
  let preloader: HTMLAudioElement | null = null;
  let utterance: SpeechSynthesisUtterance | null = null;
  let fallbackDelay: number | null = null;
  let seq = 0;

  const clearFallbackTimer = () => {
    if (fallbackDelay !== null && typeof window !== "undefined") {
      window.clearTimeout(fallbackDelay);
      fallbackDelay = null;
    }
  };

  const stop = () => {
    seq += 1;
    clearFallbackTimer();
    if (audio) {
      audio.onplaying = audio.onloadedmetadata = audio.onended = audio.onerror = null;
      audio.pause();
      try {
        audio.currentTime = 0;
      } catch {
        // Ignore if metadata not loaded yet.
      }
    }
    if (utterance) {
      utterance.onstart = utterance.onend = utterance.onerror = null;
      utterance = null;
    }
    if (typeof window !== "undefined") {
      window.speechSynthesis?.cancel();
    }
  };

  const speakSynthesisFallback = (
    locale: RobotLocale,
    text: string,
    volume: number,
    playId: number,
    callbacks: PlayCallbacks,
  ) => {
    if (
      typeof window === "undefined" ||
      !("speechSynthesis" in window) ||
      !("SpeechSynthesisUtterance" in window)
    ) {
      if (playId === seq) callbacks.onEnd?.();
      return;
    }
    const engine = window.speechSynthesis;
    engine.cancel();
    // Yield briefly after cancel() so Chromium doesn't silently drop the next utterance.
    fallbackDelay = window.setTimeout(() => {
      fallbackDelay = null;
      if (playId !== seq) return;
      const message = new SpeechSynthesisUtterance(text);
      message.lang = locale === "en" ? "en-US" : "id-ID";
      const { voice } = preferredMascotVoice(engine.getVoices(), locale);
      if (voice) message.voice = voice;
      message.rate = 0.97;
      message.pitch = 1;
      message.volume = volume;
      message.onstart = () => {
        if (playId === seq) callbacks.onStart?.(null);
      };
      message.onend = () => {
        if (utterance === message) utterance = null;
        if (playId === seq) callbacks.onEnd?.();
      };
      message.onerror = () => {
        if (utterance === message) utterance = null;
        if (playId === seq) callbacks.onEnd?.();
      };
      utterance = message;
      engine.speak(message);
    }, 55);
  };

  const preload = (locale: RobotLocale, text: string) => {
    if (typeof window === "undefined") return;
    const url = mascotClipUrl(locale, text);
    if (!url) return;
    if (!preloader) {
      preloader = new Audio();
      preloader.preload = "auto";
    }
    if (preloader.getAttribute("src") !== url) {
      preloader.src = url;
    }
  };

  const play = (locale: RobotLocale, text: string, callbacks: PlayCallbacks = {}) => {
    if (typeof window === "undefined") return;
    stop();
    const playId = seq;
    const volume = callbacks.volume ?? 0.95;
    const clipUrl = mascotClipUrl(locale, text);

    if (!clipUrl) {
      speakSynthesisFallback(locale, text, volume, playId, callbacks);
      return;
    }

    if (!audio) {
      audio = new Audio();
      audio.preload = "auto";
    }
    const clip = audio;
    let retried = false;
    let started = false;

    const notifyStart = () => {
      if (playId !== seq || started) return;
      started = true;
      const ms = Number.isFinite(clip.duration) && clip.duration > 0 ? clip.duration * 1000 : null;
      callbacks.onStart?.(ms);
    };

    const failToFallback = () => {
      if (playId !== seq) return;
      clip.onplaying = clip.onloadedmetadata = clip.onended = clip.onerror = null;
      speakSynthesisFallback(locale, text, volume, playId, callbacks);
    };

    clip.volume = volume;
    clip.onloadedmetadata = () => {
      if (playId === seq && started) {
        const ms = Number.isFinite(clip.duration) && clip.duration > 0 ? clip.duration * 1000 : null;
        if (ms !== null) callbacks.onStart?.(ms);
      }
    };
    clip.onplaying = notifyStart;
    clip.onended = () => {
      if (playId !== seq) return;
      clip.onplaying = clip.onloadedmetadata = clip.onended = clip.onerror = null;
      callbacks.onEnd?.();
    };
    clip.onerror = () => {
      if (playId !== seq) return;
      if (!retried) {
        retried = true;
        clip.src = `${clipUrl}?r=1`;
        clip.currentTime = 0;
        void clip.play().catch(failToFallback);
        return;
      }
      failToFallback();
    };

    if (clip.getAttribute("src") !== clipUrl) {
      clip.src = clipUrl;
    }
    try {
      clip.currentTime = 0;
    } catch {
      // Ignore if stream not seekable yet.
    }

    void clip.play().catch((err: unknown) => {
      if (playId !== seq) return;
      // Ignore genuine AbortError from immediate stop()/next play(), fall back on real failures.
      if (err instanceof DOMException && err.name === "AbortError") return;
      failToFallback();
    });
  };

  return { play, preload, stop };
}
