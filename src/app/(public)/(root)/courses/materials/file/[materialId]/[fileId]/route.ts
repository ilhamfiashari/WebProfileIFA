import { getCourseMaterialReleaseInfo } from "@/lib/courseMaterialAccess";
import {
  isMaterialCheck,
  materialCheckOk,
  materialRestrictedResponse,
  materialUnavailableResponse,
} from "@/lib/material-unavailable";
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
    return materialRestrictedResponse(
      request,
      "Materi hanya dapat diunduh dengan akun @if.itera.ac.id atau @student.itera.ac.id.",
      undefined,
    );
  }

  const { materialId, fileId } = await params;
  const notFound = () =>
    materialUnavailableResponse(request, "notfound", 404, "Materi tidak ditemukan.");

  // This route is addressable with nothing but a material id, so the release
  // schedule (and, if set, the access-code grant) has to be checked here too
  // — the pages that link here already hide unreleased/locked materials, but
  // that only removes the link, not the file. The gate applies to the whole
  // material, the same for every file under it.
  if (!canBypassReleaseGate(user)) {
    const gate = await getCourseMaterialReleaseInfo(materialId, user.email);
    if (!gate) return notFound();
    if (!gate.published) return notFound();
    if (gate.releaseAt && new Date(gate.releaseAt) > new Date()) {
      return materialUnavailableResponse(request, "unreleased", 403, "Materi ini belum dirilis.");
    }
    if (gate.requiresAccessCode && !gate.granted) {
      return materialUnavailableResponse(
        request,
        "needs-code",
        403,
        "Materi ini memerlukan kode akses. Masukkan kode akses terlebih dahulu.",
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
    return materialUnavailableResponse(request, "unavailable", 502, "Materi tidak dapat dimuat.");
  }

  if (!upstream.ok || !upstream.body) return notFound();

  // Link entries: the backend answers with the target instead of a PDF stream.
  if ((upstream.headers.get("Content-Type") || "").includes("application/json")) {
    const data = (await upstream.json().catch(() => null)) as { externalUrl?: string } | null;
    if (!data?.externalUrl) return notFound();
    if (isMaterialCheck(request)) return materialCheckOk(false);
    return new Response(null, {
      status: 302,
      headers: { Location: data.externalUrl, "Cache-Control": "private, no-store" },
    });
  }

  // The pre-flight check only needs to know the file is there: drop the
  // stream rather than read a whole PDF just to throw it away. Not awaited —
  // the cancel can stay pending (e.g. on a tee'd body) and needn't hold up
  // the answer.
  const disposition =
    upstream.headers.get("Content-Disposition") || 'attachment; filename="materi.pdf"';
  if (isMaterialCheck(request)) {
    upstream.body.cancel().catch(() => {});
    return materialCheckOk(/^\s*attachment/i.test(disposition));
  }

  return new Response(upstream.body, {
    headers: {
      "Content-Type": upstream.headers.get("Content-Type") || "application/pdf",
      "Content-Disposition": disposition,
      "Cache-Control": "private, no-store",
    },
  });
}
