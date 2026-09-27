import { extractGoogleFileId, fetchGoogleExport } from './google-fetch';
import { type ExtractedChunk, chunkText } from './text-chunker';

/** Google Slides' plain-text export doesn't mark slide boundaries in a
 * parseable way, so this is chunked as one continuous text — page stays
 * null, same as Google Docs. */
export async function extractGoogleSlidesChunks(url: string): Promise<{
  chunks: ExtractedChunk[];
  pageCount: number | null;
}> {
  const id = extractGoogleFileId(url, 'google_slides');
  const buffer = await fetchGoogleExport(
    `https://docs.google.com/presentation/d/${id}/export/txt`,
  );
  const text = buffer.toString('utf-8');
  const chunks = chunkText(text).map((content, index) => ({
    chunkIndex: index,
    page: null,
    content,
  }));
  return { chunks, pageCount: null };
}
