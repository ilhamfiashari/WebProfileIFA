import { existsSync, mkdirSync } from 'fs';
import { join } from 'path';

// Persists outside `dist/` and outside git (see .gitignore), same reasoning
// as thesis-progress-storage.ts: uploaded files must survive rebuilds and
// `git pull` on the production deploy.
export const PLAGIARISM_CHECK_UPLOAD_DIR = join(
  process.cwd(),
  'uploads',
  'plagiarism-checks',
);

export function ensurePlagiarismCheckUploadDir(): void {
  if (!existsSync(PLAGIARISM_CHECK_UPLOAD_DIR)) {
    mkdirSync(PLAGIARISM_CHECK_UPLOAD_DIR, { recursive: true });
  }
}

// One row per student, PDF-only, so the path never changes between
// submissions — a resubmission simply overwrites the same file, leaving
// nothing dangling to clean up.
export function plagiarismCheckFilePath(requestId: string): string {
  return join(PLAGIARISM_CHECK_UPLOAD_DIR, `${requestId}.pdf`);
}
