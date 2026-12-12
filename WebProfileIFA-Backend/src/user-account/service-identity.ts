import {
  CallHandler,
  CanActivate,
  ExecutionContext,
  Injectable,
  NestInterceptor,
  UseGuards,
  UseInterceptors,
  applyDecorators,
} from '@nestjs/common';
import type { Request } from 'express';
import type { Observable } from 'rxjs';
import { ServiceUser, UserServiceGuard } from './user-service.guard';

/**
 * Student / visitor self-service endpoints ("me" routes, comments, likes,
 * bookings, …).
 *
 * The Next.js server has already verified the visitor's session; it vouches
 * for them with the same short-lived signed token the account-security API
 * uses. These endpoints therefore no longer trust an `email` that merely
 * arrives in a query string or body: the guard requires a valid token, and
 * the interceptor below overwrites every identity field of the request with
 * the token's subject. A caller who can reach the port but does not hold
 * INTERNAL_API_SECRET cannot act as anyone, and one who does cannot ask for
 * somebody else's data by editing the email.
 */

type RequestWithIdentity = Request & { serviceUser?: ServiceUser };

/** Request fields that carry "who is asking" in the older endpoints. */
const IDENTITY_FIELDS = ['email', 'viewerEmail', 'authorEmail'] as const;

/** Like UserServiceGuard, but lets anonymous readers through untouched. */
@Injectable()
export class OptionalUserServiceGuard implements CanActivate {
  private readonly strict = new UserServiceGuard();

  canActivate(context: ExecutionContext): Promise<boolean> | boolean {
    const request = context.switchToHttp().getRequest<Request>();
    // No token at all = an anonymous reader; a token that is present must be
    // valid, so a forged one is rejected rather than silently ignored.
    if (!request.headers.authorization) return true;
    return this.strict.canActivate(context);
  }
}

@Injectable()
export class ServiceIdentityInterceptor implements NestInterceptor {
  private rewrite(container: Record<string, unknown>, email?: string) {
    for (const field of IDENTITY_FIELDS) {
      if (!(field in container)) continue;
      // Anonymous reader: whatever they typed is not an identity.
      if (email) container[field] = email;
      else delete container[field];
    }
  }

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<RequestWithIdentity>();
    const email = request.serviceUser?.email;

    // Express 5 builds `request.query` on every access, so a change made to
    // the object it returns is silently lost: replace the property instead.
    const query = { ...(request.query as Record<string, unknown>) };
    this.rewrite(query, email);
    Object.defineProperty(request, 'query', {
      value: query,
      writable: true,
      configurable: true,
      enumerable: true,
    });
    if (request.body && typeof request.body === 'object') {
      this.rewrite(request.body as Record<string, unknown>, email);
    }
    return next.handle();
  }
}

/**
 * Requires a verified visitor. Put it ABOVE `@UseInterceptors(FileInterceptor)`
 * on multipart routes: interceptors run in the order they are attached, and
 * this one must see the body multer has parsed.
 */
export function StudentSelfService() {
  return applyDecorators(
    UseGuards(UserServiceGuard),
    UseInterceptors(ServiceIdentityInterceptor),
  );
}

/** Same, for public reads that only personalise the answer when a token is sent. */
export function OptionalStudentSelfService() {
  return applyDecorators(
    UseGuards(OptionalUserServiceGuard),
    UseInterceptors(ServiceIdentityInterceptor),
  );
}
