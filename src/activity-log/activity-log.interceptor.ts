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

type RequestWithActors = Request & {
  user?: { username?: unknown };
  // Set by UserServiceGuard for a verified visitor (student/dosen/other) —
  // see user-account/service-identity.ts.
  serviceUser?: { email?: unknown };
};

/**
 * Lists every successful change any signed-in principal makes — the admin
 * (create, edit, delete, approve, ...) as well as a verified visitor's own
 * self-service actions (submitting progress, booking a slot, posting a
 * comment, ...) — on the Activity Logs page. It sees only requests that
 * passed a guard and finished without an error, and stores which kind of
 * record and which id — never what was in the request body.
 */
@Injectable()
export class ActivityLogInterceptor implements NestInterceptor {
  constructor(private readonly log: ActivityLogService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') return next.handle();
    const request = context.switchToHttp().getRequest<RequestWithActors>();

    return next.handle().pipe(
      tap(() => {
        const actor = request.user?.username ?? request.serviceUser?.email;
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
