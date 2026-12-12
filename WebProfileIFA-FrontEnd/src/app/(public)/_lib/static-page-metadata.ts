import { fetchTranslations } from "@/lib/content-i18n";
import { getStaticPageSeoOverrides } from "@/utils/api";
import { getT } from "@/i18n/server";
import { pagesConfig } from "../_config/pages";

/** Resolves a static page's title/description: an admin-set override (SEO
 * admin page, /admin-ifa/seo) if one exists, else pagesConfig's default. */
export async function getStaticPageMetadata(
  pageKey: keyof typeof pagesConfig,
): Promise<{ title: string; description: string }> {
  const { t, locale } = await getT();
  const overrides = await getStaticPageSeoOverrides();
  const override = overrides[pageKey];
  const translated = (await fetchTranslations("seo", locale))[pageKey];
  const fallback = pagesConfig[pageKey].metadata;
  return {
    title: translated?.title || override?.title || t(fallback.title),
    description: translated?.description || override?.description || t(fallback.description),
  };
}
