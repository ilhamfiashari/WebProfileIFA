import JSZip from 'jszip';
import { type ExtractedChunk, chunkText } from './text-chunker';

const XML_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
};

function decodeXmlEntities(text: string): string {
  return text.replace(
    /&(amp|lt|gt|quot|apos|#\d+);/g,
    (whole, entity: string) => {
      if (entity.startsWith('#'))
        return String.fromCharCode(Number(entity.slice(1)));
      return XML_ENTITIES[entity] ?? whole;
    },
  );
}

/** Every `<a:t>...</a:t>` text run in a slide's XML, in document order. */
function extractRunsText(xml: string): string {
  const runs = [...xml.matchAll(/<a:t>([^<]*)<\/a:t>/g)].map((match) =>
    decodeXmlEntities(match[1]),
  );
  return runs.join(' ').trim();
}

/**
 * Extracts each slide's text (title + body placeholders, in the order
 * PowerPoint stores them) from an uploaded .pptx — a ZIP of XML parts, same
 * container family as .docx/.xlsx. One chunk group per slide, so citations
 * can say "slide 4" the same way PDF chunks say "page 4".
 */
export async function extractPptxChunks(buffer: Buffer): Promise<{
  chunks: ExtractedChunk[];
  pageCount: number | null;
}> {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(buffer);
  } catch (error) {
    throw new Error(
      `Failed to open PPTX as a zip archive: ${error instanceof Error ? error.message : String(error)}`,
    );
  }

  const slideFiles = Object.keys(zip.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name))
    .sort((a, b) => {
      const numA = Number(/slide(\d+)\.xml$/.exec(a)?.[1] ?? 0);
      const numB = Number(/slide(\d+)\.xml$/.exec(b)?.[1] ?? 0);
      return numA - numB;
    });

  if (slideFiles.length === 0) {
    throw new Error('No slides found in this PPTX file.');
  }

  const chunks: ExtractedChunk[] = [];
  for (let slideIndex = 0; slideIndex < slideFiles.length; slideIndex++) {
    const xml = await zip.files[slideFiles[slideIndex]].async('string');
    const slideText = extractRunsText(xml);
    for (const content of chunkText(slideText)) {
      chunks.push({ chunkIndex: chunks.length, page: slideIndex + 1, content });
    }
  }

  return { chunks, pageCount: slideFiles.length };
}
