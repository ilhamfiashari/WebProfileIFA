import { getT } from "@/i18n/server";
import { listMessages } from "@/lib/adminApi";
import { getAdminToken } from "@/lib/adminAuth";
import { MessagesList } from "./MessagesList";

export default async function AdminMessagesPage() {
  const { t } = await getT();
  const token = await getAdminToken();
  const messages = await listMessages(token!);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-title-sm font-bold text-gray-800 dark:text-white/90">{t("Messages")}</h1>
      <MessagesList messages={messages} />
    </div>
  );
}
