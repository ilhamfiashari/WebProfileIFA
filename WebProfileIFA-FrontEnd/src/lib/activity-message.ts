import type { TFunction } from "@/i18n/translate";
import { msg } from "@/i18n/translate";

// The supervision activity feed is written by the backend in Indonesian, with
// data spliced in ("Menambahkan dokumen Bab I - Pendahuluan - Draft"). Only the
// fixed frame is translated; the student's own notes and titles stay as typed.
const DOCUMENT_CATEGORIES = [
  msg("Bab I - Pendahuluan"),
  msg("Bab II - Tinjauan Pustaka"),
  msg("Bab III - Metodologi"),
  msg("Bab IV - Hasil dan Pembahasan"),
  msg("Bab V - Penutup"),
];

export function translateActivityMessage(t: TFunction, message: string): string {
  const notes = message.match(/^Mencatat progress: ([\s\S]+)$/);
  if (notes) return t("Mencatat progress: {notes}", { notes: notes[1] });

  const document = message.match(/^Menambahkan dokumen ([\s\S]+)$/);
  if (document) {
    const rest = document[1];
    const category = DOCUMENT_CATEGORIES.find(
      (item) => rest === item || rest.startsWith(`${item} - `),
    );
    if (category) {
      const title = rest.slice(category.length);
      return `${t("Menambahkan dokumen {category}", { category: t(category) })}${title}`;
    }
    return t("Menambahkan dokumen {category}", { category: rest });
  }
  return t(message);
}
