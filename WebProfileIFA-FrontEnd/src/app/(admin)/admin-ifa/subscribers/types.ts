// Client-safe copies of the adminApi.ts shapes (that file uses `import "server-only"`).
export type BlogSubscriberItem = {
  id: string;
  email: string;
  status: "Active" | "Unsubscribed";
  subscribedAt: string;
  unsubscribedAt: string | null;
  updatedAt: string;
  user: {
    name: string | null;
    picture: string | null;
    lastLoginAt: string | null;
    loginCount: number;
  } | null;
  engagement: {
    likes: number;
    bookmarks: number;
    comments: number;
  };
};

export type SubscriberPostMetric = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  published: boolean;
  publishedAt: string | null;
  scheduledAt: string | null;
  updatedAt: string;
  categories: { name: string; slug: string }[];
  viewCount: number;
  likeCount: number;
  bookmarkCount: number;
  commentCount: number;
};

export type SubscribersOverviewData = {
  subscribers: BlogSubscriberItem[];
  summary: {
    totalSubscribers: number;
    activeSubscribers: number;
    unsubscribedCount: number;
    newLast7Days: number;
    newLast30Days: number;
    smtpConfigured: boolean;
  };
  blogStats: {
    totalPosts: number;
    publishedPosts: number;
    draftPosts: number;
    scheduledPosts: number;
    totalViews: number;
    totalLikes: number;
    totalBookmarks: number;
    totalComments: number;
    pendingComments: number;
    topPosts: SubscriberPostMetric[];
    posts: SubscriberPostMetric[];
  };
};

export type BlogNewsletterSettingsData = {
  enabled: boolean;
  sendWelcomeEmail: boolean;
  autoNotifyOnPublish: boolean;
  showOnBlogList: boolean;
  showOnArticlePage: boolean;
};

export type CookieConsentSettingsData = {
  enabled: boolean;
  privacyUrl: string;
  impressumUrl: string;
};
