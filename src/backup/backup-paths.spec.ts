import { backupDir, isSafeBackupId } from './backup-paths';

describe('backup-paths', () => {
  describe('isSafeBackupId', () => {
    it('accepts the ids this service actually generates', () => {
      expect(isSafeBackupId('2026-10-15T20-30-00-000Z')).toBe(true);
    });

    it('rejects anything that could escape the backups directory', () => {
      expect(isSafeBackupId('../../etc/passwd')).toBe(false);
      expect(isSafeBackupId('..')).toBe(false);
      expect(isSafeBackupId('foo/bar')).toBe(false);
      expect(isSafeBackupId('foo\\bar')).toBe(false);
      expect(isSafeBackupId('')).toBe(false);
    });
  });

  describe('backupDir', () => {
    it('throws rather than build a path for an unsafe id', () => {
      expect(() => backupDir('../../etc/passwd')).toThrow(/Invalid backup id/);
    });
  });
});
