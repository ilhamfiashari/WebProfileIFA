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
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (!normalized) return [];
  if (normalized.length <= CHUNK_TARGET_CHARS) return [normalized];

  const chunks: string[] = [];
  let start = 0;
  while (start < normalized.length) {
    let end = Math.min(start + CHUNK_TARGET_CHARS, normalized.length);
    if (end < normalized.length) {
      const lastSpace = normalized.lastIndexOf(' ', end);
      if (lastSpace > start) end = lastSpace;
    }
    const piece = normalized.slice(start, end).trim();
    if (piece) chunks.push(piece);
    if (end >= normalized.length) break;
    start = Math.max(end - CHUNK_OVERLAP_CHARS, start + 1);
  }
  return chunks;
}
