import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateUploadRuleDto } from './dto/update-upload-rule.dto';
import { UpdateUploadRuleRolesDto } from './dto/update-upload-rule-roles.dto';
import { UPLOAD_ENDPOINTS, findUploadEndpoint } from './upload-endpoints';

@Injectable()
export class UploadRulesService {
  constructor(private prisma: PrismaService) {}

  private splitExtensions(csv: string) {
    return csv.split(',').filter(Boolean);
  }

  private getEndpointOrThrow(key: string) {
    const endpoint = findUploadEndpoint(key);
    if (!endpoint)
      throw new NotFoundException(`Upload endpoint "${key}" not found`);
    return endpoint;
  }

  async findAll() {
    const [rules, systemRole] = await Promise.all([
      this.prisma.uploadRule.findMany({
        include: {
          roles: {
            include: {
              role: { select: { id: true, name: true, isSystem: true } },
            },
          },
        },
      }),
      this.prisma.role.findFirst({
        where: { isSystem: true },
        select: { id: true, name: true },
      }),
    ]);

    return UPLOAD_ENDPOINTS.map((endpoint) => {
      const rule = rules.find((r) => r.endpointKey === endpoint.key);
      const explicitRoles = (rule?.roles ?? []).map((r) => r.role);
      const roles =
        systemRole && !explicitRoles.some((r) => r.id === systemRole.id)
          ? [systemRole, ...explicitRoles]
          : explicitRoles;

      return {
        endpointKey: endpoint.key,
        name: endpoint.name,
        description: endpoint.description,
        method: endpoint.method,
        path: endpoint.path,
        moduleKey: endpoint.moduleKey,
        allowedExtensions: rule
          ? this.splitExtensions(rule.allowedExtensionsCsv)
          : [...endpoint.defaultExtensions],
        maxSizeKb: rule?.maxSizeKb ?? endpoint.defaultMaxSizeKb,
        maxFiles: rule?.maxFiles ?? endpoint.defaultMaxFiles,
        isActive: rule?.isActive ?? true,
        roles,
      };
    });
  }

  async findOne(endpointKey: string) {
    const all = await this.findAll();
    const found = all.find((r) => r.endpointKey === endpointKey);
    if (!found)
      throw new NotFoundException(`Upload endpoint "${endpointKey}" not found`);
    return found;
  }

  private defaultsFor(endpointKey: string) {
    const endpoint = this.getEndpointOrThrow(endpointKey);
    return {
      endpointKey,
      allowedExtensionsCsv: endpoint.defaultExtensions.join(','),
      maxSizeKb: endpoint.defaultMaxSizeKb,
      maxFiles: endpoint.defaultMaxFiles,
      isActive: true,
    };
  }

  async update(endpointKey: string, dto: UpdateUploadRuleDto) {
    const endpoint = this.getEndpointOrThrow(endpointKey);
    const unknown = dto.allowedExtensions.filter(
      (ext) => !endpoint.defaultExtensions.includes(ext),
    );
    if (unknown.length) {
      throw new BadRequestException(
        `"${endpoint.name}" tidak pernah menerima ${unknown.join(', ')} di kode saat ini — pilih dari: ${endpoint.defaultExtensions.join(', ')}.`,
      );
    }

    const allowedExtensionsCsv = [...new Set(dto.allowedExtensions)].join(',');
    await this.prisma.uploadRule.upsert({
      where: { endpointKey },
      create: {
        endpointKey,
        allowedExtensionsCsv,
        maxSizeKb: dto.maxSizeKb,
        maxFiles: dto.maxFiles,
        isActive: dto.isActive ?? true,
      },
      update: {
        allowedExtensionsCsv,
        maxSizeKb: dto.maxSizeKb,
        maxFiles: dto.maxFiles,
        ...(dto.isActive !== undefined && { isActive: dto.isActive }),
      },
    });

    return this.findOne(endpointKey);
  }

  /**
   * Full-replace of which roles may use this endpoint. The isSystem role is
   * never stored — it's always implicitly included (see findAll) — so it's
   * silently dropped from whatever list is submitted rather than rejected,
   * the same way a module-permission edit ignores it.
   */
  async updateRoles(endpointKey: string, dto: UpdateUploadRuleRolesDto) {
    this.getEndpointOrThrow(endpointKey);

    const uniqueIds = [...new Set(dto.roleIds)];
    const roles = uniqueIds.length
      ? await this.prisma.role.findMany({ where: { id: { in: uniqueIds } } })
      : [];
    if (roles.length !== uniqueIds.length) {
      throw new BadRequestException('One or more roles were not found.');
    }
    const nonSystemIds = roles.filter((r) => !r.isSystem).map((r) => r.id);

    const rule = await this.prisma.uploadRule.upsert({
      where: { endpointKey },
      create: this.defaultsFor(endpointKey),
      update: {},
    });

    await this.prisma.$transaction([
      this.prisma.uploadRuleRole.deleteMany({ where: { ruleId: rule.id } }),
      this.prisma.uploadRuleRole.createMany({
        data: nonSystemIds.map((roleId) => ({ ruleId: rule.id, roleId })),
      }),
    ]);

    return this.findOne(endpointKey);
  }
}
