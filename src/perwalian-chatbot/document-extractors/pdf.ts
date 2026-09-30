// pdf-parse only ships a CommonJS export; this is the one TS-sanctioned way
// to import it with full types (from @types/pdf-parse) instead of `any`.
// eslint-disable-next-line @typescript-eslint/no-require-imports
import pdfParse = require('pdf-parse');
import { type PdfTextItem, layoutPage } from './pdf-layout';
import { buildTableChunks } from './table-chunker';
import { type ExtractedChunk, chunkText } from './text-chunker';

type RawTextItem = { str?: string; transform?: number[]; width?: number };

function toPositioned(items: RawTextItem[]): PdfTextItem[] | null {
  const positioned: PdfTextItem[] = [];
  for (const item of items) {
    if (!item.transform || item.transform.length < 6) return null;
    positioned.push({
      str: item.str ?? '',
      x: item.transform[4],
      y: item.transform[5],
      width: item.width ?? 0,
    });
  }
  return positioned;
}

/** A page's content as chunks: tables become header-restating Markdown
 * table chunks, everything else is split as text. */
export function pageChunks(items: RawTextItem[]): string[] {
  const positioned = toPositioned(items);
  if (!positioned) {
    return chunkText(items.map((item) => item.str ?? '').join(' '));
  }
  return layoutPage(positioned).flatMap((segment) =>
    segment.kind === 'table'
      ? buildTableChunks(segment.title, segment.header, segment.rows)
      : chunkText(segment.text),
  );
}

/**
 * Extracts each page (so chunks can cite a page number) and rebuilds its
 * layout — see pdf-layout.ts for why tables need positions, not just text.
 * Falls back to one page-less blob if the per-page render hook fails for
 * some reason.
 */
export async function extractPdfChunks(buffer: Buffer): Promise<{
  chunks: ExtractedChunk[];
  pageCount: number | null;
}> {
  const pages: { page: number; contents: string[] }[] = [];

  try {
    let pageNum = 0;
    const data = await pdfParse(buffer, {
      pagerender: async (pageData: {
        getTextContent: () => Promise<{ items: RawTextItem[] }>;
      }) => {
        pageNum += 1;
        const page = pageNum;
        const content = await pageData.getTextContent();
        pages.push({ page, contents: pageChunks(content.items) });
        return content.items.map((item) => item.str ?? '').join(' ');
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
    for (const pageEntry of pages.sort((a, b) => a.page - b.page)) {
      for (const content of pageEntry.contents) {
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
