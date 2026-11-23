import { existsSync, mkdirSync, unlinkSync } from 'fs';
import { join } from 'path';
import { safePathUnder } from '../common/safe-path';

export type UploadedDocumentExtension = 'pdf' | 'pptx';

export const SOURCE_TYPE_BY_MIMETYPE: Record<
  string,
  UploadedDocumentExtension
> = {
  'application/pdf': 'pdf',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation':
    'pptx',
};

export const MIMETYPE_BY_UPLOADED_EXTENSION: Record<
  UploadedDocumentExtension,
  string
> = {
  pdf: 'application/pdf',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
};

// Same rationale as course-material-storage.ts: outside `dist/` and outside
// git, so uploaded files survive rebuilds and `git pull`.
export const PERWALIAN_DOCUMENTS_UPLOAD_DIR = join(
  process.cwd(),
  'uploads',
  'perwalian-documents',
);

export function ensurePerwalianDocumentsUploadDir(): void {
  if (!existsSync(PERWALIAN_DOCUMENTS_UPLOAD_DIR)) {
    mkdirSync(PERWALIAN_DOCUMENTS_UPLOAD_DIR, { recursive: true });
  }
}

/** Only uploaded sources (pdf/pptx) have a file on disk — Google-link
 * sources are re-fetched from their URL every time, never stored here. */
export function perwalianDocumentDiskPath(
  documentId: string,
  ext: UploadedDocumentExtension,
): string {
  return safePathUnder(PERWALIAN_DOCUMENTS_UPLOAD_DIR, `${documentId}.${ext}`);
}

export function deletePerwalianDocumentFromDisk(
  documentId: string,
  ext: UploadedDocumentExtension,
): void {
  const path = perwalianDocumentDiskPath(documentId, ext);
  if (existsSync(path)) unlinkSync(path);
}
