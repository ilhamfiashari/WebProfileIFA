import { getT } from "@/i18n/server";
import {
  type AboutContent,
  type AboutLocale,
  defaultAboutContent,
  mergeAboutContent,
} from "@/lib/about-content";
import { getAboutPage } from "@/lib/adminApi";
import { getAdminToken, requireAdminUser } from "@/lib/adminAuth";
import Link from "next/link";
import { AboutPageForm } from "./AboutPageForm";

export default async function AdminAboutPage() {
  const { t } = await getT();
  await requireAdminUser();
  const token = await getAdminToken();
  const overrides = token ? await getAboutPage(token) : { id: {}, en: {} };

  const locales: AboutLocale[] = ["id", "en"];
  const defaults = {} as Record<AboutLocale, AboutContent>;
  const initial = {} as Record<AboutLocale, AboutContent>;
  for (const locale of locales) {
    defaults[locale] = defaultAboutContent(locale);
    initial[locale] = mergeAboutContent(defaults[locale], overrides[locale]);
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-title-sm font-bold text-gray-800 dark:text-white/90">
            {t("About me")}
          </h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            {t(
              "Atur teks halaman Tentang Saya. Urutan bagian di sini sama dengan urutan di halaman publik.",
            )}
          </p>
        </div>
        <Link
          href="/about"
          target="_blank"
          className="text-sm font-medium text-brand-500 hover:underline"
        >
          {t("Lihat halaman →")}
        </Link>
      </div>
      <AboutPageForm
        defaults={defaults}
        initial={initial}
        initialStegoEnabled={overrides.stegoEnabled !== false}
      />
    </div>
  );
}
