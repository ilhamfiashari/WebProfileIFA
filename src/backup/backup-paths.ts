import { mkdirSync } from 'fs';
import { join } from 'path';
import { BadRequestException } from '@nestjs/common';

export const BACKUPS_DIR = join(process.cwd(), 'backups');
export const UPLOADS_DIR = join(process.cwd(), 'uploads');

/**
 * Prisma resolves a `file:` DATABASE_URL relative to prisma/schema.prisma's
 * own directory, not the process cwd — confirmed by the real dev.db living
 * at prisma/dev.db while DATABASE_URL is just "file:./dev.db". Derived here
 * instead of hardcoded so this keeps working if the filename ever changes.
 */
export function resolveDbPath(): string {
  const url = process.env.DATABASE_URL ?? '';
  if (!url.startsWith('file:')) {
    throw new Error(
      `DATABASE_URL "${url}" is not a file: URL — backup/restore only supports SQLite.`,
    );
  }
  const relative = url.slice('file:'.length);
  return join(process.cwd(), 'prisma', relative);
}

export function ensureBackupsDir(): void {
  mkdirSync(BACKUPS_DIR, { recursive: true });
}

/** A backup id is always a bare directory name we generated ourselves — this
 * rejects anything that could escape BACKUPS_DIR (path separators, "..") so
 * an id taken from a request param can never be used for path traversal. */
export function isSafeBackupId(id: string): boolean {
  return /^[a-zA-Z0-9_-]+$/.test(id);
}

export function backupDir(id: string): string {
  if (!isSafeBackupId(id)) {
    // A NestJS exception (not a plain Error) so a path-traversal-shaped id
    // in a request param surfaces as a clean 400, not a generic 500 that
    // leaks the fact that an unhandled exception happened.
    throw new BadRequestException(`Invalid backup id: "${id}"`);
  }
  return join(BACKUPS_DIR, id);
}
