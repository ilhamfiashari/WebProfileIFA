import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import type { ServiceUser } from './user-service.guard';
import { UserSessionsService } from './user-sessions.service';

/**
 * How much of a session an endpoint needs. The default is a fully active one
 * (revoked, expired, idle, or still-on-the-MFA-prompt sessions are refused),
 * so an endpoint is protected unless it explicitly opts out:
 *  - 'none': the endpoint is what creates/inspects sessions
 *  - 'any':  an MFA prompt endpoint, which must accept a still-pending session
 *            and applies its own, stricter checks
 */
export type SessionPolicyLevel = 'none' | 'any';
const SESSION_POLICY_KEY = 'user-account:session-policy';
export const SessionPolicy = (level: SessionPolicyLevel) =>
  SetMetadata(SESSION_POLICY_KEY, level);

@Injectable()
export class ActiveSessionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sessions: UserSessionsService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const policy = this.reflector.getAllAndOverride<
      SessionPolicyLevel | undefined
    >(SESSION_POLICY_KEY, [context.getHandler(), context.getClass()]);
    if (policy === 'none') return true;

    const request = context
      .switchToHttp()
      .getRequest<Request & { serviceUser?: ServiceUser }>();
    const user = request.serviceUser;
    if (!user) throw new ForbiddenException();

    const { state } = await this.sessions.findSession(user.sid, user.email);
    if (policy === 'any' ? state !== 'invalid' : state === 'active') {
      return true;
    }
    throw new ForbiddenException('Sesi tidak valid. Silakan login ulang.');
  }
}
