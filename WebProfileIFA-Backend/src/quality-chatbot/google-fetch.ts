import { BadRequestException } from '@nestjs/common';

/**
 * Ported from perwalian-chatbot/document-extractors/google-fetch.ts — this
 * is the one deliberate exception to "don't reuse Perwalian's RAG code":
 * "export a Google Doc/Sheet/Slide as plain text/bytes" has nothing to do
 * with LlamaIndex vs hand-rolled retrieval, it's just HTTP fetching.
 */

export type GoogleLinkKind = 'google_docs' | 'google_sheets' | 'google_slides';

const ID_PATTERNS: Record<GoogleLinkKind, RegExp> = {
  google_docs: /docs\.google\.com\/document\/d\/([a-zA-Z0-9_-]+)/,
  google_sheets: /docs\.google\.com\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/,
  google_slides: /docs\.google\.com\/presentation\/d\/([a-zA-Z0-9_-]+)/,
};

export function detectGoogleLinkKind(url: string): GoogleLinkKind | null {
  for (const kind of Object.keys(ID_PATTERNS) as GoogleLinkKind[]) {
    if (ID_PATTERNS[kind].test(url)) return kind;
  }
  return null;
}

export function extractGoogleFileId(url: string, kind: GoogleLinkKind): string {
  const match = ID_PATTERNS[kind].exec(url);
  if (!match) {
    throw new BadRequestException(
      'Tidak bisa membaca ID dari link Google ini.',
    );
  }
  return match[1];
}

const FETCH_TIMEOUT_MS = 20_000;

/** Only works when the file is shared "Anyone with the link" — see the
 * ported docstring in Perwalian's original for the full rationale. */
export async function fetchGoogleExport(exportUrl: string): Promise<Buffer> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(exportUrl, {
      signal: controller.signal,
      redirect: 'follow',
    });
    if (!res.ok) {
      throw new Error(
        `Google merespons status ${res.status}. Pastikan link dibagikan sebagai "Siapa saja yang memiliki link".`,
      );
    }
    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('text/html')) {
      throw new Error(
        'Dokumen ini tidak bisa diakses publik. Ubah pengaturan berbagi ke "Siapa saja yang memiliki link", lalu sinkronkan ulang.',
      );
    }
    const arrayBuffer = await res.arrayBuffer();
    return Buffer.from(arrayBuffer);
  } finally {
    clearTimeout(timeout);
  }
}

const DEFAULT_LINK_TITLE: Record<GoogleLinkKind, string> = {
  google_docs: 'Google Docs',
  google_sheets: 'Google Sheets',
  google_slides: 'Google Slides',
};

export function defaultLinkTitle(kind: GoogleLinkKind): string {
  return DEFAULT_LINK_TITLE[kind];
}

/** Plain text for Docs/Slides — no reliable page/slide boundaries in the
 * export, so this is indexed as one continuous text (matches Perwalian's
 * own "page stays null" reasoning for these two source kinds). */
export async function fetchGoogleDocsText(url: string): Promise<string> {
  const id = extractGoogleFileId(url, 'google_docs');
  const buffer = await fetchGoogleExport(
    `https://docs.google.com/document/d/${id}/export?format=txt`,
  );
  return buffer.toString('utf-8');
}

export async function fetchGoogleSlidesText(url: string): Promise<string> {
  const id = extractGoogleFileId(url, 'google_slides');
  const buffer = await fetchGoogleExport(
    `https://docs.google.com/presentation/d/${id}/export/txt`,
  );
  return buffer.toString('utf-8');
}

/** Whole-workbook xlsx export (no `gid`) — every tab, not just the active
 * one. Returned as raw bytes; the xlsx extractor turns it into text. */
export async function fetchGoogleSheetsXlsx(url: string): Promise<Buffer> {
  const id = extractGoogleFileId(url, 'google_sheets');
  return fetchGoogleExport(
    `https://docs.google.com/spreadsheets/d/${id}/export?format=xlsx`,
  );
}
