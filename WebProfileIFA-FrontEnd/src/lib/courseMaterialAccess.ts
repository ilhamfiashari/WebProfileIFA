import "server-only";
import { serviceFetch } from "@/lib/serviceFetch";

const API_URL = process.env.API_URL || "http://localhost:3000/api";

export type CourseMaterialReleaseInfo = {
  published: boolean;
  releaseAt: string | null;
  requiresAccessCode: boolean;
  granted: boolean;
};

/** Null means "don't serve": a missing material, or a backend we couldn't
 * reach — an unavailable gate must never fall open into a download. */
export async function getCourseMaterialReleaseInfo(
  materialId: string,
  email: string,
): Promise<CourseMaterialReleaseInfo | null> {
  try {
    const res = await serviceFetch(email, 
      `${API_URL}/course-materials/${encodeURIComponent(materialId)}/release-info?email=${encodeURIComponent(email)}`,
      { cache: "no-store" },
    );
    if (!res.ok) return null;
    return (await res.json()) as CourseMaterialReleaseInfo;
  } catch (error) {
    console.error("Failed to reach backend for course material release info:", error);
    return null;
  }
}
