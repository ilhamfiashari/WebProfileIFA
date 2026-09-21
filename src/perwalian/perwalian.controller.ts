import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CreatePerwalianRequestDto } from './dto/create-perwalian-request.dto';
import { RejectPerwalianRequestDto } from './dto/reject-perwalian-request.dto';
import { PerwalianService } from './perwalian.service';
import { StudentSelfService } from '../user-account/service-identity';

@Controller('perwalian')
export class PerwalianController {
  constructor(private readonly service: PerwalianService) {}

  // Like the Bimbingan "me" endpoint, the Next.js server verifies the
  // session and forwards its email to this local-only API.
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @StudentSelfService()
  @Get('me')
  findMe(@Query('email') email: string) {
    return this.service.findMe(email);
  }

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @StudentSelfService()
  @Post('requests')
  submitRequest(@Body() dto: CreatePerwalianRequestDto) {
    return this.service.submitRequest(dto);
  }

  @UseGuards(JwtAuthGuard)
  @Get('requests')
  listRequests(@Query('status') status?: string) {
    return this.service.listRequests(status);
  }

  @UseGuards(JwtAuthGuard)
  @Post('requests/:id/approve')
  approveRequest(@Param('id') id: string) {
    return this.service.approveRequest(id);
  }

  @UseGuards(JwtAuthGuard)
  @Post('requests/:id/reject')
  rejectRequest(
    @Param('id') id: string,
    @Body() dto: RejectPerwalianRequestDto,
  ) {
    return this.service.rejectRequest(id, dto.reason);
  }
}
