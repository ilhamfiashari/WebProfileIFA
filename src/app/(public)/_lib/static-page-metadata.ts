import { getStaticPageSeoOverrides } from "@/utils/api";
import { pagesConfig } from "../_config/pages";

/** Resolves a static page's title/description: an admin-set override (SEO
 * admin page, /admin-ifa/seo) if one exists, else pagesConfig's default. */
export async function getStaticPageMetadata(
  pageKey: keyof typeof pagesConfig,
): Promise<{ title: string; description: string }> {
  const overrides = await getStaticPageSeoOverrides();
  const override = overrides[pageKey];
  const fallback = pagesConfig[pageKey].metadata;
  return {
    title: override?.title || fallback.title,
    description: override?.description || fallback.description,
  };
}
