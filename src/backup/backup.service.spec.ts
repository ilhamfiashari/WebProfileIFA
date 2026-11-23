import { BadRequestException } from '@nestjs/common';
import { BackupService } from './backup.service';
import type { BackupMeta } from './backup.service';

// This service is deliberately filesystem/child_process heavy (VACUUM INTO,
// tar, atomic renames) — that mechanism was verified by hand against the
// real dev database (VACUUM INTO produced a valid, queryable backup file)
// and is re-verified end-to-end against the real filesystem as part of
// shipping this feature, not mocked here. What's unit-tested is the
// pure validation logic that runs before any of that I/O.
describe('BackupService', () => {
  const prisma = {} as never;
  const service = new BackupService(prisma);

  describe('create', () => {
    it('rejects a request with neither component selected', async () => {
      await expect(
        service.create(
          { includeDatabase: false, includeFiles: false },
          'admin',
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('restore', () => {
    const baseMeta: BackupMeta = {
      id: '2026-10-15T00-00-00-000Z',
      createdAt: '2026-10-15T00:00:00.000Z',
      triggeredBy: 'admin',
      includesDatabase: true,
      includesFiles: false,
      dbSizeBytes: 1024,
      filesSizeBytes: null,
      status: 'success',
      error: null,
    };

    it('rejects a request with neither component selected', async () => {
      jest.spyOn(service, 'get').mockReturnValue(baseMeta);
      await expect(
        service.restore(baseMeta.id, { database: false, files: false }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects restoring a component the backup never captured', async () => {
      jest.spyOn(service, 'get').mockReturnValue(baseMeta);
      await expect(
        service.restore(baseMeta.id, { database: false, files: true }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });
});
