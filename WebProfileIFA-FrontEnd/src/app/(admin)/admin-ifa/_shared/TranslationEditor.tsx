"use client";

import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";
import TextArea from "@/components/form/input/TextArea";
import Alert from "@/components/ui/alert/Alert";
import Button from "@/components/ui/button/Button";
import { useT } from "@/i18n/client";
import { msg } from "@/i18n/translate";
import { TRANSLATABLE_FIELDS } from "@/lib/content-i18n";
import { useCallback, useEffect, useState } from "react";
import { RichTextEditor } from "./RichTextEditor";

const LANGUAGES = [
  { code: "en", label: msg("English") },
  { code: "id", label: msg("Bahasa Indonesia") },
] as const;

type LanguageCode = (typeof LANGUAGES)[number]["code"];

/**
 * Lets the admin write another-language version of a record next to the
 * original. Whatever is left empty falls back to the original text on the
 * public site, so a partial translation is fine.
 */
export function TranslationEditor({
  entity,
  id,
  wide = false,
}: {
  entity: string;
  id: string;
  /** Fill the available width instead of the narrow form width. */
  wide?: boolean;
}) {
  const t = useT();
  const fields = TRANSLATABLE_FIELDS[entity] ?? [];
  const [language, setLanguage] = useState<LanguageCode>("en");
  const [values, setValues] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  // Bumped after each load so the rich editor remounts with the new content.
  const [version, setVersion] = useState(0);

  const url = `/api/admin/translations/${encodeURIComponent(entity)}/${encodeURIComponent(id)}?locale=${language}`;

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    setSaved(false);
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error();
      const data = (await res.json()) as { fields?: Record<string, string> };
      setValues(data.fields ?? {});
      setVersion((v) => v + 1);
    } catch {
      setError(t("Could not load the translation."));
    } finally {
      setLoading(false);
    }
  }, [url, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const save = async () => {
    setSaving(true);
    setError("");
    setSaved(false);
    try {
      const res = await fetch(url, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fields: values }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(t(data?.message || "Failed to save"));
      }
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Failed to save"));
    } finally {
      setSaving(false);
    }
  };

  if (fields.length === 0) return null;

  return (
    <section
      // Pressing Enter in a field must never submit a form this sits inside.
      onKeyDown={(event) => {
        if (event.key === "Enter" && (event.target as HTMLElement).tagName === "INPUT") {
          event.preventDefault();
        }
      }}
      className={`flex w-full flex-col gap-5 rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/3 ${wide ? "" : "max-w-2xl"}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-gray-800 dark:text-white/90">
            {t("Translation")}
          </h2>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            {t(
              "Visitors who pick this language see these texts. Anything left empty shows the original.",
            )}
          </p>
        </div>
        <div
          role="group"
          aria-label={t("Language")}
          className="inline-flex rounded-lg border border-gray-300 p-0.5 dark:border-gray-700"
        >
          {LANGUAGES.map((item) => (
            <button
              key={item.code}
              type="button"
              onClick={() => setLanguage(item.code)}
              aria-pressed={language === item.code}
              className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                language === item.code
                  ? "bg-brand-500 text-white"
                  : "text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
              }`}
            >
              {t(item.label)}
            </button>
          ))}
        </div>
      </div>

      {error && <Alert variant="error" title={t("Error")} message={error} />}
      {saved && (
        <Alert variant="success" title={t("Saved")} message={t("The translation was saved.")} />
      )}

      {loading ? (
        <p className="text-sm text-gray-500">{t("Loading…")}</p>
      ) : (
        fields.map((field) => {
          const inputId = `tr-${entity}-${field.key}`;
          return (
            <div key={`${language}-${field.key}-${version}`}>
              <Label htmlFor={inputId}>{t(field.label)}</Label>
              {field.kind === "text" && (
                <Input
                  id={inputId}
                  value={values[field.key] ?? ""}
                  onChange={(e) => setValues((v) => ({ ...v, [field.key]: e.target.value }))}
                />
              )}
              {field.kind === "textarea" && (
                <TextArea
                  id={inputId}
                  rows={4}
                  value={values[field.key] ?? ""}
                  onChange={(value) => setValues((v) => ({ ...v, [field.key]: value }))}
                  hint={field.hint}
                />
              )}
              {field.kind === "rich" && (
                <RichTextEditor
                  id={inputId}
                  value={values[field.key] ?? ""}
                  onChange={(markdown) => setValues((v) => ({ ...v, [field.key]: markdown }))}
                />
              )}
            </div>
          );
        })
      )}

      <div>
        <Button type="button" size="sm" loading={saving} onClick={save} disabled={loading}>
          {t("Save translation")}
        </Button>
      </div>
    </section>
  );
}
