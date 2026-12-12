"use client";

import type { Locale } from "@/i18n/config";
import ErrorScreen from "./ErrorScreen";

export default function NotFoundScreen({ locale }: { locale?: Locale }) {
  return <ErrorScreen kind="notFound" initialLocale={locale} />;
}
