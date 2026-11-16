import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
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
import { existsSync, createReadStream } from 'fs';
import type { Response } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import {
  assertMatchingSignature,
  assertXlsxArchive,
  contentDispositionHeader,
} from '../common/upload-safety';
import { CreateRevisionRequestDto } from './dto/create-revision-request.dto';
import { DecideRevisionRequestDto } from './dto/decide-revision-request.dto';
import { ProgressRevisionsService } from './progress-revisions.service';
import { AcknowledgeAnnouncementDto } from './dto/acknowledge-announcement.dto';
import { GrantLateFillDto } from './dto/grant-late-fill.dto';
import { blockPayload } from '../schedule-activities/bimbingan-rules';
import { CreateThesisDocumentDto } from './dto/create-thesis-document.dto';
import { CreateThesisProgressDto } from './dto/create-thesis-progress.dto';
import { CreateThesisStudentDto } from './dto/create-thesis-student.dto';
import { CreateThesisStudentRequestDto } from './dto/create-thesis-student-request.dto';
import { ReviewThesisProgressDto } from './dto/review-thesis-progress.dto';
import { ReviewThesisDocumentDto } from './dto/review-thesis-document.dto';
import { RejectThesisStudentRequestDto } from './dto/review-thesis-student-request.dto';
import { UpdateMyThesisProfileDto } from './dto/update-my-thesis-profile.dto';
import { UpdateThesisProgressDto } from './dto/update-thesis-progress.dto';
import { UpdateThesisStudentDto } from './dto/update-thesis-student.dto';
import { normalizeLocale } from '../common/i18n';
import { extensionForProgressMimetype } from './thesis-progress-storage';
import { ThesisStudentsService } from './thesis-students.service';
import { StudentSelfService } from '../user-account/service-identity';
import { CreateThesisLogbookDto } from './dto/create-thesis-logbook.dto';
import { ReviewThesisLogbookDto } from './dto/review-thesis-logbook.dto';
import { ThesisLogbooksService } from './thesis-logbooks.service';
import { CreateThesisApprovalLetterDto } from './dto/create-thesis-approval-letter.dto';
import { ReviewThesisApprovalLetterDto } from './dto/review-thesis-approval-letter.dto';
import { ThesisApprovalLettersService } from './thesis-approval-letters.service';

const MAX_IMPORT_BYTES = 2 * 1024 * 1024;
const MAX_PROGRESS_FILE_BYTES = 1024 * 1024;
const MAX_SIGNATURE_FILE_BYTES = 1024 * 1024;

@Controller('thesis-students')
export class ThesisStudentsController {
  constructor(
    private readonly service: ThesisStudentsService,
    private readonly revisions: ProgressRevisionsService,
    private readonly logbooks: ThesisLogbooksService,
    private readonly approvalLetters: ThesisApprovalLettersService,
  ) {}

  // ---- Student "me" routes: self-service for a verified visitor ----
  // Each carries @StudentSelfService(): the Next.js server vouches for the
  // visitor with a signed token, and the identity in that token replaces any
  // email in the query/body (see user-account/service-identity.ts). Declared
  // before the `:id` admin routes below so "me" isn't swallowed by them.

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @StudentSelfService()
  @Get('me')
  async findMe(@Query('email') email: string) {
    // The one self-service read that still answers for a finished student, so
    // the dashboard can show "bimbingan selesai" instead of "not registered".
    const student = await this.service.findByEmail(email, {
      allowFinished: true,
    });
    const insight = await this.service.getMyInsight(student);
    return {
      nim: student.nim,
      name: student.name,
      email: student.email,
      phone: student.phone,
      thesisTitle: student.thesisTitle,
      scheme: student.scheme,
      status: student.status,
      proposalSeminarDone: student.proposalSeminarDone,
      proposalSeminarDate: student.proposalSeminarDate,
      finalExamDone: student.finalExamDone,
      finalExamDate: student.finalExamDate,
      percent: insight.percent,
      phase: insight.phase,
      stageLabel: insight.stageLabel,
      hasSeenAnnouncement: student.announcementAckAt !== null,
      hasSignature: Boolean(student.signatureFileName),
      locale: normalizeLocale(student.locale),
      // Set while the student cannot book new bimbingan sessions: the Jadwal page shows it.
      bimbinganBlock: blockPayload(student),
    };
  }

  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @StudentSelfService()
  @Patch('me')
  updateMe(@Body() dto: UpdateMyThesisProfileDto) {
    return this.service.updateMyProfile(dto);
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @StudentSelfService()
  @Post('me/signature')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: MAX_SIGNATURE_FILE_BYTES } }),
  )
  async uploadMySignature(
    @Body('email') email: string,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (!file) {
      throw new BadRequestException('Lampirkan file tanda tangan.');
    }
    return this.service.saveSignature(email, file);
  }

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @StudentSelfService()
  @Get('me/signature')
  async getMySignature(@Query('email') email: string, @Res() res: Response) {
    const signature = await this.service.getSignatureFile(email);
    if (!signature) throw new NotFoundException('Tanda tangan belum diunggah.');
    res.set({
      'Content-Type': signature.mimetype,
      'Content-Disposition': 'inline',
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-cache',
    });
    res.send(signature.buffer);
  }

  // Capstone-only picker for the "invite a teammate" step on self-booking —
  // see ScheduleActivitiesService.createBookingInvites.
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @StudentSelfService()
  @Get('me/capstone-teammates')
  listCapstoneTeammates(@Query('email') email: string) {
    return this.service.listCapstoneTeammates(email);
  }

  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @StudentSelfService()
  @Post('me/announcement-ack')
  acknowledgeAnnouncement(@Body() dto: AcknowledgeAnnouncementDto) {
    return this.service.acknowledgeAnnouncement(dto.email);
  }

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @StudentSelfService()
  @Get('me/progress')
  async listMyProgress(@Query('email') email: string) {
    const student = await this.service.findByEmail(email);
    return this.service.listProgress(student.id);
  }

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @StudentSelfService()
  @Get('me/logbooks')
  getMyLogbooks(@Query('email') email: string) {
    return this.logbooks.mine(email);
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @StudentSelfService()
  @Post('me/logbooks')
  submitMyLogbook(@Body() dto: CreateThesisLogbookDto) {
    return this.logbooks.submit(dto.email, dto);
  }

  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @StudentSelfService()
  @Get('me/logbooks/:id/pdf')
  async downloadMyLogbookPdf(
    @Param('id') id: string,
    @Query('email') email: string,
    @Res() res: Response,
  ) {
    const pdf = await this.logbooks.getOwnPdf(id, email);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': contentDispositionHeader(
        'attachment',
        'kartu-kendali-bimbingan.pdf',
      ),
      'X-Content-Type-Options': 'nosniff',
    });
    res.send(pdf);
  }

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @StudentSelfService()
  @Get('me/approval-letters')
  getMyApprovalLetters(@Query('email') email: string) {
    return this.approvalLetters.mine(email);
  }

  // GET, not POST: the wizard's live preview panel points its <iframe> (and
  // its "Unduh" link) straight at this URL, same as the admin Perwalian
  // preview modal does for its own routes — a blob: URL built from a POST
  // response is blocked by the frame-src CSP directive, which only allows
  // same-origin page URLs.
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @StudentSelfService()
  @Get('me/approval-letters/preview')
  async previewMyApprovalLetter(
    @Query('email') email: string,
    @Query('type') type: string,
    @Res() res: Response,
  ) {
    const pdf = await this.approvalLetters.preview(email, type);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': contentDispositionHeader(
        'inline',
        'pratinjau-surat-persetujuan.pdf',
      ),
      'X-Content-Type-Options': 'nosniff',
    });
    res.send(pdf);
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @StudentSelfService()
  @Post('me/approval-letters')
  submitMyApprovalLetter(@Body() dto: CreateThesisApprovalLetterDto) {
    return this.approvalLetters.submit(dto.email, dto);
  }

  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @StudentSelfService()
  @Get('me/approval-letters/:id/pdf')
  async downloadMyApprovalLetterPdf(
    @Param('id') id: string,
    @Query('email') email: string,
    @Res() res: Response,
  ) {
    const pdf = await this.approvalLetters.getOwnPdf(id, email);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': contentDispositionHeader(
        'attachment',
        'surat-persetujuan-sidang.pdf',
      ),
      'X-Content-Type-Options': 'nosniff',
    });
    res.send(pdf);
  }

  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @StudentSelfService()
  @Post('me/progress')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: MAX_PROGRESS_FILE_BYTES } }),
  )
  async addMyProgress(
    @Body() dto: CreateThesisProgressDto,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (!dto.notes?.trim()) {
      throw new BadRequestException('Topik wajib diisi.');
    }
    if (!dto.driveLink) {
      throw new BadRequestException('Link Google Drive wajib diisi.');
    }
    // Validate the file *before* creating any row — otherwise a rejected
    // upload leaves behind an empty progress entry with no file and no
    // link, which then also blocks a real retry on the same date via the
    // one-entry-per-date constraint.
    if (file && !extensionForProgressMimetype(file.mimetype)) {
      throw new BadRequestException(
        'Tipe file tidak didukung. Gunakan PDF atau DOCX.',
      );
    }
    // The declared mimetype above is client-supplied; this checks the bytes
    // themselves match it before anything is written to disk.
    if (file) {
      assertMatchingSignature(
        file,
        'Isi file tidak cocok dengan tipe PDF atau DOCX.',
      );
    }
    const student = await this.service.findByEmail(dto.email);
    const progress = await this.service.addProgress(student.id, dto);
    if (file) {
      return this.service.saveProgressFile(progress.id, file);
    }
    return progress;
  }

  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @StudentSelfService()
  @Patch('me/progress/:progressId')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: MAX_PROGRESS_FILE_BYTES } }),
  )
  updateMyProgress(
    @Param('progressId') progressId: string,
    @Body() dto: UpdateThesisProgressDto,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (dto.notes !== undefined && !dto.notes.trim()) {
      throw new BadRequestException('Topik wajib diisi.');
    }
    if (dto.driveLink !== undefined && !dto.driveLink.trim()) {
      throw new BadRequestException('Link Google Drive wajib diisi.');
    }
    return this.service.updateProgress(progressId, dto, file);
  }

  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @StudentSelfService()
  @Delete('me/progress/:progressId')
  removeMyProgress(
    @Param('progressId') progressId: string,
    @Query('email') email: string,
  ) {
    return this.service.removeProgress(progressId, email);
  }

  // Revisions of an entry the supervisor already reviewed: the student asks,
  // the supervisor decides (see ProgressRevisionsService).
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @StudentSelfService()
  @Get('me/revisions')
  listMyRevisions(@Query('email') email: string) {
    return this.revisions.listMine(email);
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @StudentSelfService()
  @Post('me/progress/:progressId/revision')
  requestRevision(
    @Param('progressId') progressId: string,
    @Body() dto: CreateRevisionRequestDto,
  ) {
    const { email, ...rest } = dto;
    return this.revisions.create(progressId, email, rest);
  }

  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @StudentSelfService()
  @Delete('me/revisions/:id')
  cancelMyRevision(@Param('id') id: string, @Query('email') email: string) {
    return this.revisions.cancel(id, email);
  }

  // Scoped to the caller's own entry: without the ownership check any
  // logged-in visitor who learned an id could pull down another student's
  // draft. The admin has a separate, JWT-guarded route below.
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @StudentSelfService()
  @Get('me/progress/:progressId/file')
  async getMyProgressFile(
    @Param('progressId') progressId: string,
    @Query('email') email: string,
    @Res() res: Response,
  ) {
    const progress = await this.service.getOwnProgressForDownload(
      progressId,
      email,
    );
    this.streamProgressFile(progress, res);
  }

  @UseGuards(JwtAuthGuard)
  @Get('progress/:progressId/file')
  async getProgressFileForAdmin(
    @Param('progressId') progressId: string,
    @Res() res: Response,
  ) {
    const progress = await this.service.getProgressAny(progressId);
    this.streamProgressFile(progress, res);
  }

  private streamProgressFile(
    progress: { fileName: string | null; id: string },
    res: Response,
  ) {
    const path = this.service.progressFilePath(progress);
    if (!existsSync(path)) {
      throw new NotFoundException('File not found');
    }
    res.set({
      // Built through the RFC 5987 helper: fileName ultimately comes from a
      // client-supplied `originalname`, so it must never be interpolated
      // into the header raw.
      'Content-Disposition': contentDispositionHeader(
        'attachment',
        progress.fileName ?? 'berkas',
      ),
    });
    createReadStream(path).pipe(res);
  }

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @StudentSelfService()
  @Get('me/documents')
  async listMyDocuments(@Query('email') email: string) {
    const student = await this.service.findByEmail(email);
    return this.service.listDocuments(student.id);
  }

  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @StudentSelfService()
  @Post('me/documents')
  async addMyDocument(@Body() dto: CreateThesisDocumentDto) {
    const student = await this.service.findByEmail(dto.email);
    return this.service.addDocument(student.id, dto);
  }

  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @StudentSelfService()
  @Delete('me/documents/:documentId')
  removeMyDocument(
    @Param('documentId') documentId: string,
    @Query('email') email: string,
  ) {
    return this.service.removeDocument(documentId, email);
  }

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @StudentSelfService()
  @Get('me/notifications')
  getMyNotifications(@Query('email') email: string) {
    return this.service.getMyNotifications(email);
  }

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @StudentSelfService()
  @Get('me/announcements')
  getMyAnnouncements(@Query('email') email: string) {
    return this.service.getMyAnnouncements(email);
  }

  // Public self-registration request: a not-yet-registered student asks to
  // become a mahasiswa bimbingan. The email in `dto` is validated for shape
  // only — by the time it reaches the service it has already been
  // overwritten by the Next.js proxy with the caller's verified Google
  // session email (see route.ts), the same trust boundary as
  // acknowledgeAnnouncement(dto.email) above. Throttled tighter than the
  // other public routes since it's the one write reachable before any
  // registration exists and it sends an email — same limit as
  // ContactController.create().
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @StudentSelfService()
  @Post('requests')
  submitRequest(@Body() dto: CreateThesisStudentRequestDto) {
    return this.service.submitRequest(dto);
  }

  // ---- Admin CRUD ----

  // The QR deliberately resolves through this small public read endpoint.
  // It exposes only the already-approved snapshot, never a student email or
  // the opaque verification code stored in the PDF.
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @Get('logbooks/verify/:code')
  verifyLogbook(@Param('code') code: string) {
    return this.logbooks.verify(code);
  }

  // Same reasoning as logbooks/verify/:code above: a small public read that
  // exposes only the already-issued snapshot, never the student's email or
  // the opaque verification code embedded in the PDF.
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @Get('approval-letters/verify/:code')
  verifyApprovalLetter(@Param('code') code: string) {
    return this.approvalLetters.verify(code);
  }

  @UseGuards(JwtAuthGuard)
  @Get('logbooks')
  listLogbooks(@Query('status') status?: string) {
    return this.logbooks.listForAdmin(status);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('logbooks/:id/review')
  reviewLogbook(
    @Param('id') id: string,
    @Body() dto: ReviewThesisLogbookDto,
    @CurrentUser() admin: { username: string },
  ) {
    return this.logbooks.review(id, dto, admin.username);
  }

  @UseGuards(JwtAuthGuard)
  @Get('logbooks/:id/pdf')
  async downloadAdminLogbookPdf(@Param('id') id: string, @Res() res: Response) {
    const pdf = await this.logbooks.getAdminPdf(id);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': contentDispositionHeader(
        'attachment',
        'kartu-kendali-bimbingan.pdf',
      ),
      'X-Content-Type-Options': 'nosniff',
    });
    res.send(pdf);
  }

  @UseGuards(JwtAuthGuard)
  @Get('approval-letters')
  listApprovalLetters(@Query('status') status?: string) {
    return this.approvalLetters.listForAdmin(status);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('approval-letters/:id/review')
  reviewApprovalLetter(
    @Param('id') id: string,
    @Body() dto: ReviewThesisApprovalLetterDto,
    @CurrentUser() admin: { username: string },
  ) {
    return this.approvalLetters.review(id, dto, admin.username);
  }

  @UseGuards(JwtAuthGuard)
  @Get('approval-letters/:id/pdf')
  async downloadAdminApprovalLetterPdf(
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const pdf = await this.approvalLetters.getAdminPdf(id);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': contentDispositionHeader(
        'attachment',
        'surat-persetujuan-sidang.pdf',
      ),
      'X-Content-Type-Options': 'nosniff',
    });
    res.send(pdf);
  }

  // Declared before findAll()/`:id` below for the same reason as
  // dashboard/summary, admin/with-progress, notifications-summary: a
  // generic `@Get(':id')` registered first would otherwise swallow
  // `/thesis-students/requests` with id="requests".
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
    @Body() dto: RejectThesisStudentRequestDto,
  ) {
    return this.service.rejectRequest(id, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Get('revisions')
  listRevisions(@Query('status') status?: string) {
    return this.revisions.listForAdmin(status);
  }

  @UseGuards(JwtAuthGuard)
  @Post('revisions/:id/decide')
  decideRevision(
    @Param('id') id: string,
    @Body() dto: DecideRevisionRequestDto,
  ) {
    return this.revisions.decide(id, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Get('dashboard/summary')
  getDashboardSummary() {
    return this.service.getDashboardSummary();
  }

  @UseGuards(JwtAuthGuard)
  @Get('dashboard/bookings')
  getAllBookings(@Query('from') from?: string, @Query('to') to?: string) {
    return this.service.getAllBookings(from, to);
  }

  @UseGuards(JwtAuthGuard)
  @Get('dashboard/activity')
  getAllActivity() {
    return this.service.getAllActivity();
  }

  @UseGuards(JwtAuthGuard)
  @Get('admin/with-progress')
  findAllWithProgress() {
    return this.service.findAllWithProgress();
  }

  // Lightweight counts for the header notification bells — kept separate
  // from the full dashboard summary above so every admin page can poll it
  // cheaply, not just the Bimbingan dashboard.
  @UseGuards(JwtAuthGuard)
  @Get('notifications-summary')
  getNotificationsSummary() {
    return this.service.getNotifications();
  }

  @UseGuards(JwtAuthGuard)
  @Get()
  findAll() {
    return this.service.findAll();
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id')
  findOneAny(@Param('id') id: string) {
    return this.service.findOneAny(id);
  }

  @UseGuards(JwtAuthGuard)
  @Post()
  create(@Body() dto: CreateThesisStudentDto) {
    return this.service.create(dto);
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id/revisions')
  listStudentRevisions(@Param('id') id: string) {
    return this.revisions.listForAdmin(undefined, id);
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id/bookings')
  listBookings(@Param('id') id: string) {
    return this.service.listBookingsForAdmin(id);
  }

  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Post('bookings/:bookingId/late-fill')
  grantLateFill(
    @Param('bookingId') bookingId: string,
    @Body() dto: GrantLateFillDto,
  ) {
    return this.service.grantLateFill(bookingId, dto.note);
  }

  // "Buka blokir": lifts a temporary or permanent bimbingan block and emails the student.
  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Post(':id/bimbingan-unblock')
  unblockBimbingan(@Param('id') id: string) {
    return this.service.unblockBimbingan(id);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/complete')
  complete(@Param('id') id: string) {
    return this.service.completeGuidance(id);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/reopen')
  reopen(@Param('id') id: string) {
    return this.service.reopenGuidance(id);
  }

  @UseGuards(JwtAuthGuard)
  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateThesisStudentDto) {
    return this.service.update(id, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.service.remove(id);
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id/progress')
  listProgressForAdmin(@Param('id') id: string) {
    return this.service.listProgressForAdmin(id);
  }

  // "Buka edit 24 jam": reopens one riwayat entry for the student to edit.
  // No body: the 24-hour deadline is computed by the server.
  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Post('progress/:progressId/reopen-edit')
  reopenProgressEdit(@Param('progressId') progressId: string) {
    return this.service.reopenProgressEdit(progressId);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('progress/:progressId/review')
  reviewProgress(
    @Param('progressId') progressId: string,
    @Body() dto: ReviewThesisProgressDto,
  ) {
    return this.service.reviewProgress(progressId, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id/documents')
  listDocumentsForAdmin(@Param('id') id: string) {
    return this.service.listDocuments(id);
  }

  @UseGuards(JwtAuthGuard)
  @Get('documents/needing-review')
  listDocumentsNeedingReview() {
    return this.service.listDocumentsNeedingReview();
  }

  @UseGuards(JwtAuthGuard)
  @Patch('documents/:documentId/review')
  reviewDocument(
    @Param('documentId') documentId: string,
    @Body() dto: ReviewThesisDocumentDto,
  ) {
    return this.service.reviewDocument(documentId, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/reset-announcement')
  resetAnnouncementAck(@Param('id') id: string) {
    return this.service.resetAnnouncementAck(id);
  }

  @UseGuards(JwtAuthGuard)
  @Post('import')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: MAX_IMPORT_BYTES } }),
  )
  importExcel(@UploadedFile() file?: Express.Multer.File) {
    if (!file) throw new BadRequestException('No file uploaded');
    assertXlsxArchive(file);
    return this.service.importFromExcel(file.buffer);
  }
}
