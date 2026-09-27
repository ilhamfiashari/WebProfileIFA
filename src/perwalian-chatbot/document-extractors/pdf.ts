// pdf-parse only ships a CommonJS export; this is the one TS-sanctioned way
// to import it with full types (from @types/pdf-parse) instead of `any`.
// eslint-disable-next-line @typescript-eslint/no-require-imports
import pdfParse = require('pdf-parse');
import { type ExtractedChunk, chunkText } from './text-chunker';

/**
 * Extracts text per page (so chunks can cite a page number) and splits each
 * page into overlapping chunks. Falls back to one page-less blob if the
 * per-page render hook fails for some reason.
 */
export async function extractPdfChunks(buffer: Buffer): Promise<{
  chunks: ExtractedChunk[];
  pageCount: number | null;
}> {
  const pages: { page: number; text: string }[] = [];

  try {
    let pageNum = 0;
    const data = await pdfParse(buffer, {
      pagerender: async (pageData: {
        getTextContent: () => Promise<{ items: Array<{ str?: string }> }>;
      }) => {
        pageNum += 1;
        const content = await pageData.getTextContent();
        const text = content.items.map((item) => item.str ?? '').join(' ');
        pages.push({ page: pageNum, text });
        return text;
      },
    });

    if (pages.length === 0) {
      // pagerender never ran (unusual PDF); fall back to the whole-document text.
      const chunks = chunkText(data.text || '').map((content, index) => ({
        chunkIndex: index,
        page: null,
        content,
      }));
      return { chunks, pageCount: data.numpages ?? null };
    }

    const chunks: ExtractedChunk[] = [];
    for (const pageEntry of pages) {
      for (const content of chunkText(pageEntry.text)) {
        chunks.push({
          chunkIndex: chunks.length,
          page: pageEntry.page,
          content,
        });
      }
    }
    return { chunks, pageCount: data.numpages ?? pages.length };
  } catch (error) {
    throw new Error(
      `Failed to extract text from PDF: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}
