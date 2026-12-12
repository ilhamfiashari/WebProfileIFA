import { existsSync, mkdirSync, unlinkSync } from 'fs';
import { join } from 'path';

// Persists outside `dist/` and outside git (see .gitignore), same reasoning
// as course-material-storage.ts / thesis-progress-storage.ts: uploaded
// screenshots must survive rebuilds and `git pull` on the production deploy.
export const FEEDBACK_REPORT_UPLOAD_DIR = join(
  process.cwd(),
  'uploads',
  'feedback-reports',
);

const EXTENSION_BY_MIMETYPE: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
};

export function extensionForScreenshotMimetype(
  mimetype: string,
): string | null {
  return EXTENSION_BY_MIMETYPE[mimetype] ?? null;
}

export function ensureFeedbackReportUploadDir(): void {
  if (!existsSync(FEEDBACK_REPORT_UPLOAD_DIR)) {
    mkdirSync(FEEDBACK_REPORT_UPLOAD_DIR, { recursive: true });
  }
}

export function feedbackReportFilePath(
  reportId: string,
  extension: string,
): string {
  return join(FEEDBACK_REPORT_UPLOAD_DIR, `${reportId}${extension}`);
}

export function deleteFeedbackReportFile(
  reportId: string,
  extension: string,
): void {
  const path = feedbackReportFilePath(reportId, extension);
  if (existsSync(path)) unlinkSync(path);
}
