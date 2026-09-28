import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { assertXlsxArchive } from '../common/upload-safety';
import { CreateScheduleActivityDto } from './dto/create-schedule-activity.dto';
import { CreateScheduleBookingDto } from './dto/create-schedule-booking.dto';
import { CreateScheduleExceptionDto } from './dto/create-schedule-exception.dto';
import { RespondBookingInviteDto } from './dto/respond-booking-invite.dto';
import { ScheduleRangeDto } from './dto/schedule-range.dto';
import { SelfBookScheduleDto } from './dto/self-book-schedule.dto';
import { UpdateScheduleActivityDto } from './dto/update-schedule-activity.dto';
import { ScheduleActivitiesService } from './schedule-activities.service';
import { SeminarScheduleImportService } from './seminar-schedule-import.service';
import { StudentSelfService } from '../user-account/service-identity';

const MAX_IMPORT_BYTES = 2 * 1024 * 1024;

@Controller('schedule-activities')
export class ScheduleActivitiesController {
  constructor(
    private readonly service: ScheduleActivitiesService,
    private readonly seminarImport: SeminarScheduleImportService,
  ) {}

  @UseGuards(JwtAuthGuard)
  @Post('import-seminar')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: MAX_IMPORT_BYTES } }),
  )
  importSeminarSchedule(
    @Body('initials') initials?: string,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (!file) throw new BadRequestException('No file uploaded');
    assertXlsxArchive(file);
    return this.seminarImport.importFromExcel(file.buffer, initials ?? 'IFA');
  }

  @Get()
  findPublishedOccurrences(@Query() range: ScheduleRangeDto) {
    return this.service.findPublishedOccurrences(range.from, range.to);
  }

  @UseGuards(JwtAuthGuard)
  @Get('admin/all')
  findAll() {
    return this.service.findAll();
  }

  @UseGuards(JwtAuthGuard)
  @Get('admin/notifications/missing-quota')
  getMissingQuotaAlerts() {
    return this.service.getMissingQuotaAlerts();
  }

  @UseGuards(JwtAuthGuard)
  @Get('admin/:id')
  findOneAny(@Param('id') id: string) {
    return this.service.findOneAny(id);
  }

  @UseGuards(JwtAuthGuard)
  @Post()
  create(@Body() dto: CreateScheduleActivityDto) {
    return this.service.create(dto);
  }

  @UseGuards(JwtAuthGuard)
  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateScheduleActivityDto) {
    return this.service.update(id, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.service.remove(id);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/exceptions')
  addException(
    @Param('id') id: string,
    @Body() dto: CreateScheduleExceptionDto,
  ) {
    return this.service.addException(id, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Delete(':id/exceptions/:date')
  removeException(@Param('id') id: string, @Param('date') date: string) {
    return this.service.removeException(id, date);
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id/bookings')
  listBookings(@Param('id') id: string, @Query('date') date: string) {
    return this.service.listBookings(id, date);
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id/bookings/all')
  listAllBookingsForActivity(@Param('id') id: string) {
    return this.service.listAllBookingsForActivity(id);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/bookings')
  addBooking(@Param('id') id: string, @Body() dto: CreateScheduleBookingDto) {
    return this.service.addBooking(id, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Delete(':id/bookings/:bookingId')
  removeBooking(
    @Param('id') id: string,
    @Param('bookingId') bookingId: string,
  ) {
    return this.service.removeBooking(id, bookingId);
  }

  // Public: called only by our own Next.js server, which has already
  // verified the caller's identity via its own site-user session cookie.
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @StudentSelfService()
  @Post(':id/self-booking')
  selfBook(@Param('id') id: string, @Body() dto: SelfBookScheduleDto) {
    return this.service.selfBook(id, dto.date, dto.email, dto.inviteNims);
  }

  // Public: the token itself is the authentication, same trust model as the
  // admin password-reset link — no site-user session required to open the
  // confirmation page or to accept/decline.
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Get('booking-invites/:token')
  getBookingInvite(@Param('token') token: string) {
    return this.service.getBookingInvite(token);
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('booking-invites/:token/respond')
  respondToBookingInvite(
    @Param('token') token: string,
    @Body() dto: RespondBookingInviteDto,
  ) {
    return this.service.respondToBookingInvite(token, dto.action);
  }

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @StudentSelfService()
  @Get('self-bookings')
  listMyBookings(@Query('email') email: string) {
    return this.service.listMyBookings(email);
  }

  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @StudentSelfService()
  @Delete('self-booking/:bookingId')
  cancelMyBooking(
    @Param('bookingId') bookingId: string,
    @Query('email') email: string,
  ) {
    return this.service.selfCancelBooking(bookingId, email);
  }
}
