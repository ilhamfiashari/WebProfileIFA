import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { AdminSessionsService } from '../../admin-security/admin-sessions.service';
import { PrismaService } from '../../prisma/prisma.service';

type JwtPayload = {
  sub: string;
  username: string;
  tokenVersion: number;
  sid?: string;
};

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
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
      algorithms: ['HS256'],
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

    // Every admin login is a tracked session. A token without one (issued
    // before sessions existed) or whose session was revoked, expired, or is
    // still waiting on its MFA prompt is not a login.
    const { session, state } = await this.sessions.findSession(
      payload.sid,
      admin.id,
    );
    if (!session || state !== 'active') {
      throw new UnauthorizedException();
    }
    await this.sessions.touch(session);

    return { id: admin.id, username: admin.username, sid: session.id };
  }
}
