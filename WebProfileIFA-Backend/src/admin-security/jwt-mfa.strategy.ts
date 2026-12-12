import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from '../prisma/prisma.service';
import { AdminSessionsService } from './admin-sessions.service';

type JwtPayload = {
  sub: string;
  username: string;
  tokenVersion: number;
  sid?: string;
};

/**
 * Like the main `jwt` strategy, but also accepts a login that is still on
 * its MFA prompt. Only the handful of endpoints that *complete* the prompt use
 * it (see JwtMfaGuard); every other admin endpoint stays on the stricter
 * strategy, so a password alone can never reach them.
 */
@Injectable()
export class JwtMfaStrategy extends PassportStrategy(Strategy, 'jwt-mfa') {
  constructor(
    private prisma: PrismaService,
    private sessions: AdminSessionsService,
  ) {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
      throw new Error('JWT_SECRET environment variable is not set');
    }
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: secret,
    });
  }

  async validate(payload: JwtPayload) {
    const admin = await this.prisma.adminUser.findUnique({
      where: { id: payload.sub },
    });
    if (
      !admin ||
      admin.username !== payload.username ||
      admin.tokenVersion !== payload.tokenVersion
    ) {
      throw new UnauthorizedException();
    }

    const { state } = await this.sessions.findSession(payload.sid, admin.id);
    if (state === 'invalid') throw new UnauthorizedException();

    return {
      id: admin.id,
      username: admin.username,
      sid: payload.sid,
      mfaPending: state === 'mfa_pending',
    };
  }
}
