import { existsSync, mkdirSync, unlinkSync } from 'fs';
import { join } from 'path';

// Persists outside `dist/` and outside git (see .gitignore), same reasoning
// as thesis-progress-storage.ts: uploaded files must survive rebuilds and
// `git pull` on the production deploy.
export const THESIS_SIGNATURE_UPLOAD_DIR = join(
  process.cwd(),
  'uploads',
  'thesis-signatures',
);

const EXTENSION_BY_MIMETYPE: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
};

export function extensionForSignatureMimetype(mimetype: string): string | null {
  return EXTENSION_BY_MIMETYPE[mimetype] ?? null;
}

export function ensureThesisSignatureUploadDir(): void {
  if (!existsSync(THESIS_SIGNATURE_UPLOAD_DIR)) {
    mkdirSync(THESIS_SIGNATURE_UPLOAD_DIR, { recursive: true });
  }
}

// One signature per student — keyed by the student's own id, never by a
// client-supplied name, so nothing can point this path outside the upload
// directory.
export function thesisSignatureFilePath(
  studentId: string,
  extension: string,
): string {
  return join(THESIS_SIGNATURE_UPLOAD_DIR, `${studentId}${extension}`);
}

export function deleteThesisSignatureFile(
  studentId: string,
  extension: string,
): void {
  const path = thesisSignatureFilePath(studentId, extension);
  if (existsSync(path)) unlinkSync(path);
}
