import { Controller, Get, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesService } from './roles.service';

// Deliberately its own controller rather than nested under /roles: a
// literal path like "admin-users" declared under RolesController would need
// to come before the @Get(':id') handler or Nest's route matching would
// treat "admin-users" as an :id. Read-only — only exists to support the
// role member picker, never full AdminUser account management.
@UseGuards(JwtAuthGuard)
@Controller('admin-users')
export class AdminUsersController {
  constructor(private readonly rolesService: RolesService) {}

  @Get()
  findAll() {
    return this.rolesService.listAdminUsers();
  }
}
