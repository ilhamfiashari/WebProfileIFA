import { BadRequestException } from '@nestjs/common';

export type GoogleLinkKind = 'google_docs' | 'google_sheets' | 'google_slides';

// Order matters for nothing here — each pattern is checked independently
// against the whole URL, so a doc/sheet/slide id embedded anywhere in the
// path (edit link, share link, …) is found regardless of query string.
const ID_PATTERNS: Record<GoogleLinkKind, RegExp> = {
  google_docs: /docs\.google\.com\/document\/d\/([a-zA-Z0-9_-]+)/,
  google_sheets: /docs\.google\.com\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/,
  google_slides: /docs\.google\.com\/presentation\/d\/([a-zA-Z0-9_-]+)/,
};

/** Which kind of Google Workspace link this is, or null if it's none of them. */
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

/**
 * Downloads a Google Docs/Sheets/Slides file through its public "download as"
 * URL — the same one a browser hits when you use File > Download. This only
 * works when the file is shared "Anyone with the link" (or published to the
 * web); there is no OAuth/service-account flow here. A file that isn't
 * shared that way, or a wrong id, makes Google respond with an HTML sign-in
 * or error page instead of the real export — treated as a failure with a
 * message that tells the admin what to check, rather than silently
 * indexing that HTML page as if it were the document's content.
 */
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
