import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CommentsService } from './comments.service';
import { AdminReplyDto } from './dto/admin-reply.dto';
import { CreateCommentDto } from './dto/create-comment.dto';
import { ReviewCommentDto } from './dto/review-comment.dto';
import { StudentSelfService } from '../user-account/service-identity';

@Controller('comments')
export class CommentsController {
  constructor(private readonly commentsService: CommentsService) {}

  // Public: same trust model as feedback-reports — the backend only binds
  // to 127.0.0.1, so this is only ever reached by our own Next.js server,
  // which has already verified the caller's identity via its site-user
  // session cookie before forwarding authorEmail/authorName here.
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @StudentSelfService()
  @Post()
  create(@Body() dto: CreateCommentDto) {
    return this.commentsService.create(dto);
  }

  @Get()
  findApprovedByPost(@Query('postId') postId: string) {
    return this.commentsService.findApprovedByPost(postId);
  }

  @UseGuards(JwtAuthGuard)
  @Get('admin/all')
  findAllForAdmin(@Query('status') status?: string) {
    return this.commentsService.findAllForAdmin(status);
  }

  @UseGuards(JwtAuthGuard)
  @Patch(':id/review')
  review(@Param('id') id: string, @Body() dto: ReviewCommentDto) {
    return this.commentsService.review(id, dto.status);
  }

  @UseGuards(JwtAuthGuard)
  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.commentsService.remove(id);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/reply')
  adminReply(@Param('id') id: string, @Body() dto: AdminReplyDto) {
    return this.commentsService.adminReply(id, dto.content);
  }
}
