import {
  Controller,
  Get,
  NotFoundException,
  Param,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { requestMeta } from '../admin-security/request-meta';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ActivityLogService } from './activity-log.service';
import { ActivityLogQueryDto } from './dto/activity-log-query.dto';

@UseGuards(JwtAuthGuard)
@Controller('activity-logs')
export class ActivityLogController {
  constructor(private readonly logs: ActivityLogService) {}

  @Get()
  list(@Query() query: ActivityLogQueryDto) {
    return this.logs.list(query);
  }

  // Declared before ':id' so "export" isn't read as an id.
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Get('export')
  async export(
    @Query() query: ActivityLogQueryDto,
    @CurrentUser() admin: { username: string },
    @Req() request: Request,
  ) {
    const rows = await this.logs.exportRows(query);
    const meta = requestMeta(request);
    void this.logs.record({
      actor: admin.username,
      category: 'security',
      action: 'activityLog.exported',
      targetType: 'activityLog',
      detail: `${rows.length} rows`,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
    return { rows };
  }

  @Get(':id')
  async findOne(@Param('id') id: string) {
    const entry = await this.logs.findOne(id);
    if (!entry) throw new NotFoundException('Activity not found.');
    return entry;
  }
}
