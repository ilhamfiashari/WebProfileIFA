import { canDownloadMaterials, getCurrentUser } from "@/lib/userSession";
import type { NextRequest } from "next/server";

const API_URL = process.env.API_URL || "http://localhost:3000/api";

type RouteContext = {
  params: Promise<{ materialId: string }>;
};

export async function GET(request: NextRequest, { params }: RouteContext) {
  const user = await getCurrentUser();
  if (!user) {
    const loginUrl = new URL("/api/auth/google/login", request.url);
    loginUrl.searchParams.set(
      "redirect_to",
      `${request.nextUrl.pathname}${request.nextUrl.search}`,
    );
    return Response.redirect(loginUrl, 307);
  }
  if (!canDownloadMaterials(user)) {
    return new Response(
      "Materi hanya dapat diunduh dengan akun @if.itera.ac.id atau @student.itera.ac.id.",
      { status: 403 },
    );
  }

  const { materialId } = await params;

  let upstream: Response;
  try {
    upstream = await fetch(
      `${API_URL}/course-materials/${encodeURIComponent(materialId)}/file`,
      { cache: "no-store" },
    );
  } catch (error) {
    console.error("Failed to reach backend for course material file:", error);
    return new Response("Materi tidak dapat dimuat.", { status: 502 });
  }

  if (!upstream.ok || !upstream.body) {
    return new Response("Materi tidak ditemukan.", { status: 404 });
  }

  return new Response(upstream.body, {
    headers: {
      "Content-Type": upstream.headers.get("Content-Type") || "application/pdf",
      "Content-Disposition":
        upstream.headers.get("Content-Disposition") || "attachment; filename=\"materi.pdf\"",
      "Cache-Control": "private, no-store",
    },
  });
}
