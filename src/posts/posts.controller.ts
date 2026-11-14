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
import { PostsService } from './posts.service';
import { CreatePostDto } from './dto/create-post.dto';
import { UpdatePostDto } from './dto/update-post.dto';
import { ToggleLikeDto } from './dto/toggle-like.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import {
  StudentSelfService,
  OptionalStudentSelfService,
} from '../user-account/service-identity';

@Controller('posts')
export class PostsController {
  constructor(private readonly postsService: PostsService) {}

  // --- Public, published-only endpoints ---

  @Get()
  findPublished() {
    return this.postsService.findPublished();
  }

  @UseGuards(JwtAuthGuard)
  @Get('admin/all')
  findAll() {
    return this.postsService.findAll();
  }

  @UseGuards(JwtAuthGuard)
  @Get('admin/stats')
  async stats() {
    const [postsWithoutTags, totalPosts] = await Promise.all([
      this.postsService.countPostsWithoutTags(),
      this.postsService.countAll(),
    ]);
    return { postsWithoutTags, totalPosts };
  }

  @UseGuards(JwtAuthGuard)
  @Get('admin/:slug')
  findOneAny(@Param('slug') slug: string) {
    return this.postsService.findBySlugAny(slug);
  }

  @UseGuards(JwtAuthGuard)
  @Get('admin/:slug/revisions')
  listRevisions(@Param('slug') slug: string) {
    return this.postsService.listRevisions(slug);
  }

  @UseGuards(JwtAuthGuard)
  @Get('admin/:slug/revisions/:revisionId')
  getRevision(
    @Param('slug') slug: string,
    @Param('revisionId') revisionId: string,
  ) {
    return this.postsService.getRevision(slug, revisionId);
  }

  @OptionalStudentSelfService()
  @Get(':slug')
  findOne(
    @Param('slug') slug: string,
    @Query('viewerEmail') viewerEmail?: string,
  ) {
    return this.postsService.findPublishedBySlug(slug, viewerEmail);
  }

  // Public: same trust model as comments — only our own Next.js server can
  // reach this, and it only ever sends the visitor's own verified email.
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @StudentSelfService()
  @Post(':slug/like')
  toggleLike(@Param('slug') slug: string, @Body() dto: ToggleLikeDto) {
    return this.postsService.toggleLike(slug, dto.email);
  }

  // --- Admin-only mutations ---

  @UseGuards(JwtAuthGuard)
  @Post()
  create(@Body() dto: CreatePostDto) {
    return this.postsService.create(dto);
  }

  @UseGuards(JwtAuthGuard)
  @Post('admin/:slug/revisions/:revisionId/restore')
  restoreRevision(
    @Param('slug') slug: string,
    @Param('revisionId') revisionId: string,
  ) {
    return this.postsService.restoreRevision(slug, revisionId);
  }

  @UseGuards(JwtAuthGuard)
  @Patch(':slug')
  update(@Param('slug') slug: string, @Body() dto: UpdatePostDto) {
    return this.postsService.update(slug, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Delete(':slug')
  remove(@Param('slug') slug: string) {
    return this.postsService.remove(slug);
  }
}
