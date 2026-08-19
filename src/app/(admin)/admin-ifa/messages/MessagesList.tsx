"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { TrashBinIcon } from "@/icons";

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
    return <p className="text-sm text-gray-500 dark:text-gray-400">No messages yet.</p>;
  }

  return (
    <div className="flex flex-col gap-3">
      {messages.map((m) => (
        <div
          key={m.id}
          className="flex flex-col gap-3 rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03] sm:flex-row sm:items-start"
        >
          <div className="sm:w-48 sm:shrink-0">
            <p className="text-sm font-semibold text-gray-800 dark:text-white/90">{m.name}</p>
            <p className="text-xs text-gray-500 dark:text-gray-400">{m.email}</p>
            <p className="mt-1 text-xs text-gray-400 dark:text-gray-500">
              {new Date(m.createdAt).toLocaleString()}
            </p>
          </div>
          <p className="flex-1 text-sm text-gray-700 dark:text-gray-300">{m.message}</p>
          <button
            type="button"
            onClick={() => handleDelete(m)}
            disabled={busyId === m.id}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-gray-500 hover:bg-error-50 hover:text-error-500 disabled:opacity-50 dark:text-gray-400 dark:hover:bg-error-500/10"
            title="Delete"
          >
            <TrashBinIcon className="size-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
