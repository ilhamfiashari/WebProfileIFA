import { execFile } from 'child_process';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'fs';
import { join } from 'path';
import { promisify } from 'util';
import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import { safePathUnder } from '../common/safe-path';
import {
  BACKUPS_DIR,
  UPLOADS_DIR,
  backupDir,
  ensureBackupsDir,
  resolveDbPath,
} from './backup-paths';
import type { CreateBackupDto } from './dto/create-backup.dto';
import type { RestoreBackupDto } from './dto/restore-backup.dto';
import type {
  BackupFrequency,
  UpdateBackupSettingsDto,
} from './dto/update-backup-settings.dto';

const execFileAsync = promisify(execFile);

export type BackupMeta = {
  id: string;
  createdAt: string;
  triggeredBy: string;
  includesDatabase: boolean;
  includesFiles: boolean;
  dbSizeBytes: number | null;
  filesSizeBytes: number | null;
  status: 'success' | 'partial' | 'failed';
  error: string | null;
};

export type BackupSettings = {
  autoBackupEnabled: boolean;
  frequency: BackupFrequency;
  retentionDays: number;
};

const BACKUP_SETTINGS_KEY = 'backupSettings';
const DEFAULT_BACKUP_SETTINGS: BackupSettings = {
  autoBackupEnabled: false,
  frequency: 'daily',
  retentionDays: 30,
};

@Injectable()
export class BackupService {
  private readonly logger = new Logger(BackupService.name);

  constructor(private prisma: PrismaService) {}

  private generateId(): string {
    return new Date().toISOString().replace(/[:.]/g, '-');
  }

  async create(dto: CreateBackupDto, triggeredBy: string): Promise<BackupMeta> {
    if (!dto.includeDatabase && !dto.includeFiles) {
      throw new BadRequestException(
        'Pilih setidaknya satu komponen untuk dicadangkan.',
      );
    }
    ensureBackupsDir();
    const id = this.generateId();
    const dir = backupDir(id);
    mkdirSync(dir, { recursive: true });

    let dbSizeBytes: number | null = null;
    let filesSizeBytes: number | null = null;
    const errors: string[] = [];

    if (dto.includeDatabase) {
      try {
        const dbTarget = join(dir, 'database.db');
        await this.prisma.$executeRawUnsafe('VACUUM INTO ?', dbTarget);
        dbSizeBytes = statSync(dbTarget).size;
      } catch (error) {
        const message = `Backup database gagal: ${(error as Error).message}`;
        errors.push(message);
        this.logger.error(message);
      }
    }

    if (dto.includeFiles) {
      try {
        if (existsSync(UPLOADS_DIR)) {
          const filesTarget = join(dir, 'files.tar.gz');
          await execFileAsync('tar', [
            '-czf',
            filesTarget,
            '-C',
            process.cwd(),
            'uploads',
          ]);
          filesSizeBytes = statSync(filesTarget).size;
        } else {
          // Nothing uploaded yet — not an error, just an empty component.
          filesSizeBytes = 0;
        }
      } catch (error) {
        const message = `Backup file gagal: ${(error as Error).message}`;
        errors.push(message);
        this.logger.error(message);
      }
    }

    const dbOk = !dto.includeDatabase || dbSizeBytes !== null;
    const filesOk = !dto.includeFiles || filesSizeBytes !== null;
    const status: BackupMeta['status'] =
      !dbOk && !filesOk ? 'failed' : dbOk && filesOk ? 'success' : 'partial';

    const meta: BackupMeta = {
      id,
      createdAt: new Date().toISOString(),
      triggeredBy,
      includesDatabase: dto.includeDatabase,
      includesFiles: dto.includeFiles,
      dbSizeBytes,
      filesSizeBytes,
      status,
      error: errors.length ? errors.join('; ') : null,
    };
    writeFileSync(join(dir, 'meta.json'), JSON.stringify(meta, null, 2));
    return meta;
  }

  list(): BackupMeta[] {
    ensureBackupsDir();
    const entries = readdirSync(BACKUPS_DIR, { withFileTypes: true }).filter(
      (entry) => entry.isDirectory(),
    );
    const metas: BackupMeta[] = [];
    for (const entry of entries) {
      const metaPath = join(BACKUPS_DIR, entry.name, 'meta.json');
      if (!existsSync(metaPath)) continue;
      try {
        metas.push(JSON.parse(readFileSync(metaPath, 'utf8')) as BackupMeta);
      } catch {
        // Corrupt/partial entry — skip rather than fail the whole list.
      }
    }
    return metas.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  get(id: string): BackupMeta {
    const metaPath = safePathUnder(backupDir(id), 'meta.json');
    if (!existsSync(metaPath)) {
      throw new NotFoundException(`Backup "${id}" not found`);
    }
    return JSON.parse(readFileSync(metaPath, 'utf8')) as BackupMeta;
  }

  remove(id: string): void {
    const dir = backupDir(id);
    if (!existsSync(dir))
      throw new NotFoundException(`Backup "${id}" not found`);
    rmSync(dir, { recursive: true, force: true });
  }

  getDatabasePath(id: string): string {
    const meta = this.get(id);
    if (!meta.includesDatabase || meta.dbSizeBytes === null) {
      throw new NotFoundException('Backup ini tidak memiliki file database.');
    }
    return safePathUnder(backupDir(id), 'database.db');
  }

  getFilesPath(id: string): string {
    const meta = this.get(id);
    if (!meta.includesFiles || meta.filesSizeBytes === null) {
      throw new NotFoundException('Backup ini tidak memiliki file upload.');
    }
    return safePathUnder(backupDir(id), 'files.tar.gz');
  }

  /** Swaps the live database file. Does not restart the process — the
   * caller (restore()) schedules that once, after every requested component
   * has been restored, so a combined database+files restore never leaves
   * the files half-done because the process went down mid-way. */
  private async restoreDatabaseFile(id: string): Promise<void> {
    const sourcePath = this.getDatabasePath(id);
    // Unconditional safety net: whatever is live right now becomes
    // recoverable too, even if this restore turns out to be a mistake.
    await this.create(
      { includeDatabase: true, includeFiles: false },
      'system:pre-restore',
    );

    const dbPath = resolveDbPath();
    const tmpPath = `${dbPath}.restore-tmp`;
    copyFileSync(sourcePath, tmpPath);
    renameSync(tmpPath, dbPath); // atomic on the same filesystem
    this.logger.warn(
      `Database restored from backup "${id}" — process will restart to pick it up.`,
    );
  }

  private async restoreFilesDir(id: string): Promise<void> {
    const sourcePath = this.getFilesPath(id);
    if (existsSync(UPLOADS_DIR)) {
      await this.create(
        { includeDatabase: false, includeFiles: true },
        'system:pre-restore',
      );
    }

    const tmpDir = join(process.cwd(), 'uploads_restore_tmp');
    rmSync(tmpDir, { recursive: true, force: true });
    mkdirSync(tmpDir, { recursive: true });
    await execFileAsync('tar', ['-xzf', sourcePath, '-C', tmpDir]);

    // The archive was created with `-C <cwd> uploads`, so its entries are
    // all under "uploads/" — extracting lands them at tmpDir/uploads.
    const extractedUploads = join(tmpDir, 'uploads');
    if (!existsSync(extractedUploads)) {
      rmSync(tmpDir, { recursive: true, force: true });
      throw new BadRequestException(
        'Arsip backup tidak berisi folder uploads yang valid.',
      );
    }

    const asideDir = `${UPLOADS_DIR}.restore-old-${Date.now()}`;
    if (existsSync(UPLOADS_DIR)) {
      renameSync(UPLOADS_DIR, asideDir);
    }
    renameSync(extractedUploads, UPLOADS_DIR);
    rmSync(tmpDir, { recursive: true, force: true });
    if (existsSync(asideDir)) {
      rmSync(asideDir, { recursive: true, force: true });
    }
  }

  async restore(
    id: string,
    dto: RestoreBackupDto,
  ): Promise<{ restarting: boolean }> {
    if (!dto.database && !dto.files) {
      throw new BadRequestException(
        'Pilih setidaknya satu komponen untuk dipulihkan.',
      );
    }
    const meta = this.get(id);
    if (dto.database && !meta.includesDatabase) {
      throw new BadRequestException('Backup ini tidak memiliki database.');
    }
    if (dto.files && !meta.includesFiles) {
      throw new BadRequestException('Backup ini tidak memiliki file upload.');
    }

    // Files first: it needs no restart, so if a database restore is also
    // requested, the process only goes down once everything else is done.
    if (dto.files) {
      await this.restoreFilesDir(id);
    }

    let restarting = false;
    if (dto.database) {
      await this.restoreDatabaseFile(id);
      restarting = true;
      // The systemd unit uses Restart=on-failure, not "always" — a clean
      // exit(0) would NOT be restarted, so this deliberately exits non-zero.
      // Delayed so the HTTP response confirming success reaches the browser
      // before the process goes down.
      setTimeout(() => process.exit(1), 1000);
    }

    return { restarting };
  }

  async getSettings(): Promise<BackupSettings> {
    const row = await this.prisma.siteSetting.findUnique({
      where: { key: BACKUP_SETTINGS_KEY },
    });
    if (!row) return DEFAULT_BACKUP_SETTINGS;
    try {
      const stored = JSON.parse(row.value) as Partial<BackupSettings>;
      return { ...DEFAULT_BACKUP_SETTINGS, ...stored };
    } catch {
      return DEFAULT_BACKUP_SETTINGS;
    }
  }

  async setSettings(dto: UpdateBackupSettingsDto): Promise<BackupSettings> {
    await this.prisma.siteSetting.upsert({
      where: { key: BACKUP_SETTINGS_KEY },
      create: { key: BACKUP_SETTINGS_KEY, value: JSON.stringify(dto) },
      update: { value: JSON.stringify(dto) },
    });
    return this.getSettings();
  }

  private purgeOld(retentionDays: number): void {
    const cutoff = Date.now() - retentionDays * 24 * 60 * 60 * 1000;
    for (const meta of this.list()) {
      if (new Date(meta.createdAt).getTime() < cutoff) {
        try {
          this.remove(meta.id);
        } catch (error) {
          this.logger.error(
            `Failed to purge expired backup "${meta.id}": ${(error as Error).message}`,
          );
        }
      }
    }
  }

  @Cron(CronExpression.EVERY_DAY_AT_2AM)
  async runScheduled(): Promise<void> {
    try {
      const settings = await this.getSettings();
      if (settings.autoBackupEnabled) {
        const today = new Date();
        const shouldRunToday =
          settings.frequency === 'daily' ||
          (settings.frequency === 'weekly' && today.getUTCDay() === 0) ||
          (settings.frequency === 'monthly' && today.getUTCDate() === 1);
        if (shouldRunToday) {
          await this.create(
            { includeDatabase: true, includeFiles: true },
            'system:scheduled',
          );
        }
      }
      this.purgeOld(settings.retentionDays);
    } catch (error) {
      this.logger.error(
        `Scheduled backup run failed: ${(error as Error).message}`,
      );
    }
  }
}
