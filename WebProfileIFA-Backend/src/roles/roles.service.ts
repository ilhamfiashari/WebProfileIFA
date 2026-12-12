import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateRoleDto } from './dto/create-role.dto';
import { UpdateRoleDto } from './dto/update-role.dto';
import { UpdateMembersDto } from './dto/update-members.dto';
import { UpdateModulePermissionsDto } from './dto/update-module-permissions.dto';

@Injectable()
export class RolesService {
  constructor(private prisma: PrismaService) {}

  private async getRoleOrThrow(id: string) {
    const role = await this.prisma.role.findUnique({ where: { id } });
    if (!role) throw new NotFoundException(`Role "${id}" not found`);
    return role;
  }

  async findAll() {
    const roles = await this.prisma.role.findMany({
      orderBy: { createdAt: 'asc' },
      include: {
        _count: {
          select: {
            users: true,
            modulePermissions: true,
            uploadRuleRoles: true,
          },
        },
      },
    });
    return roles.map(({ _count, ...role }) => ({
      ...role,
      memberCount: _count.users,
      moduleCount: _count.modulePermissions,
      uploadRuleCount: _count.uploadRuleRoles,
    }));
  }

  async findOne(id: string) {
    const role = await this.prisma.role.findUnique({
      where: { id },
      include: {
        modulePermissions: { orderBy: { moduleKey: 'asc' } },
        users: {
          select: { id: true, username: true, createdAt: true },
          orderBy: { username: 'asc' },
        },
        _count: { select: { uploadRuleRoles: true } },
      },
    });
    if (!role) throw new NotFoundException(`Role "${id}" not found`);
    const { _count, ...rest } = role;
    return { ...rest, uploadRuleCount: _count.uploadRuleRoles };
  }

  listAdminUsers() {
    return this.prisma.adminUser.findMany({
      select: {
        id: true,
        username: true,
        roleId: true,
        role: { select: { id: true, name: true } },
        createdAt: true,
      },
      orderBy: { username: 'asc' },
    });
  }

  async create(dto: CreateRoleDto) {
    const name = dto.name.trim();
    const existing = await this.prisma.role.findUnique({ where: { name } });
    if (existing) {
      throw new ConflictException(`Role "${name}" already exists`);
    }
    return this.prisma.role.create({ data: { ...dto, name } });
  }

  async update(id: string, dto: UpdateRoleDto) {
    const role = await this.getRoleOrThrow(id);
    const name = dto.name?.trim();

    if (role.isSystem && name !== undefined && name !== role.name) {
      throw new BadRequestException('System role name cannot be changed.');
    }
    if (name && name !== role.name) {
      const existing = await this.prisma.role.findUnique({ where: { name } });
      if (existing)
        throw new ConflictException(`Role "${name}" already exists`);
    }

    return this.prisma.role.update({
      where: { id },
      data: { ...dto, ...(name && { name }) },
    });
  }

  async remove(id: string) {
    const role = await this.prisma.role.findUnique({
      where: { id },
      include: { _count: { select: { users: true } } },
    });
    if (!role) throw new NotFoundException(`Role "${id}" not found`);
    if (role.isSystem) {
      throw new BadRequestException('System role cannot be deleted.');
    }
    if (role._count.users > 0) {
      throw new ConflictException(
        'Role still has members assigned. Reassign them before deleting this role.',
      );
    }
    return this.prisma.role.delete({ where: { id } });
  }

  /**
   * Full-replace membership. Also guards against orphaning the admin panel:
   * whichever role is being edited, if the write would leave zero AdminUser
   * rows pointed at any isSystem role, it's rejected — this is what stops a
   * mistaken member edit (on this role OR on some other role stealing the
   * last Super Admin) from locking every admin out of their own panel.
   */
  async updateMembers(id: string, dto: UpdateMembersDto) {
    await this.getRoleOrThrow(id);
    const uniqueIds = [...new Set(dto.adminUserIds)];

    if (uniqueIds.length) {
      const found = await this.prisma.adminUser.findMany({
        where: { id: { in: uniqueIds } },
        select: { id: true },
      });
      if (found.length !== uniqueIds.length) {
        throw new BadRequestException(
          'One or more admin users were not found.',
        );
      }
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.adminUser.updateMany({
        where: { roleId: id },
        data: { roleId: null },
      });
      if (uniqueIds.length) {
        await tx.adminUser.updateMany({
          where: { id: { in: uniqueIds } },
          data: { roleId: id },
        });
      }
      const remainingSystemMembers = await tx.adminUser.count({
        where: { role: { isSystem: true } },
      });
      if (remainingSystemMembers === 0) {
        throw new ConflictException(
          'At least one admin account must stay assigned to a system role.',
        );
      }
    });

    return this.findOne(id);
  }

  async updateModulePermissions(id: string, dto: UpdateModulePermissionsDto) {
    const role = await this.getRoleOrThrow(id);
    if (role.isSystem) {
      throw new BadRequestException(
        'System role already has access to every module; it has nothing to configure.',
      );
    }

    const deduped = [
      ...new Map(dto.permissions.map((p) => [p.moduleKey, p])).values(),
    ];

    await this.prisma.$transaction([
      this.prisma.roleModulePermission.deleteMany({ where: { roleId: id } }),
      this.prisma.roleModulePermission.createMany({
        data: deduped.map((p) => ({
          roleId: id,
          moduleKey: p.moduleKey,
          canView: p.canView,
          canEdit: p.canEdit,
        })),
      }),
    ]);

    return this.findOne(id);
  }
}
