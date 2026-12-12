import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { TrackVisitorDto } from './dto/track-visitor.dto';
import { VisitorAnalyticsQueryDto } from './dto/visitor-analytics-query.dto';
import { VisitorsService } from './visitors.service';

@Controller('visitors')
export class VisitorsController {
  constructor(private readonly service: VisitorsService) {}

  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Post('track')
  track(@Req() request: Request, @Body() dto: TrackVisitorDto) {
    return this.service.track({
      ipAddress: request.ip,
      userAgent: request.get('user-agent'),
      path: dto.path,
      referrer: dto.referrer,
    });
  }

  @UseGuards(JwtAuthGuard)
  @Get('admin/analytics')
  analytics(@Query() query: VisitorAnalyticsQueryDto) {
    return this.service.analytics(query.days, query.limit);
  }
}
