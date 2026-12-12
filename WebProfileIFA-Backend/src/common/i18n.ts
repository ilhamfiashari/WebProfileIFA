export const LOCALES = ['id', 'en'] as const;
export type Locale = (typeof LOCALES)[number];

export function normalizeLocale(value: unknown): Locale {
  return value === 'en' ? 'en' : 'id';
}

/** BCP-47 tag for Intl formatting. */
export function intlTag(locale: Locale): string {
  return locale === 'en' ? 'en-GB' : 'id-ID';
}

// Status / category values are stored in Indonesian (they are data and are
// compared against elsewhere); only their *display* is translated.
const STATUS_EN: Record<string, string> = {
  Menunggu: 'Pending',
  Disetujui: 'Approved',
  'Perlu Revisi': 'Needs revision',
  Berjalan: 'In progress',
  Selesai: 'Completed',
  Berhenti: 'Stopped',
  Baru: 'New',
  Ditinjau: 'Reviewed',
  Ditolak: 'Declined',
  Dibatalkan: 'Cancelled',
};

const CATEGORY_EN: Record<string, string> = {
  'Bab I - Pendahuluan': 'Chapter I - Introduction',
  'Bab II - Tinjauan Pustaka': 'Chapter II - Literature Review',
  'Bab III - Metodologi': 'Chapter III - Methodology',
  'Bab IV - Hasil dan Pembahasan': 'Chapter IV - Results and Discussion',
  'Bab V - Penutup': 'Chapter V - Conclusion',
};

const FEEDBACK_TYPE_EN: Record<string, string> = {
  'Saran Fitur': 'Feature suggestion',
  Bug: 'Bug',
};

export function statusLabel(status: string, locale: Locale): string {
  return locale === 'en' ? (STATUS_EN[status] ?? status) : status;
}

export function categoryLabel(category: string, locale: Locale): string {
  return locale === 'en' ? (CATEGORY_EN[category] ?? category) : category;
}

export function feedbackTypeLabel(type: string, locale: Locale): string {
  return locale === 'en' ? (FEEDBACK_TYPE_EN[type] ?? type) : type;
}

export function formatDayLabel(dateKey: string, locale: Locale): string {
  return new Intl.DateTimeFormat(intlTag(locale), {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${dateKey}T00:00:00.000Z`));
}

export function formatDateTimeWib(value: Date, locale: Locale): string {
  return new Intl.DateTimeFormat(intlTag(locale), {
    dateStyle: 'full',
    timeStyle: 'short',
    timeZone: 'Asia/Jakarta',
  }).format(value);
}
