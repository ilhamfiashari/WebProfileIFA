import { createHash } from 'crypto';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { PostsService } from './posts.service';
import type { PrismaService } from '../prisma/prisma.service';
import type { BlogNewsletterMailer } from './blog-newsletter-mailer';
import type { SiteSettingsService } from '../site-settings/site-settings.service';

describe('PostsService bookmarks, interactions & newsletter security', () => {
  const makeMocks = () => {
    const prisma = {
      post: {
        findUnique: jest.fn(),
        findMany: jest.fn(),
      },
      postBookmark: {
        findUnique: jest.fn(),
        create: jest.fn(),
        delete: jest.fn(),
        count: jest.fn(),
        findMany: jest.fn(),
      },
      postLike: {
        findUnique: jest.fn(),
        create: jest.fn(),
        delete: jest.fn(),
        count: jest.fn(),
        findMany: jest.fn(),
      },
      blogSubscriber: {
        findUnique: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
        delete: jest.fn(),
        deleteMany: jest.fn(),
      },
      siteUser: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      comment: {
        count: jest.fn().mockResolvedValue(0),
        groupBy: jest.fn().mockResolvedValue([]),
      },
      visitorVisit: {
        groupBy: jest.fn().mockResolvedValue([]),
      },
    };
    const mailer = {
      isSmtpConfigured: jest.fn().mockReturnValue(true),
      sendWelcomeEmail: jest.fn().mockResolvedValue(undefined),
      sendBroadcastEmail: jest.fn().mockResolvedValue(true),
    };
    const siteSettings = {
      getBlogNewsletterSettings: jest.fn().mockResolvedValue({
        enabled: true,
        sendWelcomeEmail: true,
        autoNotifyOnPublish: false,
        showOnBlogList: true,
        showOnArticlePage: true,
      }),
    };
    const service = new PostsService(
      prisma as unknown as PrismaService,
      mailer as unknown as BlogNewsletterMailer,
      siteSettings as unknown as SiteSettingsService,
    );
    return { prisma, mailer, siteSettings, service };
  };

  it('rejects bookmarking unpublished/draft posts with 404', async () => {
    const { prisma, service } = makeMocks();
    prisma.post.findUnique.mockResolvedValue({ id: 'p1', published: false });

    await expect(
      service.toggleBookmark('secret-draft', 'alice@example.com'),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.postBookmark.create).not.toHaveBeenCalled();
  });

  it('toggles bookmark on and off using normalized lowercase email', async () => {
    const { prisma, service } = makeMocks();
    prisma.post.findUnique.mockResolvedValue({ id: 'p1', published: true });
    prisma.postBookmark.findUnique.mockResolvedValueOnce(null);
    prisma.postBookmark.count.mockResolvedValueOnce(1);

    const added = await service.toggleBookmark(
      'dns-guide',
      ' Alice@Example.COM ',
    );
    expect(added).toEqual({ bookmarked: true, bookmarkCount: 1 });
    expect(prisma.postBookmark.create).toHaveBeenCalledWith({
      data: { postId: 'p1', userEmail: 'alice@example.com' },
    });

    prisma.postBookmark.findUnique.mockResolvedValueOnce({ id: 'bm1' });
    prisma.postBookmark.count.mockResolvedValueOnce(0);
    const removed = await service.toggleBookmark(
      'dns-guide',
      'alice@example.com',
    );
    expect(removed).toEqual({ bookmarked: false, bookmarkCount: 0 });
    expect(prisma.postBookmark.delete).toHaveBeenCalledWith({
      where: { id: 'bm1' },
    });
  });

  it('returns only published saved/liked slugs and subscription state for the user', async () => {
    const { prisma, service } = makeMocks();
    prisma.postBookmark.findMany.mockResolvedValue([{ post: { slug: 'a' } }]);
    prisma.postLike.findMany.mockResolvedValue([{ post: { slug: 'b' } }]);
    prisma.blogSubscriber.findUnique.mockResolvedValue({ status: 'Active' });

    const res = await service.getMyInteractions('Alice@Example.com');
    expect(res).toEqual({
      bookmarkedSlugs: ['a'],
      likedSlugs: ['b'],
      subscribed: true,
    });
    expect(prisma.postBookmark.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userEmail: 'alice@example.com', post: { published: true } },
      }),
    );
  });

  it('stores only SHA-256 hash of unsubscribe token and avoids re-mailing active subscribers', async () => {
    const { prisma, mailer, service } = makeMocks();
    prisma.blogSubscriber.findUnique.mockResolvedValueOnce(null);
    prisma.blogSubscriber.create.mockResolvedValue({});

    const first = await service.subscribeNewsletter(' Reader@Example.com ');
    expect(first).toEqual({ subscribed: true });
    expect(prisma.blogSubscriber.create).toHaveBeenCalledTimes(1);
    const createdData = prisma.blogSubscriber.create.mock.calls[0][0].data;
    expect(createdData.email).toBe('reader@example.com');
    expect(createdData.unsubscribeTokenHash).toMatch(/^[a-f0-9]{64}$/);
    expect(mailer.sendWelcomeEmail).toHaveBeenCalledTimes(1);
    const sentRawToken = mailer.sendWelcomeEmail.mock.calls[0][1] as string;
    expect(createHash('sha256').update(sentRawToken).digest('hex')).toBe(
      createdData.unsubscribeTokenHash,
    );

    // Repeat subscribe while Active: constant response, no duplicate email (anti email-bombing)
    prisma.blogSubscriber.findUnique.mockResolvedValueOnce({
      id: 'sub1',
      status: 'Active',
    });
    const second = await service.subscribeNewsletter('reader@example.com');
    expect(second).toEqual({ subscribed: true });
    expect(mailer.sendWelcomeEmail).toHaveBeenCalledTimes(1);
  });

  it('silently drops honeypot bot submissions without DB write or email', async () => {
    const { prisma, mailer, service } = makeMocks();
    const res = await service.subscribeNewsletter(
      'bot@spam.test',
      'http://spam',
    );
    expect(res).toEqual({ subscribed: true });
    expect(prisma.blogSubscriber.create).not.toHaveBeenCalled();
    expect(mailer.sendWelcomeEmail).not.toHaveBeenCalled();
  });

  it('ignores malformed unsubscribe tokens without touching the database', async () => {
    const { prisma, service } = makeMocks();
    const res = await service.unsubscribeNewsletterByToken('short-bad!');
    expect(res).toEqual({ unsubscribed: true });
    expect(prisma.blogSubscriber.updateMany).not.toHaveBeenCalled();
  });

  it('hashes valid unsubscribe tokens and rotates hash on unsubscribe', async () => {
    const { prisma, service } = makeMocks();
    const token = 'a'.repeat(43);
    const expectedHash = createHash('sha256').update(token).digest('hex');

    await service.unsubscribeNewsletterByToken(token);
    expect(prisma.blogSubscriber.updateMany).toHaveBeenCalledWith({
      where: { unsubscribeTokenHash: expectedHash, status: 'Active' },
      data: expect.objectContaining({
        status: 'Unsubscribed',
        unsubscribeTokenHash: expect.stringMatching(/^[a-f0-9]{64}$/),
      }),
    });
    const newHash =
      prisma.blogSubscriber.updateMany.mock.calls[0][0].data
        .unsubscribeTokenHash;
    expect(newHash).not.toBe(expectedHash);
  });

  it('blocks new public subscriptions when blog newsletter setting is disabled', async () => {
    const { prisma, siteSettings, service } = makeMocks();
    siteSettings.getBlogNewsletterSettings.mockResolvedValueOnce({
      enabled: false,
      sendWelcomeEmail: true,
      autoNotifyOnPublish: false,
      showOnBlogList: true,
      showOnArticlePage: true,
    });

    await expect(
      service.subscribeNewsletter('user@example.com'),
    ).rejects.toThrow(ForbiddenException);
    expect(prisma.blogSubscriber.create).not.toHaveBeenCalled();
  });

  it('aggregates subscriber engagement and related blog statistics for admin', async () => {
    const { prisma, service } = makeMocks();
    const now = new Date();
    prisma.blogSubscriber.findMany.mockResolvedValue([
      {
        id: 'sub1',
        email: 'reader@example.com',
        status: 'Active',
        subscribedAt: now,
        unsubscribedAt: null,
        updatedAt: now,
      },
    ]);
    prisma.post.findMany.mockResolvedValue([
      {
        id: 'p1',
        slug: 'dns-lab',
        title: 'DNS Lab',
        summary: 'Summary',
        published: true,
        publishedAt: now,
        scheduledAt: null,
        createdAt: now,
        updatedAt: now,
        categories: [{ name: 'Security', slug: 'security' }],
        _count: { likes: 4, bookmarks: 2, comments: 1 },
      },
      {
        id: 'p2',
        slug: 'draft-post',
        title: 'Draft',
        summary: 'Draft',
        published: false,
        publishedAt: null,
        scheduledAt: null,
        createdAt: now,
        updatedAt: now,
        categories: [],
        _count: { likes: 0, bookmarks: 0, comments: 0 },
      },
    ]);
    prisma.siteUser.findMany.mockResolvedValue([
      {
        email: 'reader@example.com',
        name: 'Reader One',
        picture: null,
        lastLoginAt: now,
        loginCount: 3,
      },
    ]);
    prisma.postLike.groupBy = jest
      .fn()
      .mockResolvedValue([
        { userEmail: 'reader@example.com', _count: { _all: 2 } },
      ]);
    prisma.postBookmark.groupBy = jest
      .fn()
      .mockResolvedValue([
        { userEmail: 'reader@example.com', _count: { _all: 1 } },
      ]);
    prisma.comment.groupBy.mockResolvedValue([
      { authorEmail: 'reader@example.com', _count: { _all: 1 } },
    ]);
    prisma.comment.count.mockResolvedValue(2);
    prisma.visitorVisit.groupBy.mockResolvedValue([
      { path: '/blogs/dns-lab', _count: { _all: 15 } },
    ]);

    const result = await service.getSubscribersOverviewForAdmin();
    expect(result.summary.activeSubscribers).toBe(1);
    expect(result.summary.totalSubscribers).toBe(1);
    expect(result.blogStats.totalPosts).toBe(2);
    expect(result.blogStats.publishedPosts).toBe(1);
    expect(result.blogStats.draftPosts).toBe(1);
    expect(result.blogStats.totalViews).toBe(15);
    expect(result.blogStats.pendingComments).toBe(2);
    expect(result.subscribers[0].user?.name).toBe('Reader One');
    expect(result.subscribers[0].engagement).toEqual({
      likes: 2,
      bookmarks: 1,
      comments: 1,
    });
  });
});
