const API_URL = process.env.API_URL || "http://localhost:3000/api";

type ApiPost = {
  slug: string;
  title: string;
  summary: string;
  content: string;
  image: string | null;
  tag: string | null;
  publishedAt: string | null;
  createdAt: string;
};

type ApiProject = {
  slug: string;
  title: string;
  summary: string;
  content: string;
  image: string | null;
  link: string | null;
  category: string | null;
  publishedAt: string | null;
  createdAt: string;
};

export type Entry = {
  slug: string;
  content: string;
  metadata: {
    title: string;
    subtitle?: string;
    publishedAt: string;
    summary: string;
    image?: string;
    images: string[];
    tag?: string;
    team: { name: string; role: string; avatar: string; linkedIn: string }[];
    link?: string;
    category?: string;
  };
};

async function apiFetch<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(`${API_URL}${path}`, { cache: "no-store" });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch (error) {
    console.error(`Failed to fetch ${API_URL}${path}:`, error);
    return null;
  }
}

function toPostEntry(post: ApiPost): Entry {
  return {
    slug: post.slug,
    content: post.content,
    metadata: {
      title: post.title,
      publishedAt: post.publishedAt || post.createdAt,
      summary: post.summary,
      image: post.image || "",
      images: post.image ? [post.image] : [],
      tag: post.tag || "",
      team: [],
    },
  };
}

function toProjectEntry(project: ApiProject): Entry {
  return {
    slug: project.slug,
    content: project.content,
    metadata: {
      title: project.title,
      publishedAt: project.publishedAt || project.createdAt,
      summary: project.summary,
      image: project.image || "",
      images: project.image ? [project.image] : [],
      team: [],
      link: project.link || "",
      category: project.category || "",
    },
  };
}

export async function getBlogPosts(): Promise<Entry[]> {
  const data = await apiFetch<ApiPost[]>("/posts");
  return (data || []).map(toPostEntry);
}

export async function getBlogPost(slug: string): Promise<Entry | null> {
  const data = await apiFetch<ApiPost>(`/posts/${slug}`);
  return data ? toPostEntry(data) : null;
}

export async function getWorkProjects(): Promise<Entry[]> {
  const data = await apiFetch<ApiProject[]>("/projects");
  return (data || []).map(toProjectEntry);
}

export async function getWorkProject(slug: string): Promise<Entry | null> {
  const data = await apiFetch<ApiProject>(`/projects/${slug}`);
  return data ? toProjectEntry(data) : null;
}
