import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

export function migrateTestDatabase(workDir: string): string {
  // Some SQLite schema engines fail before the first migration if the
  // database file is absent. Only create a new file in the suite's temp dir.
  const file = join(workDir, 'test.db');
  writeFileSync(file, '', { flag: 'wx' });
  const url = `file:${file}`;
  execFileSync('npx', ['prisma', 'migrate', 'deploy'], {
    env: { ...process.env, DATABASE_URL: url },
    stdio: ['ignore', 'ignore', 'pipe'],
  });
  return url;
}
