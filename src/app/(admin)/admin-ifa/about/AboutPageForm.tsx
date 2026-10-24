"use client";

import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";
import TextArea from "@/components/form/input/TextArea";
import Alert from "@/components/ui/alert/Alert";
import Button from "@/components/ui/button/Button";
import { useT } from "@/i18n/client";
import {
  ABOUT_TOPIC_IMAGES,
  type AboutContent,
  type AboutEducationItem,
  type AboutLocale,
  type AboutTextKey,
  type AboutTopic,
  diffAboutContent,
} from "@/lib/about-content";
import { useState } from "react";

const MAX_EDUCATION_ITEMS = 10;
const MAX_TOPICS = 12;

const LOCALE_LABEL: Record<AboutLocale, string> = { id: "Bahasa Indonesia", en: "English" };

const clone = (content: AboutContent): AboutContent => ({
  ...content,
  educationHistory: content.educationHistory.map((item) => ({ ...item })),
  topics: content.topics.map((topic) => ({ ...topic })),
});

const selectClass =
  "h-11 w-full rounded-lg border border-gray-300 bg-transparent px-4 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";

function Card({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/3">
      <div>
        <p className="text-sm font-medium text-gray-800 dark:text-white/90">{title}</p>
        {hint && <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

function ListControls({
  index,
  count,
  onMove,
  onRemove,
}: {
  index: number;
  count: number;
  onMove: (from: number, to: number) => void;
  onRemove: (index: number) => void;
}) {
  const t = useT();
  const button =
    "rounded-md px-2 py-1 text-xs font-medium text-gray-600 ring-1 ring-inset ring-gray-300 hover:bg-gray-50 disabled:opacity-40 dark:text-gray-300 dark:ring-gray-700 dark:hover:bg-white/5";
  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        className={button}
        disabled={index === 0}
        onClick={() => onMove(index, index - 1)}
        aria-label={t("Naikkan")}
      >
        ↑
      </button>
      <button
        type="button"
        className={button}
        disabled={index === count - 1}
        onClick={() => onMove(index, index + 1)}
        aria-label={t("Turunkan")}
      >
        ↓
      </button>
      <button
        type="button"
        className={`${button} text-error-600 dark:text-error-400`}
        onClick={() => onRemove(index)}
      >
        {t("Hapus")}
      </button>
    </div>
  );
}

export function AboutPageForm({
  defaults,
  initial,
}: {
  defaults: Record<AboutLocale, AboutContent>;
  initial: Record<AboutLocale, AboutContent>;
}) {
  const t = useT();
  const [locale, setLocale] = useState<AboutLocale>("id");
  const [content, setContent] = useState<Record<AboutLocale, AboutContent>>({
    id: clone(initial.id),
    en: clone(initial.en),
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  const current = content[locale];
  const update = (patch: Partial<AboutContent>) =>
    setContent((all) => ({ ...all, [locale]: { ...all[locale], ...patch } }));
  const setText = (key: AboutTextKey, value: string) => update({ [key]: value });

  const text = (key: AboutTextKey, label: string, options?: { long?: boolean; hint?: string }) => (
    <div>
      <Label htmlFor={`about-${key}`}>{label}</Label>
      {options?.long ? (
        <TextArea
          id={`about-${key}`}
          rows={3}
          value={current[key]}
          onChange={(value) => setText(key, value)}
        />
      ) : (
        <Input
          id={`about-${key}`}
          value={current[key]}
          onChange={(event) => setText(key, event.target.value)}
        />
      )}
      {options?.hint && (
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{options.hint}</p>
      )}
    </div>
  );

  const move = <T,>(list: T[], from: number, to: number): T[] => {
    const next = [...list];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    return next;
  };

  const setEducation = (index: number, patch: Partial<AboutEducationItem>) =>
    update({
      educationHistory: current.educationHistory.map((item, i) =>
        i === index ? { ...item, ...patch } : item,
      ),
    });
  const setTopic = (index: number, patch: Partial<AboutTopic>) =>
    update({
      topics: current.topics.map((topic, i) => (i === index ? { ...topic, ...patch } : topic)),
    });

  const save = async () => {
    setSaving(true);
    setError("");
    setSaved(false);
    try {
      const body = {
        id: diffAboutContent(defaults.id, content.id),
        en: diffAboutContent(defaults.en, content.en),
      };
      const res = await fetch("/api/admin/site-settings/about-page", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        const message = Array.isArray(data?.message) ? data.message[0] : data?.message;
        throw new Error(t(message || "Gagal menyimpan pengaturan."));
      }
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("Gagal menyimpan pengaturan."));
    } finally {
      setSaving(false);
    }
  };

  const resetLanguage = () => {
    if (!window.confirm(t("Kembalikan semua teks bahasa ini ke teks bawaan?"))) return;
    setContent((all) => ({ ...all, [locale]: clone(defaults[locale]) }));
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label={t("Bahasa")}
          className="inline-flex rounded-lg border border-gray-200 p-1 dark:border-gray-800"
        >
          {(["id", "en"] as const).map((code) => (
            <button
              key={code}
              type="button"
              role="tab"
              aria-selected={locale === code}
              onClick={() => setLocale(code)}
              className={`rounded-md px-4 py-2 text-sm font-medium ${
                locale === code
                  ? "bg-brand-500 text-white"
                  : "text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-white/5"
              }`}
            >
              {LOCALE_LABEL[code]}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3">
          {saved && (
            <span className="text-xs font-medium text-success-500">{t("Tersimpan ✓")}</span>
          )}
          <Button size="sm" variant="outline" onClick={resetLanguage}>
            {t("Kembalikan ke teks bawaan")}
          </Button>
          <Button size="sm" loading={saving} onClick={save}>
            {t("Simpan Pengaturan")}
          </Button>
        </div>
      </div>

      {error && <Alert variant="error" title={t("Gagal menyimpan")} message={error} />}

      <p className="text-sm text-gray-500 dark:text-gray-400">
        {t(
          "Teks diedit per bahasa, tetapi tombol Simpan menyimpan kedua bahasa sekaligus. Bagian yang tidak diubah tetap memakai teks bawaan.",
        )}
      </p>

      <Card
        title={t("Bagian utama (hero)")}
        hint={t("Pernyataan di samping logo IFA dan simulasi penerbangan.")}
      >
        {text("heroLead", t("Kalimat utama"), { long: true })}
        {text("heroAccent", t("Kalimat sorot (berwarna biru)"))}
        {text("profile", t("Teks tombol"))}
      </Card>

      <Card title={t("Kartu pendidikan")} hint={t("Kartu pertama di bawah bagian utama.")}>
        {text("education", t("Judul kartu"))}
        <div className="flex flex-col gap-3">
          {current.educationHistory.map((item, index) => (
            <div
              // biome-ignore lint/suspicious/noArrayIndexKey: rows are reordered by index and have no stable id
              key={index}
              className="flex flex-col gap-3 rounded-xl border border-gray-200 p-4 dark:border-gray-800"
            >
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                  {t("Pendidikan {n}", { n: index + 1 })}
                </p>
                <ListControls
                  index={index}
                  count={current.educationHistory.length}
                  onMove={(from, to) =>
                    update({ educationHistory: move(current.educationHistory, from, to) })
                  }
                  onRemove={(i) =>
                    update({ educationHistory: current.educationHistory.filter((_, k) => k !== i) })
                  }
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-4">
                <div>
                  <Label htmlFor={`edu-degree-${index}`}>{t("Jenjang")}</Label>
                  <Input
                    id={`edu-degree-${index}`}
                    value={item.degree}
                    onChange={(e) => setEducation(index, { degree: e.target.value })}
                  />
                </div>
                <div className="sm:col-span-3">
                  <Label htmlFor={`edu-institution-${index}`}>{t("Institusi")}</Label>
                  <Input
                    id={`edu-institution-${index}`}
                    value={item.institution}
                    onChange={(e) => setEducation(index, { institution: e.target.value })}
                  />
                </div>
                <div className="sm:col-span-3">
                  <Label htmlFor={`edu-field-${index}`}>{t("Program studi")}</Label>
                  <Input
                    id={`edu-field-${index}`}
                    value={item.field}
                    onChange={(e) => setEducation(index, { field: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor={`edu-years-${index}`}>{t("Tahun")}</Label>
                  <Input
                    id={`edu-years-${index}`}
                    value={item.years}
                    onChange={(e) => setEducation(index, { years: e.target.value })}
                  />
                </div>
              </div>
            </div>
          ))}
          <div>
            <Button
              size="sm"
              variant="outline"
              disabled={current.educationHistory.length >= MAX_EDUCATION_ITEMS}
              onClick={() =>
                update({
                  educationHistory: [
                    ...current.educationHistory,
                    { degree: "", institution: "", field: "", years: "" },
                  ],
                })
              }
            >
              {t("+ Tambah pendidikan")}
            </Button>
          </div>
        </div>
        {text("contact", t("Teks tautan di bawah kartu"))}
      </Card>

      <Card
        title={t("Fokus riset dan riset yang dikembangkan")}
        hint={t(
          'Daftar topik yang sama tampil dua kali: sebagai kartu "Fokus riset" (judul saja) dan di bagian "Riset yang dikembangkan" (judul, keterangan, dan gambar).',
        )}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          {text("research", t("Judul kartu fokus riset"))}
          {text("all", t('Teks tautan "lihat semua"'))}
          {text("developed", t("Judul bagian riset yang dikembangkan"))}
          {text("details", t("Teks tautan detail"))}
        </div>
        <div className="flex flex-col gap-3">
          {current.topics.map((topic, index) => (
            <div
              // biome-ignore lint/suspicious/noArrayIndexKey: rows are reordered by index and have no stable id
              key={index}
              className="flex flex-col gap-3 rounded-xl border border-gray-200 p-4 dark:border-gray-800"
            >
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                  {t("Topik {n}", { n: index + 1 })}
                </p>
                <ListControls
                  index={index}
                  count={current.topics.length}
                  onMove={(from, to) => update({ topics: move(current.topics, from, to) })}
                  onRemove={(i) => update({ topics: current.topics.filter((_, k) => k !== i) })}
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
                <div className="flex flex-col gap-3">
                  <div>
                    <Label htmlFor={`topic-title-${index}`}>{t("Judul topik")}</Label>
                    <Input
                      id={`topic-title-${index}`}
                      value={topic.title}
                      onChange={(e) => setTopic(index, { title: e.target.value })}
                    />
                  </div>
                  <div>
                    <Label htmlFor={`topic-detail-${index}`}>{t("Keterangan")}</Label>
                    <TextArea
                      id={`topic-detail-${index}`}
                      rows={2}
                      value={topic.detail}
                      onChange={(value) => setTopic(index, { detail: value })}
                    />
                  </div>
                  <div>
                    <Label htmlFor={`topic-image-${index}`}>{t("Gambar")}</Label>
                    <select
                      id={`topic-image-${index}`}
                      value={topic.image}
                      onChange={(e) => setTopic(index, { image: e.target.value })}
                      className={selectClass}
                    >
                      {!(ABOUT_TOPIC_IMAGES as readonly string[]).includes(topic.image) && (
                        <option value={topic.image}>{topic.image}</option>
                      )}
                      {ABOUT_TOPIC_IMAGES.map((slug) => (
                        <option key={slug} value={slug}>
                          {slug}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <img
                  src={`/images/courses/${topic.image}.webp`}
                  alt=""
                  width={112}
                  height={112}
                  className="size-28 rounded-lg object-cover"
                />
              </div>
            </div>
          ))}
          <div>
            <Button
              size="sm"
              variant="outline"
              disabled={current.topics.length >= MAX_TOPICS}
              onClick={() =>
                update({
                  topics: [
                    ...current.topics,
                    { title: "", detail: "", image: ABOUT_TOPIC_IMAGES[0] },
                  ],
                })
              }
            >
              {t("+ Tambah topik")}
            </Button>
          </div>
        </div>
      </Card>

      <Card
        title={t("Tulisan, kolaborasi, dan keahlian")}
        hint={t("Bagian terakhir di halaman: tiga kartu tautan.")}
      >
        {text("collaboration", t("Judul bagian"))}
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="flex flex-col gap-3">
            {text("writing", t("Kartu 1: judul"))}
            {text("writingDetail", t("Kartu 1: keterangan"), { long: true })}
          </div>
          <div className="flex flex-col gap-3">
            {text("projects", t("Kartu 2: judul"))}
            {text("projectsDetail", t("Kartu 2: keterangan"), { long: true })}
          </div>
          <div className="flex flex-col gap-3">
            {text("expertise", t("Kartu 3: judul"))}
            {text("expertiseDetail", t("Kartu 3: keterangan"), { long: true })}
          </div>
        </div>
      </Card>

      <div className="flex items-center gap-3">
        <Button size="sm" loading={saving} onClick={save}>
          {t("Simpan Pengaturan")}
        </Button>
        {saved && <span className="text-xs font-medium text-success-500">{t("Tersimpan ✓")}</span>}
      </div>
    </div>
  );
}
