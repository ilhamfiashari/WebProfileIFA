import { getCourseMaterialReleaseInfo } from "@/lib/courseMaterialAccess";
import { downloadRestrictedResponse } from "@/lib/download-restricted";
import { getPublicOrigin } from "@/lib/sameOrigin";
import { serviceFetch } from "@/lib/serviceFetch";
import { canBypassReleaseGate, canDownloadMaterials, getCurrentUser } from "@/lib/userSession";
import type { NextRequest } from "next/server";

const API_URL = process.env.API_URL || "http://localhost:3000/api";

type RouteContext = {
  params: Promise<{ materialId: string; fileId: string }>;
};

export async function GET(request: NextRequest, { params }: RouteContext) {
  const user = await getCurrentUser();
  if (!user) {
    const loginUrl = new URL("/api/auth/google/login", getPublicOrigin(request));
    loginUrl.searchParams.set(
      "redirect_to",
      `${request.nextUrl.pathname}${request.nextUrl.search}`,
    );
    return Response.redirect(loginUrl, 307);
  }
  if (!(await canDownloadMaterials(user))) {
    return downloadRestrictedResponse(
      request,
      "Materi hanya dapat diunduh dengan akun @if.itera.ac.id atau @student.itera.ac.id.",
      undefined,
    );
  }

  const { materialId, fileId } = await params;

  // This route is addressable with nothing but a material id, so the release
  // schedule (and, if set, the access-code grant) has to be checked here too
  // — the pages that link here already hide unreleased/locked materials, but
  // that only removes the link, not the file. The gate applies to the whole
  // material, the same for every file under it.
  if (!canBypassReleaseGate(user)) {
    const gate = await getCourseMaterialReleaseInfo(materialId, user.email);
    if (!gate) return new Response("Materi tidak ditemukan.", { status: 404 });
    if (!gate.published) return new Response("Materi tidak ditemukan.", { status: 404 });
    if (gate.releaseAt && new Date(gate.releaseAt) > new Date()) {
      return new Response("Materi ini belum dirilis.", { status: 403 });
    }
    if (gate.requiresAccessCode && !gate.granted) {
      return new Response(
        "Materi ini memerlukan kode akses. Masukkan kode akses terlebih dahulu.",
        { status: 403 },
      );
    }
  }

  let upstream: Response;
  try {
    // The backend re-checks the same release/access-code entitlement itself
    // (defense in depth, not just this route's own gate above), so it needs
    // the caller's email too, same as the release-info call.
    upstream = await serviceFetch(
      user.email,
      `${API_URL}/course-materials/${encodeURIComponent(materialId)}/files/${encodeURIComponent(fileId)}?email=${encodeURIComponent(user.email)}`,
      { cache: "no-store" },
    );
  } catch (error) {
    console.error("Failed to reach backend for course material file:", error);
    return new Response("Materi tidak dapat dimuat.", { status: 502 });
  }

  if (!upstream.ok || !upstream.body) {
    return new Response("Materi tidak ditemukan.", { status: 404 });
  }

  // Link entries: the backend answers with the target instead of a PDF stream.
  if ((upstream.headers.get("Content-Type") || "").includes("application/json")) {
    const data = (await upstream.json().catch(() => null)) as { externalUrl?: string } | null;
    if (!data?.externalUrl) return new Response("Materi tidak ditemukan.", { status: 404 });
    return new Response(null, {
      status: 302,
      headers: { Location: data.externalUrl, "Cache-Control": "private, no-store" },
    });
  }

  return new Response(upstream.body, {
    headers: {
      "Content-Type": upstream.headers.get("Content-Type") || "application/pdf",
      "Content-Disposition":
        upstream.headers.get("Content-Disposition") || 'attachment; filename="materi.pdf"',
      "Cache-Control": "private, no-store",
    },
  });
}
