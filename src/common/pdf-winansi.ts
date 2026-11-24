import type { PDFFont } from 'pdf-lib';

/**
 * Sanitizes text for pdf-lib StandardFonts (WinAnsi encoding):
 * collapses newlines/tabs/control chars into spaces, maps common symbols,
 * and drops any remaining code points unsupported by WinAnsi so PDF export
 * never throws a 500 error.
 */
export function toWinAnsiText(value: string, font?: PDFFont): string {
  const collapsed = value
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/[\u200B-\u200D\uFEFF\u00A0]/g, ' ')
    .replace(/[→⇒]/g, '->')
    .replace(/[←⇐]/g, '<-')
    .replace(/≤/g, '<=')
    .replace(/≥/g, '>=')
    .replace(/≠/g, '!=')
    .replace(/\s+/g, ' ')
    .trim();

  let out = '';
  for (const ch of collapsed) {
    const code = ch.codePointAt(0) ?? 0;
    if (code < 0x20 || code === 0x7f) continue;
    if (!font) {
      out += ch;
      continue;
    }
    try {
      font.encodeText(ch);
      out += ch;
    } catch {
      // Skip glyphs outside WinAnsi (emojis, unsupported scripts, etc.)
    }
  }
  return out;
}
