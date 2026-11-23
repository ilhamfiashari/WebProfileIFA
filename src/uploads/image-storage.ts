import { existsSync, mkdirSync, readdirSync, statSync } from 'fs';
import { join } from 'path';
import { safePathUnder } from '../common/safe-path';

// Persists outside `dist/` and outside git (see .gitignore) so uploaded
// images survive both rebuilds and `git pull` on the production deploy —
// same convention as course-materials' storage.
export const IMAGE_UPLOAD_DIR = join(process.cwd(), 'uploads', 'images');

export function ensureImageUploadDir(): void {
  if (!existsSync(IMAGE_UPLOAD_DIR)) {
    mkdirSync(IMAGE_UPLOAD_DIR, { recursive: true });
  }
}

export function imageFilePath(filename: string): string {
  return safePathUnder(IMAGE_UPLOAD_DIR, filename);
}

const EXTENSION_BY_MIMETYPE: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
};

export function extensionForMimetype(mimetype: string): string | null {
  return EXTENSION_BY_MIMETYPE[mimetype] ?? null;
}

const CONTENT_TYPE_BY_EXTENSION: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
};

export function contentTypeForFilename(filename: string): string | null {
  const dot = filename.lastIndexOf('.');
  if (dot < 0) return null;
  return CONTENT_TYPE_BY_EXTENSION[filename.slice(dot).toLowerCase()] ?? null;
}

// Filenames come from this generator only (never from user input), so a
// plain identifier check is enough to rule out path traversal when serving.
export function isSafeImageFilename(filename: string): boolean {
  return /^[a-z0-9-]+\.(png|jpe?g)$/i.test(filename);
}

export type ImageUploadEntry = {
  filename: string;
  url: string;
  uploadedAt: string;
};

// Powers the admin "Pilih dari Media" picker — a plain directory listing,
// since uploads are never recorded anywhere else (see IMAGE_UPLOAD_DIR).
export function listImageUploads(): ImageUploadEntry[] {
  if (!existsSync(IMAGE_UPLOAD_DIR)) return [];

  return readdirSync(IMAGE_UPLOAD_DIR)
    .filter(isSafeImageFilename)
    .map((filename) => ({
      filename,
      url: `/uploads/image/${filename}`,
      uploadedAt: statSync(imageFilePath(filename)).mtime.toISOString(),
    }))
    .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
}
