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
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { assertXlsxArchive } from '../common/upload-safety';
import { AddExtraBookingDto } from './dto/add-extra-booking.dto';
import { AdminSessionsRangeDto } from './dto/admin-sessions-range.dto';
import { CreateManualSessionDto } from './dto/create-manual-session.dto';
import { CancelScheduleBookingDto } from './dto/cancel-schedule-booking.dto';
import { CreateScheduleActivityDto } from './dto/create-schedule-activity.dto';
import { CreateScheduleBookingDto } from './dto/create-schedule-booking.dto';
import { CreateScheduleExceptionDto } from './dto/create-schedule-exception.dto';
import { RespondBookingInviteDto } from './dto/respond-booking-invite.dto';
import { ScheduleRangeDto } from './dto/schedule-range.dto';
import { SelfBookScheduleDto } from './dto/self-book-schedule.dto';
import { SwitchSeatModeDto } from './dto/switch-seat-mode.dto';
import { UpdateScheduleActivityDto } from './dto/update-schedule-activity.dto';
import { ScheduleActivitiesService } from './schedule-activities.service';
import { ScheduleCalendarService } from './schedule-calendar.service';
import { SeminarScheduleImportService } from './seminar-schedule-import.service';
import { StudentSelfService } from '../user-account/service-identity';

const MAX_IMPORT_BYTES = 2 * 1024 * 1024;

@Controller('schedule-activities')
export class ScheduleActivitiesController {
  constructor(
    private readonly service: ScheduleActivitiesService,
    private readonly seminarImport: SeminarScheduleImportService,
    private readonly calendar: ScheduleCalendarService,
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
  async findPublishedOccurrences(@Query() range: ScheduleRangeDto) {
    await this.service.sweepOverdueBookings();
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

  // Admin: resolves a NIM to the student's name before adding them to a session.
  @UseGuards(JwtAuthGuard)
  @Get('admin/student-lookup')
  lookupStudentByNim(@Query('nim') nim: string) {
    return this.service.lookupStudentByNim(nim);
  }

  // Admin: Bimbingan sessions in a date window, past or future, for the
  // "add a student to a session" picker. Declared before admin/:id.
  @UseGuards(JwtAuthGuard)
  @Get('admin/sessions')
  async listAdminSessions(@Query() range: AdminSessionsRangeDto) {
    await this.service.sweepOverdueBookings();
    return this.service.listAdminSessions(range.from, range.to);
  }

  // Admin: the published schedule as an .ics file. Declared before
  // admin/:id so "calendar.ics" is not taken for an activity id.
  @UseGuards(JwtAuthGuard)
  @Get('admin/calendar.ics')
  async exportCalendar(@Res({ passthrough: true }) res: Response) {
    const ics = await this.calendar.exportAdminCalendar();
    res.set({
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': 'attachment; filename="jadwal-ifa.ics"',
      'Cache-Control': 'no-store',
    });
    return ics;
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
  async listBookings(@Param('id') id: string, @Query('date') date: string) {
    await this.service.sweepOverdueBookings();
    return this.service.listBookings(id, date);
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id/bookings/all')
  async listAllBookingsForActivity(@Param('id') id: string) {
    await this.service.sweepOverdueBookings();
    return this.service.listAllBookingsForActivity(id);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/bookings')
  async addBooking(
    @Param('id') id: string,
    @Body() dto: CreateScheduleBookingDto,
  ) {
    await this.service.sweepOverdueBookings();
    return this.service.addBooking(id, dto);
  }

  // Adds one student to a session outside its quota (a student left behind
  // by a full slot), and emails them to fill the riwayat within 24 hours.
  // Admin: "Catat bimbingan manual" — a one-off session on any date with
  // one or more students as extra seats, created in one step.
  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Post('manual-sessions')
  createManualSession(@Body() dto: CreateManualSessionDto) {
    return this.service.createManualSession(dto);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/bookings/extra')
  addExtraBooking(@Param('id') id: string, @Body() dto: AddExtraBookingDto) {
    return this.service.addExtraBooking(id, dto.date, dto.nim, dto.seatMode);
  }

  // The dosen cancels one student's session (e.g. they cannot attend). The
  // booking is kept, marked cancelled, and no longer counts as a bimbingan.
  @UseGuards(JwtAuthGuard)
  @Patch(':id/bookings/:bookingId/cancel')
  cancelBooking(
    @Param('id') id: string,
    @Param('bookingId') bookingId: string,
    @Body() dto: CancelScheduleBookingDto,
  ) {
    return this.service.cancelBookingByDosen(id, bookingId, dto.reason);
  }

  // Undo of the cancel above, for a dosen who pressed it by mistake.
  @UseGuards(JwtAuthGuard)
  @Patch(':id/bookings/:bookingId/restore')
  restoreBooking(
    @Param('id') id: string,
    @Param('bookingId') bookingId: string,
  ) {
    return this.service.restoreBookingByDosen(id, bookingId);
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
  async selfBook(@Param('id') id: string, @Body() dto: SelfBookScheduleDto) {
    await this.service.sweepOverdueBookings();
    return this.service.selfBook(
      id,
      dto.date,
      dto.email,
      dto.inviteNims,
      dto.seatMode,
    );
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
  async respondToBookingInvite(
    @Param('token') token: string,
    @Body() dto: RespondBookingInviteDto,
  ) {
    await this.service.sweepOverdueBookings();
    return this.service.respondToBookingInvite(token, dto.action);
  }

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @StudentSelfService()
  @Get('self-bookings')
  async listMyBookings(@Query('email') email: string) {
    await this.service.sweepOverdueBookings();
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

  // A student moves their own hybrid booking between Sync Luring and Async
  // before the session starts. Same identity and ownership rules as the
  // self-cancel route above.
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @StudentSelfService()
  @Patch('self-booking/:bookingId/seat-mode')
  switchMySeatMode(
    @Param('bookingId') bookingId: string,
    @Body() dto: SwitchSeatModeDto,
  ) {
    return this.service.switchSeatMode(bookingId, dto.email, dto.seatMode);
  }
}
