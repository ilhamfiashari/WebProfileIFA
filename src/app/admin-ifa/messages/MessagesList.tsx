"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Column, IconButton, Row, Text } from "@once-ui-system/core";

type Message = {
  id: string;
  name: string;
  email: string;
  message: string;
  createdAt: string;
};

export function MessagesList({ messages }: { messages: Message[] }) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);

  const handleDelete = async (message: Message) => {
    if (!window.confirm(`Delete message from ${message.name}?`)) return;
    setBusyId(message.id);
    try {
      const res = await fetch(`/api/admin/messages/${encodeURIComponent(message.id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error();
      router.refresh();
    } catch {
      window.alert("Failed to delete. Please try again.");
    } finally {
      setBusyId(null);
    }
  };

  if (messages.length === 0) {
    return <Text onBackground="neutral-weak">No messages yet.</Text>;
  }

  return (
    <Column gap="8" fillWidth>
      {messages.map((m) => (
        <Row
          key={m.id}
          fillWidth
          padding="16"
          radius="m"
          border="neutral-alpha-weak"
          gap="16"
          s={{ direction: "column" }}
        >
          <Column style={{ minWidth: 180 }} gap="2">
            <Text variant="label-strong-s">{m.name}</Text>
            <Text variant="body-default-xs" onBackground="neutral-weak">
              {m.email}
            </Text>
            <Text variant="body-default-xs" onBackground="neutral-weak">
              {new Date(m.createdAt).toLocaleString()}
            </Text>
          </Column>
          <Text variant="body-default-s" style={{ flex: 1 }}>
            {m.message}
          </Text>
          <IconButton
            icon="trash"
            tooltip="Delete"
            variant="tertiary"
            size="s"
            disabled={busyId === m.id}
            onClick={() => handleDelete(m)}
          />
        </Row>
      ))}
    </Column>
  );
}
