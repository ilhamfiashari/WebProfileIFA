import Badge from "@/components/ui/badge/Badge";
import { getT } from "@/i18n/server";
import { getQualityChatSettings, listQualityDocuments } from "@/lib/adminApi";
import { getAdminToken } from "@/lib/adminAuth";
import { Bot } from "lucide-react";
import { ChatbotMutuTabs } from "./ChatbotMutuTabs";

export default async function ChatbotPenjaminanMutuPage() {
  const { t } = await getT();
  const token = await getAdminToken();

  const [documents, settings] = await Promise.all([
    listQualityDocuments(token!),
    getQualityChatSettings(token!),
  ]);
  const active = settings?.enabled && settings.hasApiKey;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400">
            <Bot className="h-6 w-6" />
          </span>
          <div>
            <h1 className="text-title-sm font-bold text-gray-800 dark:text-white/90">
              {t("Chatbot Penjaminan Mutu")}
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-gray-500 dark:text-gray-400">
              {t(
                "Asisten AI khusus penjaminan mutu. Dapat membantu menjawab pertanyaan, memberikan referensi dokumen, dan panduan terkait standar mutu pendidikan.",
              )}
            </p>
          </div>
        </div>
        <Badge size="sm" color={active ? "success" : "warning"}>
          {active ? t("Mode AI aktif") : t("Mode kutipan dokumen")}
        </Badge>
      </div>

      <ChatbotMutuTabs documents={documents} settings={settings} />
    </div>
  );
}
