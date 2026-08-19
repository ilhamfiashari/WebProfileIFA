import { Column, Heading } from "@once-ui-system/core";
import { getAdminToken } from "@/lib/adminAuth";
import { listMessages } from "@/lib/adminApi";
import { MessagesList } from "./MessagesList";

export default async function AdminMessagesPage() {
  const token = await getAdminToken();
  const messages = await listMessages(token!);

  return (
    <Column fillWidth gap="24">
      <Heading variant="heading-strong-xl">Messages</Heading>
      <MessagesList messages={messages} />
    </Column>
  );
}
