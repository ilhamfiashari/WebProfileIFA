import { existsSync, mkdirSync, unlinkSync, writeFileSync } from 'fs';
import { join } from 'path';

// Persists outside `dist/` and outside git (see .gitignore), same reasoning
// as feedback-report-storage.ts: attachments must survive rebuilds and
// `git pull` on the production deploy.
export const PERWALIAN_ISSUE_UPLOAD_DIR = join(
  process.cwd(),
  'uploads',
  'perwalian-issues',
);

export const MAX_ISSUE_ATTACHMENT_BYTES = 1024 * 1024;

const EXTENSION_BY_MIMETYPE: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'application/pdf': '.pdf',
};

export const MIMETYPE_BY_ISSUE_EXTENSION: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.pdf': 'application/pdf',
};

export function extensionForIssueAttachment(mimetype: string): string | null {
  return EXTENSION_BY_MIMETYPE[mimetype] ?? null;
}

// Stored under the issue's own (random cuid) id, never the client's name.
export function perwalianIssueFilePath(
  issueId: string,
  extension: string,
): string {
  return join(PERWALIAN_ISSUE_UPLOAD_DIR, `${issueId}${extension}`);
}

export function writePerwalianIssueFile(
  issueId: string,
  extension: string,
  buffer: Buffer,
): void {
  if (!existsSync(PERWALIAN_ISSUE_UPLOAD_DIR)) {
    mkdirSync(PERWALIAN_ISSUE_UPLOAD_DIR, { recursive: true });
  }
  writeFileSync(perwalianIssueFilePath(issueId, extension), buffer);
}

export function deletePerwalianIssueFile(
  issueId: string,
  extension: string,
): void {
  const path = perwalianIssueFilePath(issueId, extension);
  if (existsSync(path)) unlinkSync(path);
}
