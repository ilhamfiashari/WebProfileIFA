"use client";

import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";
import TextArea from "@/components/form/input/TextArea";
import Switch from "@/components/form/switch/Switch";
import Alert from "@/components/ui/alert/Alert";
import Badge from "@/components/ui/badge/Badge";
import Button from "@/components/ui/button/Button";
import { useT } from "@/i18n/client";
import { msg } from "@/i18n/translate";
import type { AdminQualityChatSettings } from "@/lib/adminApi";
import { Bot, Check, Flame, Sparkles, Zap } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

const DEFAULT_TEMPERATURE = 0.3;
const DEFAULT_TOP_P = 0.9;
const DEFAULT_MAX_OUTPUT_TOKENS = 1024;

type ProviderId = "gemini" | "claude" | "chatgpt" | "groq";
const AVAILABLE_PROVIDER_IDS: readonly ProviderId[] = ["gemini", "groq"];

// Gemini and Groq actually generate answers; Claude/ChatGPT are shown so
// the picker reads as a real lineup rather than a single hardcoded option,
// but they're inert until a real integration exists for them.
const PROVIDERS: {
  id: ProviderId;
  name: string;
  description: string;
  features: string[];
  icon: React.ElementType;
  iconClassName: string;
  available: boolean;
}[] = [
  {
    id: "gemini",
    name: msg("Google Gemini"),
    description: msg(
      "Model dari Google dengan performa tinggi dan pemahaman konteks yang baik.",
    ),
    features: [
      msg("Pemahaman konteks akademik yang baik"),
      msg("Cocok untuk dokumen penjaminan mutu"),
      msg("Respons cepat"),
    ],
    icon: Sparkles,
    iconClassName: "bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400",
    available: true,
  },
  {
    id: "groq",
    name: msg("Groq"),
    description: msg("Inferensi super cepat dari Groq, menjalankan model open-source seperti Llama."),
    features: [
      msg("Inferensi sangat cepat (ratusan token/detik)"),
      msg("Menjalankan model open-source (Llama, Mixtral, Gemma)"),
      msg("Tier gratis yang besar"),
    ],
    icon: Zap,
    iconClassName:
      "bg-blue-light-50 text-blue-light-600 dark:bg-blue-light-500/15 dark:text-blue-light-400",
    available: true,
  },
  {
    id: "claude",
    name: msg("Claude"),
    description: msg("Model dari Anthropic dengan penalaran kontekstual yang kuat."),
    features: [msg("Penalaran kontekstual yang kuat"), msg("Format jawaban rapi dan terstruktur")],
    icon: Flame,
    iconClassName: "bg-warning-50 text-warning-600 dark:bg-warning-500/15 dark:text-warning-400",
    available: false,
  },
  {
    id: "chatgpt",
    name: msg("ChatGPT"),
    description: msg("Model serbaguna dari OpenAI untuk berbagai kebutuhan."),
    features: [msg("Dukungan luas untuk berbagai topik"), msg("Ekosistem plugin yang matang")],
    icon: Bot,
    iconClassName: "bg-success-50 text-success-600 dark:bg-success-500/15 dark:text-success-400",
    available: false,
  },
];

function RangeField({
  id,
  label,
  hint,
  value,
  onChange,
  min,
  max,
  step,
}: {
  id: string;
  label: string;
  hint: string;
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step: number;
}) {
  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={id}>{label}</Label>
        <span className="rounded-md bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-700 dark:bg-white/5 dark:text-gray-300">
          {value}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="h-2 w-full cursor-pointer accent-brand-500"
      />
      <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{hint}</p>
    </div>
  );
}

function isSelectableProvider(id: ProviderId): boolean {
  return (AVAILABLE_PROVIDER_IDS as readonly string[]).includes(id);
}

export function ChatbotMutuSettingsPanel({
  initial,
}: { initial: AdminQualityChatSettings | null }) {
  const t = useT();
  const router = useRouter();
  const [enabled, setEnabled] = useState(initial?.enabled ?? false);
  const [provider, setProvider] = useState<ProviderId>(
    initial?.provider === "groq" ? "groq" : "gemini",
  );
  const [model, setModel] = useState(initial?.model ?? "");
  const [apiKey, setApiKey] = useState("");
  const [groqApiKey, setGroqApiKey] = useState("");
  const [systemPrompt, setSystemPrompt] = useState(initial?.systemPrompt ?? "");
  const [dailyLimit, setDailyLimit] = useState(String(initial?.dailyQuestionLimit ?? 20));
  const [temperature, setTemperature] = useState(initial?.temperature ?? DEFAULT_TEMPERATURE);
  const [topP, setTopP] = useState(initial?.topP ?? DEFAULT_TOP_P);
  const [maxOutputTokens, setMaxOutputTokens] = useState(
    initial?.maxOutputTokens ?? DEFAULT_MAX_OUTPUT_TOKENS,
  );
  const [hasApiKey, setHasApiKey] = useState(initial?.hasApiKey ?? false);
  const [hasGroqApiKey, setHasGroqApiKey] = useState(initial?.hasGroqApiKey ?? false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [savedFlash, setSavedFlash] = useState(false);
  const [resetFlash, setResetFlash] = useState(false);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setSavedFlash(false);
    setResetFlash(false);
    try {
      const res = await fetch("/api/admin/quality-chatbot/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enabled,
          provider,
          model: model || undefined,
          ...(apiKey ? { apiKey } : {}),
          ...(groqApiKey ? { groqApiKey } : {}),
          systemPrompt,
          dailyQuestionLimit: Number(dailyLimit) || 20,
          temperature,
          topP,
          maxOutputTokens,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        const message = Array.isArray(data?.message) ? data.message.join(". ") : data?.message;
        throw new Error(t(message || "Pengaturan gagal disimpan."));
      }
      setHasApiKey(data.hasApiKey ?? hasApiKey);
      setHasGroqApiKey(data.hasGroqApiKey ?? hasGroqApiKey);
      setApiKey("");
      setGroqApiKey("");
      setSavedFlash(true);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("Pengaturan gagal disimpan."));
    } finally {
      setSaving(false);
    }
  };

  const resetToDefault = () => {
    setModel("");
    setSystemPrompt("");
    setTemperature(DEFAULT_TEMPERATURE);
    setTopP(DEFAULT_TOP_P);
    setMaxOutputTokens(DEFAULT_MAX_OUTPUT_TOKENS);
    setSavedFlash(false);
    setResetFlash(true);
  };

  return (
    <form onSubmit={save} className="flex flex-col gap-6">
      <div className="flex items-center justify-between rounded-lg border border-gray-200 p-3 dark:border-gray-800">
        <div>
          <p className="text-sm font-medium text-gray-800 dark:text-white/90">
            {t("Aktifkan Jawaban AI (Mode 2)")}
          </p>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            {t(
              "Kalau nonaktif atau API key belum diisi, chatbot tetap jalan dengan kutipan dokumen langsung (Mode 1).",
            )}
          </p>
        </div>
        <Switch key="mutu-chat-enabled" label="" defaultChecked={enabled} onChange={setEnabled} />
      </div>

      <div>
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="font-semibold text-gray-800 dark:text-white/90">{t("Model LLM")}</h3>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {t("Pilih model AI yang akan digunakan untuk menjawab pertanyaan.")}
            </p>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={resetToDefault}>
            {t("Reset ke Default")}
          </Button>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {PROVIDERS.map((item) => {
            const Icon = item.icon;
            const isActive = item.id === provider;
            const selectable = item.available && isSelectableProvider(item.id);
            return (
              // A <div>, not a <button> — the active card renders real
              // <input> fields inside it, and a <button> can't legally
              // contain interactive content.
              <div
                key={item.id}
                role="button"
                tabIndex={selectable ? 0 : -1}
                aria-disabled={!selectable}
                aria-pressed={isActive}
                onClick={() => selectable && setProvider(item.id)}
                onKeyDown={(event) => {
                  if (selectable && (event.key === "Enter" || event.key === " ")) {
                    event.preventDefault();
                    setProvider(item.id);
                  }
                }}
                className={`flex flex-col rounded-xl border p-4 text-left transition-colors ${
                  isActive
                    ? "border-brand-300 bg-brand-50/40 dark:border-brand-500/40 dark:bg-brand-500/5"
                    : "border-gray-200 opacity-70 dark:border-gray-800"
                } ${selectable ? "cursor-pointer hover:border-brand-300" : "cursor-not-allowed"}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${item.iconClassName}`}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  {item.available ? (
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                        isActive
                          ? "border-brand-500 bg-brand-500 text-white"
                          : "border-gray-300 dark:border-gray-600"
                      }`}
                      aria-hidden="true"
                    >
                      {isActive && <Check className="h-3 w-3" strokeWidth={3} />}
                    </span>
                  ) : (
                    <Badge size="sm" color="light">
                      {t("Segera hadir")}
                    </Badge>
                  )}
                </div>
                <p className="mt-3 text-sm font-semibold text-gray-800 dark:text-white/90">
                  {t(item.name)}
                </p>
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                  {t(item.description)}
                </p>
                <ul className="mt-3 flex flex-col gap-1.5">
                  {item.features.map((feature) => (
                    <li
                      key={feature}
                      className="flex items-center gap-1.5 text-xs text-gray-600 dark:text-gray-300"
                    >
                      <Check
                        className="h-3.5 w-3.5 shrink-0 text-success-500"
                        aria-hidden="true"
                      />
                      {t(feature)}
                    </li>
                  ))}
                </ul>
                {isActive && (
                  // Stop clicks on the inputs from re-triggering the
                  // card's own onClick (a no-op here since it's already
                  // active, but keeps the inputs from feeling like part
                  // of the button semantics).
                  <div
                    className="mt-4 flex flex-col gap-3 border-t border-brand-200 pt-3 dark:border-brand-500/20"
                    onClick={(event) => event.stopPropagation()}
                    onKeyDown={(event) => event.stopPropagation()}
                  >
                    <div>
                      <Label htmlFor="mutu-model">{t("Model (opsional)")}</Label>
                      <Input
                        id="mutu-model"
                        value={model}
                        onChange={(event) => setModel(event.target.value)}
                        placeholder={
                          item.id === "groq" ? "llama-3.3-70b-versatile" : "gemini-2.5-flash"
                        }
                      />
                    </div>
                    {item.id === "groq" && (
                      <div>
                        <Label htmlFor="mutu-groq-key">{t("Groq API Key")}</Label>
                        <Input
                          id="mutu-groq-key"
                          type="password"
                          value={groqApiKey}
                          onChange={(event) => setGroqApiKey(event.target.value)}
                          placeholder={
                            hasGroqApiKey
                              ? t("•••••••• (tersimpan, isi untuk mengganti)")
                              : t("Belum diisi")
                          }
                        />
                        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                          {t(
                            "Dibutuhkan untuk menjawab lewat Groq. API Key Gemini di bawah tetap dipakai untuk pencarian dokumen.",
                          )}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div>
        <h3 className="font-semibold text-gray-800 dark:text-white/90">
          {t("Parameter Jawaban")}
        </h3>
        <p className="text-xs text-gray-500 dark:text-gray-400">
          {t("Atur kreativitas dan panjang jawaban yang dihasilkan.")}
        </p>
        <div className="mt-3 grid gap-4 sm:grid-cols-3">
          <RangeField
            id="mutu-temperature"
            label={t("Kreativitas (Temperature)")}
            hint={t("Nilai rendah untuk jawaban yang lebih fokus dan akurat.")}
            value={temperature}
            onChange={setTemperature}
            min={0}
            max={1}
            step={0.1}
          />
          <RangeField
            id="mutu-top-p"
            label={t("Top P")}
            hint={t("Kontrol keragaman jawaban.")}
            value={topP}
            onChange={setTopP}
            min={0}
            max={1}
            step={0.05}
          />
          <RangeField
            id="mutu-max-tokens"
            label={t("Maksimal Token Jawaban")}
            hint={t("Batas panjang jawaban, dalam token.")}
            value={maxOutputTokens}
            onChange={setMaxOutputTokens}
            min={256}
            max={4096}
            step={256}
          />
        </div>
      </div>

      <div>
        <Label htmlFor="mutu-apiKey">{t("Gemini API Key")}</Label>
        <Input
          id="mutu-apiKey"
          type="password"
          value={apiKey}
          onChange={(event) => setApiKey(event.target.value)}
          placeholder={
            hasApiKey ? t("•••••••• (tersimpan, isi untuk mengganti)") : t("Belum diisi")
          }
        />
        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
          {t(
            "Dipakai untuk pencarian dokumen (embeddings) — selalu dibutuhkan apa pun provider jawaban yang dipilih.",
          )}
        </p>
      </div>

      <div>
        <Label htmlFor="mutu-systemPrompt">{t("Instruksi Sistem")}</Label>
        <TextArea
          rows={5}
          value={systemPrompt}
          onChange={setSystemPrompt}
          hint={t("Kosongkan untuk memakai instruksi bawaan.")}
        />
      </div>

      <div className="max-w-xs">
        <Label htmlFor="mutu-dailyLimit">{t("Batas pertanyaan per hari")}</Label>
        <Input
          id="mutu-dailyLimit"
          type="number"
          min="1"
          max="500"
          value={dailyLimit}
          onChange={(event) => setDailyLimit(event.target.value)}
        />
      </div>

      {error && <Alert variant="error" title={t("Gagal menyimpan")} message={error} />}
      {savedFlash && !error && (
        <Alert
          variant="success"
          title={t("Tersimpan")}
          message={t("Pengaturan chatbot diperbarui.")}
        />
      )}
      {resetFlash && !savedFlash && !error && (
        <Alert
          variant="info"
          title={t("Reset ke Default")}
          message={t(
            "Pengaturan dikembalikan ke nilai bawaan. Klik Simpan Pengaturan untuk menerapkan.",
          )}
        />
      )}

      <div>
        <Button type="submit" size="sm" loading={saving}>
          {t("Simpan Pengaturan")}
        </Button>
      </div>
    </form>
  );
}
