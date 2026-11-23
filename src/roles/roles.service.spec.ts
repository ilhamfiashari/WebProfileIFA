import { BadRequestException, ConflictException } from '@nestjs/common';
import { RolesService } from './roles.service';

describe('RolesService', () => {
  const prisma = {
    role: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    adminUser: {
      findMany: jest.fn(),
      updateMany: jest.fn(),
      count: jest.fn(),
    },
    roleModulePermission: {
      deleteMany: jest.fn(),
      createMany: jest.fn(),
    },
    $transaction: jest.fn(),
  };
  const service = new RolesService(prisma as never);

  beforeEach(() => {
    jest.clearAllMocks();
    // Supports both the array form ($transaction([...])) used by
    // updateModulePermissions and the interactive callback form
    // ($transaction(async (tx) => ...)) used by updateMembers.
    prisma.$transaction.mockImplementation((arg: unknown) =>
      typeof arg === 'function'
        ? (arg as (tx: typeof prisma) => unknown)(prisma)
        : Promise.all(arg as Promise<unknown>[]),
    );
  });

  describe('create', () => {
    it('rejects a duplicate role name', async () => {
      prisma.role.findUnique.mockResolvedValue({ id: 'r1', name: 'Operator' });

      await expect(service.create({ name: 'Operator' })).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(prisma.role.create).not.toHaveBeenCalled();
    });

    it('creates with a trimmed name', async () => {
      prisma.role.findUnique.mockResolvedValue(null);
      prisma.role.create.mockResolvedValue({ id: 'r1', name: 'Operator' });

      await service.create({ name: '  Operator  ' });

      expect(prisma.role.create).toHaveBeenCalledWith({
        data: { name: 'Operator' },
      });
    });
  });

  describe('update', () => {
    it('rejects renaming a system role', async () => {
      prisma.role.findUnique
        .mockResolvedValueOnce({
          id: 'r1',
          name: 'Super Admin',
          isSystem: true,
        })
        // name-collision lookup must not even be reached
        .mockResolvedValue(null);

      await expect(
        service.update('r1', { name: 'Not Super Admin' }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.role.update).not.toHaveBeenCalled();
    });

    it('allows editing a system role description without touching its name', async () => {
      prisma.role.findUnique.mockResolvedValue({
        id: 'r1',
        name: 'Super Admin',
        isSystem: true,
      });
      prisma.role.update.mockResolvedValue({ id: 'r1' });

      await service.update('r1', { description: 'Updated text' });

      expect(prisma.role.update).toHaveBeenCalledWith({
        where: { id: 'r1' },
        data: { description: 'Updated text' },
      });
    });
  });

  describe('remove', () => {
    it('rejects deleting a system role', async () => {
      prisma.role.findUnique.mockResolvedValue({
        id: 'r1',
        isSystem: true,
        _count: { users: 0 },
      });

      await expect(service.remove('r1')).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(prisma.role.delete).not.toHaveBeenCalled();
    });

    it('rejects deleting a role that still has members', async () => {
      prisma.role.findUnique.mockResolvedValue({
        id: 'r1',
        isSystem: false,
        _count: { users: 2 },
      });

      await expect(service.remove('r1')).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(prisma.role.delete).not.toHaveBeenCalled();
    });

    it('deletes a custom role with no members', async () => {
      prisma.role.findUnique.mockResolvedValue({
        id: 'r1',
        isSystem: false,
        _count: { users: 0 },
      });
      prisma.role.delete.mockResolvedValue({ id: 'r1' });

      await service.remove('r1');

      expect(prisma.role.delete).toHaveBeenCalledWith({ where: { id: 'r1' } });
    });
  });

  describe('updateMembers', () => {
    it('rejects a reassignment that would leave zero admins on a system role', async () => {
      prisma.role.findUnique.mockResolvedValue({
        id: 'r-operator',
        isSystem: false,
      });
      prisma.adminUser.findMany.mockResolvedValue([{ id: 'u1' }]);
      // Moving the sole Super Admin's only member into this custom role
      // leaves no AdminUser pointed at any isSystem role.
      prisma.adminUser.count.mockResolvedValue(0);

      await expect(
        service.updateMembers('r-operator', { adminUserIds: ['u1'] }),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('reassigns members when at least one system-role admin remains', async () => {
      prisma.role.findUnique.mockResolvedValue({
        id: 'r-operator',
        isSystem: false,
      });
      prisma.adminUser.findMany.mockResolvedValue([{ id: 'u1' }]);
      prisma.adminUser.count.mockResolvedValue(1);
      jest.spyOn(service, 'findOne').mockResolvedValue({} as never);

      await service.updateMembers('r-operator', { adminUserIds: ['u1'] });

      expect(prisma.adminUser.updateMany).toHaveBeenNthCalledWith(1, {
        where: { roleId: 'r-operator' },
        data: { roleId: null },
      });
      expect(prisma.adminUser.updateMany).toHaveBeenNthCalledWith(2, {
        where: { id: { in: ['u1'] } },
        data: { roleId: 'r-operator' },
      });
    });

    it('rejects unknown admin user ids', async () => {
      prisma.role.findUnique.mockResolvedValue({ id: 'r1', isSystem: false });
      prisma.adminUser.findMany.mockResolvedValue([]);

      await expect(
        service.updateMembers('r1', { adminUserIds: ['missing'] }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('updateModulePermissions', () => {
    it('rejects configuring a system role (its access is implicit)', async () => {
      prisma.role.findUnique.mockResolvedValue({ id: 'r1', isSystem: true });

      await expect(
        service.updateModulePermissions('r1', { permissions: [] }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('de-duplicates repeated module keys, keeping the last value', async () => {
      prisma.role.findUnique.mockResolvedValue({ id: 'r1', isSystem: false });
      jest.spyOn(service, 'findOne').mockResolvedValue({} as never);

      await service.updateModulePermissions('r1', {
        permissions: [
          { moduleKey: 'courses', canView: true, canEdit: false },
          { moduleKey: 'courses', canView: true, canEdit: true },
        ],
      });

      expect(prisma.roleModulePermission.createMany).toHaveBeenCalledWith({
        data: [
          { roleId: 'r1', moduleKey: 'courses', canView: true, canEdit: true },
        ],
      });
    });
  });
});
