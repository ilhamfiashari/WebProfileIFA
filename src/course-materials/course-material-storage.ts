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

// One meeting can now hold several PDFs (CourseMaterialFile) — each file is
// named on disk by its own row id, not the material's id. Pre-migration
// files keep working because the backfill reused the material's id as its
// one file's id (see the add_course_material_files migration).
export function courseMaterialFileDiskPath(fileId: string): string {
  return join(COURSE_MATERIALS_UPLOAD_DIR, `${fileId}.pdf`);
}

export function deleteCourseMaterialFileFromDisk(fileId: string): void {
  const path = courseMaterialFileDiskPath(fileId);
  if (existsSync(path)) unlinkSync(path);
}
