import "server-only";

const API_URL = process.env.API_URL || "http://localhost:3000/api";

export type AdminPost = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  content: string;
  image: string | null;
  tag: string | null;
  published: boolean;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type AdminProject = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  content: string;
  image: string | null;
  link: string | null;
  category: string | null;
  published: boolean;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ContactMessage = {
  id: string;
  name: string;
  email: string;
  message: string;
  createdAt: string;
};

async function adminGet<T>(token: string, path: string): Promise<T | null> {
  const res = await fetch(`${API_URL}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!res.ok) return null;
  return (await res.json()) as T;
}

export function listAllPosts(token: string) {
  return adminGet<AdminPost[]>(token, "/posts/admin/all").then((r) => r ?? []);
}

export function getPostAny(token: string, slug: string) {
  return adminGet<AdminPost>(token, `/posts/admin/${encodeURIComponent(slug)}`);
}

export function listAllProjects(token: string) {
  return adminGet<AdminProject[]>(token, "/projects/admin/all").then((r) => r ?? []);
}

export function getProjectAny(token: string, slug: string) {
  return adminGet<AdminProject>(token, `/projects/admin/${encodeURIComponent(slug)}`);
}

export function listMessages(token: string) {
  return adminGet<ContactMessage[]>(token, "/contact").then((r) => r ?? []);
}
