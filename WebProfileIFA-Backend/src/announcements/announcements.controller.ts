import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AnnouncementsService } from './announcements.service';
import { CreateAnnouncementDto } from './dto/create-announcement.dto';

// Everything here is the supervisor's: students only ever see announcements
// through their own dashboard endpoints.
@UseGuards(JwtAuthGuard)
@Controller('announcements')
export class AnnouncementsController {
  constructor(private readonly announcements: AnnouncementsService) {}

  @Get()
  list() {
    return this.announcements.list();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.announcements.findOne(id);
  }

  // A mail blast to many students: cap how often it can be triggered.
  @Throttle({ default: { limit: 20, ttl: 60 * 60_000 } })
  @Post()
  create(@Body() dto: CreateAnnouncementDto) {
    return this.announcements.create(dto);
  }

  @Throttle({ default: { limit: 20, ttl: 60 * 60_000 } })
  @Post(':id/retry')
  retry(@Param('id') id: string) {
    return this.announcements.retryFailed(id);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.announcements.remove(id);
  }
}
