import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';

// This must be a real cost-12 hash. An invalid hash returns immediately and
// leaks whether a username exists through a large response-time difference.
export const UNKNOWN_USER_HASH =
  '$2b$12$G8jv6Rx5IoHCfOUwHGW9YeW0qxt29ivKfuF7nKpP8VZJBkhTskcdW';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
  ) {}

  async login(username: string, password: string) {
    const admin = await this.prisma.adminUser.findUnique({
      where: { username },
    });

    if (!admin) {
      // Run a hash comparison anyway so login timing doesn't reveal
      // whether the username exists.
      await bcrypt.compare(password, UNKNOWN_USER_HASH);
      throw new UnauthorizedException('Invalid username or password');
    }

    const passwordValid = await bcrypt.compare(password, admin.passwordHash);
    if (!passwordValid) {
      throw new UnauthorizedException('Invalid username or password');
    }

    const accessToken = await this.jwtService.signAsync({
      sub: admin.id,
      username: admin.username,
      tokenVersion: admin.tokenVersion,
    });

    return {
      accessToken,
      user: { id: admin.id, username: admin.username },
    };
  }

  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
  ) {
    const admin = await this.prisma.adminUser.findUnique({
      where: { id: userId },
    });

    if (!admin) {
      throw new UnauthorizedException();
    }

    const currentValid = await bcrypt.compare(
      currentPassword,
      admin.passwordHash,
    );
    if (!currentValid) {
      throw new BadRequestException('Current password is incorrect');
    }

    if (Buffer.byteLength(newPassword, 'utf8') > 72) {
      throw new BadRequestException('New password must not exceed 72 bytes');
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);
    await this.prisma.adminUser.update({
      where: { id: userId },
      data: { passwordHash, tokenVersion: { increment: 1 } },
    });

    return { success: true };
  }
}
