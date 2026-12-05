import type { RobotLocale } from "./studio-robot-speech";
import { MASCOT_VOICE_CLIPS } from "./studio-mascot-voice-manifest";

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
 * line, or null when none exists (caller falls back to the browser voice).
 */
export function mascotClipUrl(locale: RobotLocale, text: string): string | null {
  const name = `${locale}-${fnv1a(text)}`;
  return MASCOT_VOICE_CLIPS.has(name) ? `/audio/mascot/${name}.mp3` : null;
}
