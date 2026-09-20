import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
  createParamDecorator,
} from '@nestjs/common';
import { jwtVerify } from 'jose';
import type { Request } from 'express';

export const SERVICE_TOKEN_ISSUER = 'webprofileifa-frontend';
export const SERVICE_TOKEN_AUDIENCE = 'webprofileifa-user-api';
const MIN_SECRET_LENGTH = 32;

export type ServiceUser = {
  /** Lower-cased, Google-verified email the frontend vouches for. */
  email: string;
  /** UserSession id from the signed cookie; absent only while a session is being created. */
  sid?: string;
};

type RequestWithServiceUser = Request & { serviceUser?: ServiceUser };

export function getServiceSecret(): Uint8Array {
  const secret = process.env.INTERNAL_API_SECRET?.trim();
  if (!secret || secret.length < MIN_SECRET_LENGTH) {
    throw new Error(
      `INTERNAL_API_SECRET must be set to at least ${MIN_SECRET_LENGTH} characters`,
    );
  }
  return new TextEncoder().encode(secret);
}

/**
 * Authenticates the Next.js server itself, on behalf of a logged-in visitor.
 *
 * The older student endpoints trust an `email` in the request body because the
 * API only listens on 127.0.0.1. Account-security endpoints (sessions, MFA,
 * passkeys, data export) get a stronger boundary: every call must carry a
 * short-lived JWT, signed with a secret only the two servers share, that names
 * the email and session. A caller that merely reaches the port — an SSRF, a
 * co-hosted process — cannot act as anyone without that secret.
 */
@Injectable()
export class UserServiceGuard implements CanActivate {
  private readonly logger = new Logger(UserServiceGuard.name);

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithServiceUser>();

    let key: Uint8Array;
    try {
      key = getServiceSecret();
    } catch (error) {
      this.logger.error((error as Error).message);
      throw new ServiceUnavailableException(
        'Layanan akun belum dikonfigurasi.',
      );
    }

    const header = request.headers.authorization;
    const token = header?.startsWith('Bearer ') ? header.slice(7).trim() : '';
    if (!token) throw new UnauthorizedException();

    try {
      const { payload } = await jwtVerify(token, key, {
        algorithms: ['HS256'],
        issuer: SERVICE_TOKEN_ISSUER,
        audience: SERVICE_TOKEN_AUDIENCE,
        // The frontend mints a fresh token per call; a leaked one is useless
        // a minute later.
        maxTokenAge: '60s',
        requiredClaims: ['sub', 'exp', 'iat'],
      });

      const email =
        typeof payload.sub === 'string' ? payload.sub.trim().toLowerCase() : '';
      if (!email || email.length > 254 || !email.includes('@')) {
        throw new Error('invalid subject');
      }
      const sid = typeof payload.sid === 'string' ? payload.sid : undefined;
      request.serviceUser = { email, sid };
      return true;
    } catch {
      throw new UnauthorizedException();
    }
  }
}

export const CurrentServiceUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): ServiceUser => {
    const request = context.switchToHttp().getRequest<RequestWithServiceUser>();
    if (!request.serviceUser) throw new UnauthorizedException();
    return request.serviceUser;
  },
);
