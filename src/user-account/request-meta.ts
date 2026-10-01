import type { Request } from 'express';
import type { RequestMeta } from './user-account.constants';

// Mirrors admin-security/request-meta.ts. The Next.js server forwards the
// browser's own User-Agent in a dedicated header (its own fetch's User-Agent
// would describe Node, not the device); the client IP arrives through
// X-Forwarded-For, which Express resolves into request.ip.
export function requestMeta(request: Request): RequestMeta {
  const forwarded = request.headers['x-client-user-agent'];
  return {
    ipAddress: request.ip,
    userAgent: typeof forwarded === 'string' ? forwarded : undefined,
  };
}
