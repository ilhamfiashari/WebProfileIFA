"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { IconButton, Row, StatusIndicator, Table, Text } from "@once-ui-system/core";

type Item = {
  id: string;
  slug: string;
  title: string;
  published: boolean;
  updatedAt: string;
};

export function ContentTable({ kind, items }: { kind: "posts" | "projects"; items: Item[] }) {
  const router = useRouter();
  const [busySlug, setBusySlug] = useState<string | null>(null);

  const handleDelete = async (item: Item) => {
    if (!window.confirm(`Delete "${item.title}"? This cannot be undone.`)) return;
    setBusySlug(item.slug);
    try {
      const res = await fetch(`/api/admin/${kind}/${encodeURIComponent(item.slug)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error();
      router.refresh();
    } catch {
      window.alert("Failed to delete. Please try again.");
    } finally {
      setBusySlug(null);
    }
  };

  if (items.length === 0) {
    return (
      <Text onBackground="neutral-weak">
        Nothing here yet — click &quot;New&quot; to create the first one.
      </Text>
    );
  }

  return (
    <Table
      fillWidth
      data={{
        headers: [
          { key: "title", content: "Title" },
          { key: "status", content: "Status" },
          { key: "updated", content: "Updated" },
          { key: "actions", content: "" },
        ],
        rows: items.map((item) => [
          <Text key="title" variant="label-default-s">
            {item.title}
          </Text>,
          <Row key="status" gap="8" vertical="center">
            <StatusIndicator size="s" color={item.published ? "green" : "yellow"} />
            <Text variant="body-default-xs" onBackground="neutral-weak">
              {item.published ? "Published" : "Draft"}
            </Text>
          </Row>,
          <Text key="updated" variant="body-default-xs" onBackground="neutral-weak">
            {new Date(item.updatedAt).toLocaleDateString()}
          </Text>,
          <Row key="actions" gap="4" horizontal="end">
            <IconButton
              icon="edit"
              tooltip="Edit"
              variant="tertiary"
              size="s"
              href={`/admin-ifa/${kind}/${encodeURIComponent(item.slug)}/edit`}
            />
            <IconButton
              icon="trash"
              tooltip="Delete"
              variant="tertiary"
              size="s"
              disabled={busySlug === item.slug}
              onClick={() => handleDelete(item)}
            />
          </Row>,
        ]),
      }}
    />
  );
}
