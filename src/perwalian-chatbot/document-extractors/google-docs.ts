import { extractGoogleFileId, fetchGoogleExport } from './google-fetch';
import { type ExtractedChunk, chunkText } from './text-chunker';

/** Google Docs' plain-text export has no reliable page boundaries, so every
 * chunk's `page` is null — same as a PDF whose per-page render hook fails. */
export async function extractGoogleDocsChunks(url: string): Promise<{
  chunks: ExtractedChunk[];
  pageCount: number | null;
}> {
  const id = extractGoogleFileId(url, 'google_docs');
  const buffer = await fetchGoogleExport(
    `https://docs.google.com/document/d/${id}/export?format=txt`,
  );
  const text = buffer.toString('utf-8');
  const chunks = chunkText(text).map((content, index) => ({
    chunkIndex: index,
    page: null,
    content,
  }));
  return { chunks, pageCount: null };
}
