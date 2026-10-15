import { createReadStream } from 'fs';
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { BackupService } from './backup.service';
import { CreateBackupDto } from './dto/create-backup.dto';
import { RestoreBackupDto } from './dto/restore-backup.dto';
import { UpdateBackupSettingsDto } from './dto/update-backup-settings.dto';

type RequestAdmin = { username: string };

@UseGuards(JwtAuthGuard)
@Controller('backups')
export class BackupController {
  constructor(private readonly backupService: BackupService) {}

  // Declared before ':id' so "settings" is never read as a backup id.
  @Get('settings')
  getSettings() {
    return this.backupService.getSettings();
  }

  @Patch('settings')
  updateSettings(@Body() dto: UpdateBackupSettingsDto) {
    return this.backupService.setSettings(dto);
  }

  @Get()
  list() {
    return this.backupService.list();
  }

  @Post()
  create(@Body() dto: CreateBackupDto, @CurrentUser() admin: RequestAdmin) {
    return this.backupService.create(dto, admin.username);
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.backupService.get(id);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    this.backupService.remove(id);
    return { deleted: true };
  }

  @Get(':id/database/download')
  downloadDatabase(@Param('id') id: string, @Res() res: Response) {
    const path = this.backupService.getDatabasePath(id);
    res.set({
      'Content-Type': 'application/octet-stream',
      'Content-Disposition': `attachment; filename="backup-${id}-database.db"`,
    });
    createReadStream(path).pipe(res);
  }

  @Get(':id/files/download')
  downloadFiles(@Param('id') id: string, @Res() res: Response) {
    const path = this.backupService.getFilesPath(id);
    res.set({
      'Content-Type': 'application/gzip',
      'Content-Disposition': `attachment; filename="backup-${id}-files.tar.gz"`,
    });
    createReadStream(path).pipe(res);
  }

  @Post(':id/restore')
  restore(@Param('id') id: string, @Body() dto: RestoreBackupDto) {
    return this.backupService.restore(id, dto);
  }
}
