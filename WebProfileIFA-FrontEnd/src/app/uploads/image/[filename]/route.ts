import type { NextRequest } from "next/server";

const API_URL = process.env.API_URL || "http://localhost:3000/api";

type RouteContext = {
  params: Promise<{ filename: string }>;
};

// Public, unauthenticated: uploaded images are site content (course covers,
// certification badges, etc.), not gated like course-material PDFs. This
// just re-exposes the backend's own public image endpoint under the site's
// own domain, since the backend only binds to 127.0.0.1 in production.
export async function GET(_request: NextRequest, { params }: RouteContext) {
  const { filename } = await params;

  let upstream: Response;
  try {
    upstream = await fetch(`${API_URL}/uploads/image/${encodeURIComponent(filename)}`, {
      cache: "no-store",
    });
  } catch (error) {
    console.error("Failed to reach backend for uploaded image:", error);
    return new Response("Image tidak dapat dimuat.", { status: 502 });
  }

  if (!upstream.ok || !upstream.body) {
    return new Response("Image tidak ditemukan.", { status: 404 });
  }

  return new Response(upstream.body, {
    headers: {
      "Content-Type": upstream.headers.get("Content-Type") || "application/octet-stream",
      "Cache-Control":
        upstream.headers.get("Cache-Control") || "public, max-age=31536000, immutable",
    },
  });
}
