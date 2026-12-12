"use client";

import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";
import TextArea from "@/components/form/input/TextArea";
import Switch from "@/components/form/switch/Switch";
import Alert from "@/components/ui/alert/Alert";
import Button from "@/components/ui/button/Button";
import { useT } from "@/i18n/client";
import type { AdminPerwalianChatSettings } from "@/lib/adminApi";
import { useRouter } from "next/navigation";
import { useState } from "react";

const INPUT_CLASS =
  "h-11 rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-800 focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";

export function PerwalianSettingsPanel({
  initial,
}: { initial: AdminPerwalianChatSettings | null }) {
  const t = useT();
  const router = useRouter();
  const [enabled, setEnabled] = useState(initial?.enabled ?? false);
  const [provider, setProvider] = useState(initial?.provider ?? "");
  const [model, setModel] = useState(initial?.model ?? "");
  const [apiKey, setApiKey] = useState("");
  const [systemPrompt, setSystemPrompt] = useState(initial?.systemPrompt ?? "");
  const [dailyLimit, setDailyLimit] = useState(String(initial?.dailyQuestionLimit ?? 20));
  const [hasApiKey, setHasApiKey] = useState(initial?.hasApiKey ?? false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [savedFlash, setSavedFlash] = useState(false);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setSavedFlash(false);
    try {
      const res = await fetch("/api/admin/perwalian-chatbot/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enabled,
          provider: provider || undefined,
          model: model || undefined,
          ...(apiKey ? { apiKey } : {}),
          systemPrompt,
          dailyQuestionLimit: Number(dailyLimit) || 20,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        const message = Array.isArray(data?.message) ? data.message.join(". ") : data?.message;
        throw new Error(t(message || "Pengaturan gagal disimpan."));
      }
      setHasApiKey(data.hasApiKey ?? hasApiKey);
      setApiKey("");
      setSavedFlash(true);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("Pengaturan gagal disimpan."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="flex flex-col gap-4">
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
        <Switch key="chat-enabled" label="" defaultChecked={enabled} onChange={setEnabled} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="provider">{t("Penyedia LLM")}</Label>
          <select
            id="provider"
            value={provider}
            onChange={(event) => setProvider(event.target.value)}
            className={`w-full ${INPUT_CLASS}`}
          >
            <option value="">{t("Belum dipilih")}</option>
            <option value="gemini">{t("Google Gemini")}</option>
          </select>
        </div>
        <div>
          <Label htmlFor="model">{t("Model (opsional)")}</Label>
          <Input
            id="model"
            value={model}
            onChange={(event) => setModel(event.target.value)}
            placeholder="gemini-flash-latest"
          />
        </div>
      </div>

      <div>
        <Label htmlFor="apiKey">{t("API Key")}</Label>
        <Input
          id="apiKey"
          type="password"
          value={apiKey}
          onChange={(event) => setApiKey(event.target.value)}
          placeholder={
            hasApiKey ? t("•••••••• (tersimpan, isi untuk mengganti)") : t("Belum diisi")
          }
        />
        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
          {t("Disimpan terenkripsi. Kosongkan kolom ini untuk memakai key yang sudah tersimpan.")}
        </p>
      </div>

      <div>
        <Label htmlFor="systemPrompt">{t("Instruksi Sistem")}</Label>
        <TextArea
          rows={5}
          value={systemPrompt}
          onChange={setSystemPrompt}
          hint={t("Kosongkan untuk memakai instruksi bawaan.")}
        />
      </div>

      <div className="max-w-xs">
        <Label htmlFor="dailyLimit">{t("Batas pertanyaan per mahasiswa / hari")}</Label>
        <Input
          id="dailyLimit"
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

      <div>
        <Button type="submit" size="sm" loading={saving}>
          {t("Simpan Pengaturan")}
        </Button>
      </div>
    </form>
  );
}
