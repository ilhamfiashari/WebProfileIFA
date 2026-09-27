export type ExtractedChunk = {
  chunkIndex: number;
  page: number | null;
  content: string;
};

const CHUNK_TARGET_CHARS = 900;
const CHUNK_OVERLAP_CHARS = 150;

/** Splits one page's (or the whole document's) text into overlapping chunks,
 * breaking on whitespace so words are never cut mid-way. Shared by every
 * source type (PDF, PPTX, Google Docs/Sheets/Slides). */
export function chunkText(text: string): string[] {
  // Collapse runs of spaces/tabs, but keep line breaks — row-by-row content
  // (spreadsheet chunks, PDF tables) loses all structure and becomes one
  // unreadable run-on line if newlines are flattened away too. Excess blank
  // lines are capped instead of removed outright.
  const normalized = text
    .replace(/[^\S\n]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (!normalized) return [];
  if (normalized.length <= CHUNK_TARGET_CHARS) return [normalized];

  const chunks: string[] = [];
  let start = 0;
  while (start < normalized.length) {
    let end = Math.min(start + CHUNK_TARGET_CHARS, normalized.length);
    if (end < normalized.length) {
      // Prefer breaking on a line boundary (keeps a table/list row whole)
      // and only fall back to a mid-line space if there's no closer one.
      const lastNewline = normalized.lastIndexOf('\n', end);
      const lastSpace = normalized.lastIndexOf(' ', end);
      const breakPoint = Math.max(lastNewline, lastSpace);
      if (breakPoint > start) end = breakPoint;
    }
    const piece = normalized.slice(start, end).trim();
    if (piece) chunks.push(piece);
    if (end >= normalized.length) break;
    start = Math.max(end - CHUNK_OVERLAP_CHARS, start + 1);
  }
  return chunks;
}
