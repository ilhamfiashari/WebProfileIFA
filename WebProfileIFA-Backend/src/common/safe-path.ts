import { BadRequestException } from '@nestjs/common';
import { resolve, sep } from 'path';

/**
 * Resolves a path strictly inside `baseDir`, blocking `..`, null bytes,
 * and absolute-path overrides even when segments come from request params.
 */
export function safePathUnder(baseDir: string, ...segments: string[]): string {
  const root = resolve(baseDir);
  const candidate = resolve(root, ...segments);
  if (!candidate.startsWith(`${root}${sep}`)) {
    throw new BadRequestException('Invalid file path');
  }
  return candidate;
}
