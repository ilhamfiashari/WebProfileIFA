import { existsSync, mkdirSync, unlinkSync } from 'fs';
import { join } from 'path';
import { safePathUnder } from '../common/safe-path';

// Persists outside `dist/` and outside git (see .gitignore), same reasoning
// as course-material-storage.ts: uploaded files must survive rebuilds and
// `git pull` on the production deploy.
export const THESIS_PROGRESS_UPLOAD_DIR = join(
  process.cwd(),
  'uploads',
  'thesis-progress',
);

const EXTENSION_BY_MIMETYPE: Record<string, string> = {
  'application/pdf': '.pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document':
    '.docx',
};

export function extensionForProgressMimetype(mimetype: string): string | null {
  return EXTENSION_BY_MIMETYPE[mimetype] ?? null;
}

export function ensureThesisProgressUploadDir(): void {
  if (!existsSync(THESIS_PROGRESS_UPLOAD_DIR)) {
    mkdirSync(THESIS_PROGRESS_UPLOAD_DIR, { recursive: true });
  }
}

export function thesisProgressFilePath(
  progressId: string,
  extension: string,
): string {
  return safePathUnder(THESIS_PROGRESS_UPLOAD_DIR, `${progressId}${extension}`);
}

export function deleteThesisProgressFile(
  progressId: string,
  extension: string,
): void {
  const path = thesisProgressFilePath(progressId, extension);
  if (existsSync(path)) unlinkSync(path);
}
