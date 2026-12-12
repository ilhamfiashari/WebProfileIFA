import {
  type Entry,
  type PostReference,
  type RelatedPost,
  getBlogPost as fetchBlogPost,
  getBlogPosts,
} from "@/utils/api";

export interface BlogMeta {
  slug: string;
  title: string;
  date: string;
  description: string;
  tags: string[];
  categories: string[];
  seoTitle?: string;
  metaDescription?: string;
  coverImage?: string;
  readingTime: number;
  viewCount: number;
}

export interface BlogPost extends BlogMeta {
  content: string;
  postId?: string;
  likeCount: number;
  likedByMe: boolean;
  bookmarkCount: number;
  bookmarkedByMe: boolean;
  subscribedByMe: boolean;
  commentsEnabled: boolean;
  references: PostReference[];
  related: RelatedPost[];
}

function estimateReadingTime(content: string): number {
  const wordsPerMinute = 200;
  const wordCount = content.trim().split(/\s+/).length;
  return Math.ceil(wordCount / wordsPerMinute);
}

function toBlogMeta(entry: Entry): BlogMeta {
  return {
    slug: entry.slug,
    title: entry.metadata.title,
    date: entry.metadata.publishedAt,
    description: entry.metadata.summary,
    tags: entry.metadata.tags ?? [],
    categories: entry.metadata.categories ?? [],
    seoTitle: entry.metadata.seoTitle || undefined,
    metaDescription: entry.metadata.metaDescription || undefined,
    coverImage: entry.metadata.image,
    readingTime: estimateReadingTime(entry.content),
    viewCount: entry.metadata.viewCount ?? 0,
  };
}

export async function getAllBlogsMeta(): Promise<BlogMeta[]> {
  const posts = await getBlogPosts();
  return posts
    .map(toBlogMeta)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}

export async function getBlogPost(slug: string, viewerEmail?: string): Promise<BlogPost | null> {
  const entry = await fetchBlogPost(slug, viewerEmail);
  if (!entry) return null;
  return {
    ...toBlogMeta(entry),
    content: entry.content,
    postId: entry.metadata.postId,
    likeCount: entry.metadata.likeCount ?? 0,
    likedByMe: entry.metadata.likedByMe ?? false,
    bookmarkCount: entry.metadata.bookmarkCount ?? 0,
    bookmarkedByMe: entry.metadata.bookmarkedByMe ?? false,
    subscribedByMe: entry.metadata.subscribedByMe ?? false,
    commentsEnabled: entry.metadata.commentsEnabled ?? true,
    references: entry.metadata.references ?? [],
    related: entry.metadata.related ?? [],
  };
}

export async function getFeaturedBlogs(): Promise<BlogMeta[]> {
  const all = await getAllBlogsMeta();
  return all.slice(0, 3);
}
