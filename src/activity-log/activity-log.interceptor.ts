import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import type { Request } from 'express';
import { Observable, tap } from 'rxjs';
import { requestMeta } from '../admin-security/request-meta';
import { describeAdminRequest } from './activity-map';
import { ActivityLogService } from './activity-log.service';

/**
 * Lists every successful change the signed-in admin makes (create, edit,
 * delete, approve, ...) on the Activity Logs page. It sees only requests that
 * passed the admin guard and finished without an error, and stores which kind
 * of record and which id — never what was in the request body.
 */
@Injectable()
export class ActivityLogInterceptor implements NestInterceptor {
  constructor(private readonly log: ActivityLogService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') return next.handle();
    const request = context
      .switchToHttp()
      .getRequest<Request & { user?: { username?: unknown } }>();

    return next.handle().pipe(
      tap(() => {
        // Students' service tokens also populate request.user, but only the
        // admin principal has a username.
        const actor = request.user?.username;
        if (typeof actor !== 'string' || !actor) return;
        const described = describeAdminRequest(
          request.method,
          request.originalUrl,
        );
        if (!described) return;
        const meta = requestMeta(request);
        void this.log.record({
          ...described,
          actor,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        });
      }),
    );
  }
}
