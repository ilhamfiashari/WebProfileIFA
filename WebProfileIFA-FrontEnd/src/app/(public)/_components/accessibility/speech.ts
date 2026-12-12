// Thin wrapper over the browser's built-in speech synthesis. Everything stays
// on-device: no audio or text is sent to any service.

export const speechSupported = () =>
  typeof window !== "undefined" &&
  "speechSynthesis" in window &&
  "SpeechSynthesisUtterance" in window;

export function stopSpeaking() {
  if (speechSupported()) window.speechSynthesis.cancel();
}

/** Speaks one short text, replacing whatever is being read. */
export function speak(text: string, lang: string, onEnd?: () => void) {
  if (!speechSupported()) return;
  const synth = window.speechSynthesis;
  synth.cancel();
  const clean = text.replace(/\s+/g, " ").trim().slice(0, 400);
  if (!clean) return;
  const utterance = new SpeechSynthesisUtterance(clean);
  utterance.lang = lang;
  if (onEnd) utterance.onend = onEnd;
  synth.speak(utterance);
}

// Browsers silently cut off one long utterance after ~15 s, so long pages are
// read as a queue of sentence-sized pieces.
function chunk(text: string, max = 220): string[] {
  const sentences = text.replace(/\s+/g, " ").match(/[^.!?。]+[.!?。]*/g) ?? [];
  const out: string[] = [];
  let current = "";
  for (const sentence of sentences) {
    if ((current + sentence).length > max && current) {
      out.push(current.trim());
      current = "";
    }
    current += sentence;
    while (current.length > max) {
      const cut = current.lastIndexOf(" ", max);
      const at = cut > 40 ? cut : max;
      out.push(current.slice(0, at).trim());
      current = current.slice(at);
    }
  }
  if (current.trim()) out.push(current.trim());
  return out;
}

/** Reads a long text from start to end; `onEnd` fires when it finishes or is stopped. */
export function speakLong(text: string, lang: string, onEnd: () => void) {
  if (!speechSupported()) return onEnd();
  const synth = window.speechSynthesis;
  synth.cancel();
  const pieces = chunk(text);
  if (pieces.length === 0) return onEnd();
  pieces.forEach((piece, index) => {
    const utterance = new SpeechSynthesisUtterance(piece);
    utterance.lang = lang;
    if (index === pieces.length - 1) {
      utterance.onend = onEnd;
      utterance.onerror = onEnd;
    }
    synth.speak(utterance);
  });
}
