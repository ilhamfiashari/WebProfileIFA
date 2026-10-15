"use client";

import type { Locale } from "@/i18n/config";
import ErrorScreen from "./ErrorScreen";

export default function MaintenanceScreen({
  locale,
  message,
  endAt,
}: {
  locale?: Locale;
  message?: string;
  endAt?: string | null;
}) {
  return (
    <ErrorScreen kind="maintenance" initialLocale={locale} description={message} endAt={endAt} />
  );
}
