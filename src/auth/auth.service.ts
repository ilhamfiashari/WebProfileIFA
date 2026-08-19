import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';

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
      await bcrypt.compare(password, '$2a$12$invalidsaltinvalidsaltinvalidsal');
      throw new UnauthorizedException('Invalid username or password');
    }

    const passwordValid = await bcrypt.compare(password, admin.passwordHash);
    if (!passwordValid) {
      throw new UnauthorizedException('Invalid username or password');
    }

    const accessToken = await this.jwtService.signAsync({
      sub: admin.id,
      username: admin.username,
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

    const passwordHash = await bcrypt.hash(newPassword, 12);
    await this.prisma.adminUser.update({
      where: { id: userId },
      data: { passwordHash },
    });

    return { success: true };
  }
}
