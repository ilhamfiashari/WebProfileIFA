export type ChatSource = {
  documentId: string;
  title: string;
  page: number | null;
};

export type ChatMessage =
  | { role: "user"; content: string; at: number }
  | {
      role: "assistant";
      content: string;
      at: number;
      mode: "search" | "llm";
      sources: ChatSource[];
    };

export type StoredConversation = {
  version: 1;
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  saved: boolean;
  messages: ChatMessage[];
};

export const CHAT_STORAGE_EVENT = "perwalian-chat-storage-change";

const STORAGE_PREFIX = "perwalian:chat:v1:";
const MAX_MESSAGES = 100;
const MAX_CONTENT_LENGTH = 8_000;

function storageKey(accountId: string) {
  return `${STORAGE_PREFIX}${encodeURIComponent(accountId)}`;
}

function isMessage(value: unknown): value is ChatMessage {
  if (!value || typeof value !== "object") return false;
  const message = value as Partial<ChatMessage>;
  if (
    (message.role !== "user" && message.role !== "assistant") ||
    typeof message.content !== "string" ||
    typeof message.at !== "number"
  ) {
    return false;
  }
  if (message.role === "assistant") {
    return (message.mode === "search" || message.mode === "llm") && Array.isArray(message.sources);
  }
  return true;
}

export function readConversation(accountId: string): StoredConversation | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(storageKey(accountId));
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<StoredConversation>;
    if (
      value.version !== 1 ||
      typeof value.id !== "string" ||
      typeof value.title !== "string" ||
      typeof value.createdAt !== "number" ||
      typeof value.updatedAt !== "number" ||
      typeof value.saved !== "boolean" ||
      !Array.isArray(value.messages) ||
      !value.messages.every(isMessage)
    ) {
      return null;
    }
    return value as StoredConversation;
  } catch {
    return null;
  }
}

export function writeConversation(accountId: string, messages: ChatMessage[], saved: boolean) {
  if (typeof window === "undefined") return;
  if (messages.length === 0) {
    window.localStorage.removeItem(storageKey(accountId));
    window.dispatchEvent(new Event(CHAT_STORAGE_EVENT));
    return;
  }

  const previous = readConversation(accountId);
  const firstQuestion = messages.find((message) => message.role === "user")?.content.trim();
  const now = Date.now();
  const conversation: StoredConversation = {
    version: 1,
    id: previous?.id ?? `${now}-${Math.random().toString(36).slice(2, 9)}`,
    title: (firstQuestion ?? messages[0].content).slice(0, 100),
    createdAt: previous?.createdAt ?? messages[0]?.at ?? now,
    updatedAt: messages.at(-1)?.at ?? now,
    saved,
    messages: messages.slice(-MAX_MESSAGES).map((message) => ({
      ...message,
      content: message.content.slice(0, MAX_CONTENT_LENGTH),
    })),
  };

  try {
    window.localStorage.setItem(storageKey(accountId), JSON.stringify(conversation));
    window.dispatchEvent(new Event(CHAT_STORAGE_EVENT));
  } catch {
    // Browsers can reject local storage in private/restricted contexts. The
    // active chat remains usable in memory even if persistence is unavailable.
  }
}

export function setConversationSaved(accountId: string, saved: boolean) {
  const conversation = readConversation(accountId);
  if (!conversation || typeof window === "undefined") return;
  try {
    window.localStorage.setItem(storageKey(accountId), JSON.stringify({ ...conversation, saved }));
    window.dispatchEvent(new Event(CHAT_STORAGE_EVENT));
  } catch {
    // Keep the current view usable when storage is unavailable.
  }
}
