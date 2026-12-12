import { AdminPageHeader } from "@/app/(admin)/admin-ifa/_shared/AdminPageHeader";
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
      <AdminPageHeader title={<>{t("Messages")}</>} />
      <MessagesList messages={messages} />
    </div>
  );
}
