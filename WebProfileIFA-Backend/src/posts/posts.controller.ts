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
import { SubscribeNewsletterDto } from './dto/subscribe-newsletter.dto';
import { CreateSubscriberDto } from './dto/create-subscriber.dto';
import { UpdateSubscriberStatusDto } from './dto/update-subscriber-status.dto';
import { BulkSubscribersDto } from './dto/bulk-subscribers.dto';
import { BroadcastSubscribersDto } from './dto/broadcast-subscribers.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import {
  StudentSelfService,
  OptionalStudentSelfService,
} from '../user-account/service-identity';
import {
  CurrentServiceUser,
  type ServiceUser,
} from '../user-account/user-service.guard';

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

  // --- Admin subscriber & related blog management (must sit above admin/:slug) ---

  @UseGuards(JwtAuthGuard)
  @Get('admin/subscribers')
  getSubscribersOverview() {
    return this.postsService.getSubscribersOverviewForAdmin();
  }

  @UseGuards(JwtAuthGuard)
  @Post('admin/subscribers')
  createSubscriber(@Body() dto: CreateSubscriberDto) {
    return this.postsService.createSubscriberByAdmin(dto);
  }

  @UseGuards(JwtAuthGuard)
  @Post('admin/subscribers/bulk')
  bulkSubscribers(@Body() dto: BulkSubscribersDto) {
    return this.postsService.bulkSubscribersActionByAdmin(dto);
  }

  @UseGuards(JwtAuthGuard)
  @Post('admin/subscribers/broadcast')
  broadcastToSubscribers(@Body() dto: BroadcastSubscribersDto) {
    return this.postsService.broadcastToSubscribers(dto);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('admin/subscribers/:id')
  updateSubscriberStatus(
    @Param('id') id: string,
    @Body() dto: UpdateSubscriberStatusDto,
  ) {
    return this.postsService.updateSubscriberStatusByAdmin(id, dto.status);
  }

  @UseGuards(JwtAuthGuard)
  @Delete('admin/subscribers/:id')
  removeSubscriber(@Param('id') id: string) {
    return this.postsService.removeSubscriberByAdmin(id);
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

  // --- Verified visitor self-service & newsletter routes (must sit above :slug) ---

  @StudentSelfService()
  @Get('me/interactions')
  getMyInteractions(@CurrentServiceUser() user: ServiceUser) {
    return this.postsService.getMyInteractions(user.email);
  }

  // Public throttled write-only newsletter subscription (anti-enumeration + honeypot).
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('newsletter/subscribe')
  subscribeNewsletter(@Body() dto: SubscribeNewsletterDto) {
    return this.postsService.subscribeNewsletter(dto.email, dto.website);
  }

  // Verified visitor unsubscribes their own email only.
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @StudentSelfService()
  @Post('newsletter/unsubscribe')
  unsubscribeNewsletter(@CurrentServiceUser() user: ServiceUser) {
    return this.postsService.unsubscribeNewsletterByEmail(user.email);
  }

  // Token-authenticated one-click unsubscribe from email links (POST avoids scanner prefetch).
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('newsletter/unsubscribe/:token')
  unsubscribeNewsletterByToken(@Param('token') token: string) {
    return this.postsService.unsubscribeNewsletterByToken(token);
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

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @StudentSelfService()
  @Post(':slug/bookmark')
  toggleBookmark(
    @Param('slug') slug: string,
    @CurrentServiceUser() user: ServiceUser,
  ) {
    return this.postsService.toggleBookmark(slug, user.email);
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
