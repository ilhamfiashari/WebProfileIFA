import { existsSync, mkdirSync, unlinkSync } from 'fs';
import { join } from 'path';

// Persists outside `dist/` and outside git (see .gitignore) so uploaded
// files survive both rebuilds and `git pull` on the production deploy.
export const COURSE_MATERIALS_UPLOAD_DIR = join(
  process.cwd(),
  'uploads',
  'course-materials',
);

export function ensureCourseMaterialsUploadDir(): void {
  if (!existsSync(COURSE_MATERIALS_UPLOAD_DIR)) {
    mkdirSync(COURSE_MATERIALS_UPLOAD_DIR, { recursive: true });
  }
}

export function courseMaterialFilePath(materialId: string): string {
  return join(COURSE_MATERIALS_UPLOAD_DIR, `${materialId}.pdf`);
}

export function deleteCourseMaterialFile(materialId: string): void {
  const path = courseMaterialFilePath(materialId);
  if (existsSync(path)) unlinkSync(path);
}
