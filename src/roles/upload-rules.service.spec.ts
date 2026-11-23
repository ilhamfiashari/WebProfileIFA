import { BadRequestException } from '@nestjs/common';
import { UploadRulesService } from './upload-rules.service';

describe('UploadRulesService', () => {
  const prisma = {
    uploadRule: {
      findMany: jest.fn(),
      upsert: jest.fn(),
    },
    uploadRuleRole: {
      deleteMany: jest.fn(),
      createMany: jest.fn(),
    },
    role: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
    },
    $transaction: jest.fn(),
  };
  const service = new UploadRulesService(prisma as never);

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.$transaction.mockImplementation((arg: unknown) =>
      typeof arg === 'function'
        ? (arg as (tx: typeof prisma) => unknown)(prisma)
        : Promise.all(arg as Promise<unknown>[]),
    );
  });

  describe('findAll', () => {
    it('falls back to the endpoint defaults when no row exists yet, and always includes the system role', async () => {
      prisma.uploadRule.findMany.mockResolvedValue([]);
      prisma.role.findFirst.mockResolvedValue({
        id: 'super',
        name: 'Super Admin',
      });

      const all = await service.findAll();

      const image = all.find((r) => r.endpointKey === 'uploads-image');
      expect(image?.allowedExtensions).toEqual(['png', 'jpg', 'jpeg']);
      expect(image?.maxSizeKb).toBe(1024);
      expect(image?.roles).toEqual([{ id: 'super', name: 'Super Admin' }]);
    });

    it('does not duplicate the system role if it was somehow already stored explicitly', async () => {
      prisma.uploadRule.findMany.mockResolvedValue([
        {
          endpointKey: 'uploads-image',
          allowedExtensionsCsv: 'png',
          maxSizeKb: 1024,
          maxFiles: 1,
          isActive: true,
          roles: [
            { role: { id: 'super', name: 'Super Admin', isSystem: true } },
          ],
        },
      ]);
      prisma.role.findFirst.mockResolvedValue({
        id: 'super',
        name: 'Super Admin',
      });

      const all = await service.findAll();
      const image = all.find((r) => r.endpointKey === 'uploads-image');
      expect(image?.roles).toHaveLength(1);
    });
  });

  describe('update', () => {
    it('rejects an extension the endpoint never actually accepts', async () => {
      await expect(
        service.update('course-materials-file', {
          allowedExtensions: ['pdf', 'zip'],
          maxSizeKb: 1024,
          maxFiles: 1,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.uploadRule.upsert).not.toHaveBeenCalled();
    });

    it('upserts a de-duplicated CSV for a valid subset', async () => {
      prisma.uploadRule.findMany.mockResolvedValue([]);
      prisma.role.findFirst.mockResolvedValue(null);

      await service.update('quality-chatbot-document', {
        allowedExtensions: ['pdf', 'pdf', 'docx'],
        maxSizeKb: 2048,
        maxFiles: 2,
        isActive: false,
      });

      expect(prisma.uploadRule.upsert).toHaveBeenCalledWith({
        where: { endpointKey: 'quality-chatbot-document' },
        create: {
          endpointKey: 'quality-chatbot-document',
          allowedExtensionsCsv: 'pdf,docx',
          maxSizeKb: 2048,
          maxFiles: 2,
          isActive: false,
        },
        update: {
          allowedExtensionsCsv: 'pdf,docx',
          maxSizeKb: 2048,
          maxFiles: 2,
          isActive: false,
        },
      });
    });
  });

  describe('updateRoles', () => {
    it('silently drops the system role from the stored rows', async () => {
      prisma.role.findMany.mockResolvedValue([
        { id: 'super', isSystem: true },
        { id: 'operator', isSystem: false },
      ]);
      prisma.uploadRule.upsert.mockResolvedValue({ id: 'rule-1' });
      prisma.uploadRule.findMany.mockResolvedValue([]);
      prisma.role.findFirst.mockResolvedValue(null);

      await service.updateRoles('uploads-image', {
        roleIds: ['super', 'operator'],
      });

      expect(prisma.uploadRuleRole.createMany).toHaveBeenCalledWith({
        data: [{ ruleId: 'rule-1', roleId: 'operator' }],
      });
    });

    it('rejects unknown role ids', async () => {
      prisma.role.findMany.mockResolvedValue([]);

      await expect(
        service.updateRoles('uploads-image', { roleIds: ['missing'] }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });
});
