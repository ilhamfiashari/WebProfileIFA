import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { StudentSelfService } from '../user-account/service-identity';
import type { ServiceUser } from '../user-account/user-service.guard';
import {
  CreateKanbanAttachmentDto,
  CreateKanbanCardDto,
  CreateKanbanChecklistItemDto,
  CreateKanbanCommentDto,
  InviteCapstoneMemberDto,
  MoveKanbanCardDto,
  UpdateKanbanCardDto,
  UpdateKanbanChecklistItemDto,
} from './dto/thesis-kanban.dto';
import { ThesisKanbanService } from './thesis-kanban.service';

type RequestWithServiceUser = Request & { serviceUser?: ServiceUser };

@Controller('thesis-kanban')
export class ThesisKanbanController {
  constructor(private readonly kanban: ThesisKanbanService) {}

  private requireStudentEmail(req: RequestWithServiceUser): string {
    const email = req.serviceUser?.email;
    if (!email) {
      throw new UnauthorizedException('Sesi mahasiswa tidak valid.');
    }
    return email;
  }

  // ---- Student self-service Kanban routes (signed visitor token only) ----

  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @StudentSelfService()
  @Get('me')
  getMyBoard(
    @Req() req: RequestWithServiceUser,
    @Query('ownerId') ownerId?: string,
  ) {
    return this.kanban.getMyBoard(this.requireStudentEmail(req), ownerId);
  }

  @Throttle({ default: { limit: 40, ttl: 60_000 } })
  @StudentSelfService()
  @Get('me/capstone-candidates')
  searchCapstoneCandidates(
    @Req() req: RequestWithServiceUser,
    @Query('q') q?: string,
  ) {
    return this.kanban.searchCapstoneCandidates(
      this.requireStudentEmail(req),
      q,
    );
  }

  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @StudentSelfService()
  @Post('me/team')
  inviteCapstoneMember(
    @Req() req: RequestWithServiceUser,
    @Body() dto: InviteCapstoneMemberDto,
  ) {
    return this.kanban.inviteCapstoneMember(this.requireStudentEmail(req), dto);
  }

  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @StudentSelfService()
  @Delete('me/team/:memberId')
  removeCapstoneMember(
    @Req() req: RequestWithServiceUser,
    @Param('memberId') memberId: string,
  ) {
    return this.kanban.removeCapstoneMember(
      this.requireStudentEmail(req),
      memberId,
    );
  }

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @StudentSelfService()
  @Post('me/cards')
  createMyCard(
    @Req() req: RequestWithServiceUser,
    @Body() dto: CreateKanbanCardDto,
    @Query('ownerId') ownerId?: string,
  ) {
    return this.kanban.createMyCard(
      this.requireStudentEmail(req),
      dto,
      ownerId,
    );
  }

  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @StudentSelfService()
  @Patch('me/cards/:cardId')
  updateMyCard(
    @Req() req: RequestWithServiceUser,
    @Param('cardId') cardId: string,
    @Body() dto: UpdateKanbanCardDto,
    @Query('ownerId') ownerId?: string,
  ) {
    return this.kanban.updateMyCard(
      this.requireStudentEmail(req),
      cardId,
      dto,
      ownerId,
    );
  }

  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @StudentSelfService()
  @Post('me/cards/:cardId/duplicate')
  duplicateMyCard(
    @Req() req: RequestWithServiceUser,
    @Param('cardId') cardId: string,
    @Query('ownerId') ownerId?: string,
  ) {
    return this.kanban.duplicateMyCard(
      this.requireStudentEmail(req),
      cardId,
      ownerId,
    );
  }

  @Throttle({ default: { limit: 90, ttl: 60_000 } })
  @StudentSelfService()
  @Patch('me/cards/:cardId/move')
  moveMyCard(
    @Req() req: RequestWithServiceUser,
    @Param('cardId') cardId: string,
    @Body() dto: MoveKanbanCardDto,
    @Query('ownerId') ownerId?: string,
  ) {
    return this.kanban.moveMyCard(
      this.requireStudentEmail(req),
      cardId,
      dto,
      ownerId,
    );
  }

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @StudentSelfService()
  @Delete('me/cards/:cardId')
  deleteMyCard(
    @Req() req: RequestWithServiceUser,
    @Param('cardId') cardId: string,
    @Query('ownerId') ownerId?: string,
  ) {
    return this.kanban.deleteMyCard(
      this.requireStudentEmail(req),
      cardId,
      ownerId,
    );
  }

  @Throttle({ default: { limit: 40, ttl: 60_000 } })
  @StudentSelfService()
  @Post('me/cards/:cardId/checklists')
  addMyChecklistItem(
    @Req() req: RequestWithServiceUser,
    @Param('cardId') cardId: string,
    @Body() dto: CreateKanbanChecklistItemDto,
    @Query('ownerId') ownerId?: string,
  ) {
    return this.kanban.addMyChecklistItem(
      this.requireStudentEmail(req),
      cardId,
      dto,
      ownerId,
    );
  }

  @Throttle({ default: { limit: 90, ttl: 60_000 } })
  @StudentSelfService()
  @Patch('me/cards/:cardId/checklists/:itemId')
  updateMyChecklistItem(
    @Req() req: RequestWithServiceUser,
    @Param('cardId') cardId: string,
    @Param('itemId') itemId: string,
    @Body() dto: UpdateKanbanChecklistItemDto,
    @Query('ownerId') ownerId?: string,
  ) {
    return this.kanban.updateMyChecklistItem(
      this.requireStudentEmail(req),
      cardId,
      itemId,
      dto,
      ownerId,
    );
  }

  @Throttle({ default: { limit: 40, ttl: 60_000 } })
  @StudentSelfService()
  @Delete('me/cards/:cardId/checklists/:itemId')
  deleteMyChecklistItem(
    @Req() req: RequestWithServiceUser,
    @Param('cardId') cardId: string,
    @Param('itemId') itemId: string,
    @Query('ownerId') ownerId?: string,
  ) {
    return this.kanban.deleteMyChecklistItem(
      this.requireStudentEmail(req),
      cardId,
      itemId,
      ownerId,
    );
  }

  @Throttle({ default: { limit: 40, ttl: 60_000 } })
  @StudentSelfService()
  @Post('me/cards/:cardId/attachments')
  addMyAttachment(
    @Req() req: RequestWithServiceUser,
    @Param('cardId') cardId: string,
    @Body() dto: CreateKanbanAttachmentDto,
    @Query('ownerId') ownerId?: string,
  ) {
    return this.kanban.addMyAttachment(
      this.requireStudentEmail(req),
      cardId,
      dto,
      ownerId,
    );
  }

  @Throttle({ default: { limit: 40, ttl: 60_000 } })
  @StudentSelfService()
  @Delete('me/cards/:cardId/attachments/:attachmentId')
  removeMyAttachment(
    @Req() req: RequestWithServiceUser,
    @Param('cardId') cardId: string,
    @Param('attachmentId') attachmentId: string,
    @Query('ownerId') ownerId?: string,
  ) {
    return this.kanban.removeMyAttachment(
      this.requireStudentEmail(req),
      cardId,
      attachmentId,
      ownerId,
    );
  }

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @StudentSelfService()
  @Post('me/cards/:cardId/comments')
  addMyComment(
    @Req() req: RequestWithServiceUser,
    @Param('cardId') cardId: string,
    @Body() dto: CreateKanbanCommentDto,
    @Query('ownerId') ownerId?: string,
  ) {
    return this.kanban.addMyComment(
      this.requireStudentEmail(req),
      cardId,
      dto,
      ownerId,
    );
  }

  // ---- Admin / Dosen supervision Kanban & activity monitor routes (JWT) ----

  @UseGuards(JwtAuthGuard)
  @Get('admin/overview')
  getAdminOverview() {
    return this.kanban.getAdminOverview();
  }

  @UseGuards(JwtAuthGuard)
  @Get('admin/students/:studentId')
  getAdminStudentBoard(@Param('studentId') studentId: string) {
    return this.kanban.getBoardForStudentId(studentId, 100);
  }

  @UseGuards(JwtAuthGuard)
  @Post('admin/students/:studentId/cards')
  createAdminCard(
    @Param('studentId') studentId: string,
    @Body() dto: CreateKanbanCardDto,
    @CurrentUser() admin?: { name?: string; email?: string },
  ) {
    return this.kanban.createAdminCard(
      studentId,
      dto,
      admin?.name || admin?.email || 'Dosen Pembimbing',
    );
  }

  @UseGuards(JwtAuthGuard)
  @Patch('admin/students/:studentId/cards/:cardId/move')
  moveAdminCard(
    @Param('studentId') studentId: string,
    @Param('cardId') cardId: string,
    @Body() dto: MoveKanbanCardDto,
    @CurrentUser() admin?: { name?: string; email?: string },
  ) {
    return this.kanban.moveAdminCard(
      studentId,
      cardId,
      dto,
      admin?.name || admin?.email || 'Dosen Pembimbing',
    );
  }

  @UseGuards(JwtAuthGuard)
  @Post('admin/students/:studentId/cards/:cardId/attachments')
  addAdminAttachment(
    @Param('studentId') studentId: string,
    @Param('cardId') cardId: string,
    @Body() dto: CreateKanbanAttachmentDto,
    @CurrentUser() admin?: { name?: string; email?: string },
  ) {
    return this.kanban.addAdminAttachment(
      studentId,
      cardId,
      dto,
      admin?.name || admin?.email || 'Dosen Pembimbing',
    );
  }

  @UseGuards(JwtAuthGuard)
  @Post('admin/students/:studentId/cards/:cardId/comments')
  addAdminComment(
    @Param('studentId') studentId: string,
    @Param('cardId') cardId: string,
    @Body() dto: CreateKanbanCommentDto,
    @CurrentUser() admin?: { name?: string; email?: string },
  ) {
    return this.kanban.addAdminComment(
      studentId,
      cardId,
      dto,
      admin?.name || admin?.email || 'Dosen Pembimbing',
    );
  }
}
