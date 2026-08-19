import { getAdminToken } from "@/lib/adminAuth";
import { listMessages } from "@/lib/adminApi";
import { MessagesList } from "./MessagesList";

export default async function AdminMessagesPage() {
  const token = await getAdminToken();
  const messages = await listMessages(token!);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-title-sm font-bold text-gray-800 dark:text-white/90">Messages</h1>
      <MessagesList messages={messages} />
    </div>
  );
}
