import { existsSync, mkdirSync, unlinkSync } from 'fs';
import { join } from 'path';
import { safePathUnder } from '../common/safe-path';

export type UploadedDocumentExtension = 'pdf' | 'docx' | 'xlsx' | 'md';

export const SOURCE_TYPE_BY_MIMETYPE: Record<
  string,
  UploadedDocumentExtension
> = {
  'application/pdf': 'pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document':
    'docx',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
  // Browsers disagree on what they send for .md — "text/markdown",
  // "text/plain", or no sniffable type at all depending on OS/browser — so
  // the controller gates markdown uploads on the file extension instead and
  // only uses this map for the handful of common mimetypes a browser might
  // actually send, same spirit as xlsx's assertXlsxArchive fallback.
  'text/markdown': 'md',
  'text/x-markdown': 'md',
};

export const MIMETYPE_BY_UPLOADED_EXTENSION: Record<
  UploadedDocumentExtension,
  string
> = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  md: 'text/markdown',
};

/** Mimetype first; .md/.markdown falls back to the file extension since
 * browsers send inconsistent (or no) mimetype for plain text — matches
 * xlsx's own "don't trust the mimetype" carve-out in upload-safety.ts. */
export function resolveUploadedExtension(file: {
  mimetype: string;
  originalname: string;
}): UploadedDocumentExtension | null {
  const byMimetype = SOURCE_TYPE_BY_MIMETYPE[file.mimetype];
  if (byMimetype) return byMimetype;
  if (/\.(md|markdown)$/i.test(file.originalname)) return 'md';
  return null;
}

// Same rationale as perwalian-document-storage.ts: outside `dist/` and
// outside git, so uploaded files survive rebuilds and `git pull`.
export const QUALITY_DOCUMENTS_UPLOAD_DIR = join(
  process.cwd(),
  'uploads',
  'quality-documents',
);

export function ensureQualityDocumentsUploadDir(): void {
  if (!existsSync(QUALITY_DOCUMENTS_UPLOAD_DIR)) {
    mkdirSync(QUALITY_DOCUMENTS_UPLOAD_DIR, { recursive: true });
  }
}

/** Only uploaded sources (pdf/docx/xlsx) have a file on disk — Google-link
 * sources are re-fetched from their URL every time, never stored here. */
export function qualityDocumentDiskPath(
  documentId: string,
  ext: UploadedDocumentExtension,
): string {
  return safePathUnder(QUALITY_DOCUMENTS_UPLOAD_DIR, `${documentId}.${ext}`);
}

export function deleteQualityDocumentFromDisk(
  documentId: string,
  ext: UploadedDocumentExtension,
): void {
  const path = qualityDocumentDiskPath(documentId, ext);
  if (existsSync(path)) unlinkSync(path);
}
