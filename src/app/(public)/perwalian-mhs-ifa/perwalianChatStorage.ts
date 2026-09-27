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
  customTitle?: string;
  createdAt: number;
  updatedAt: number;
  saved: boolean;
  messages: ChatMessage[];
};

type StoredChatState = {
  version: 2;
  activeId: string | null;
  conversations: StoredConversation[];
};

export type StoredChatTopic = { id: string; title: string };
export type ChatTopicSettings = {
  names: Record<string, string>;
  custom: StoredChatTopic[];
};

export const CHAT_STORAGE_EVENT = "perwalian-chat-storage-change";
export const TOPIC_STORAGE_EVENT = "perwalian-topic-storage-change";

const LEGACY_STORAGE_PREFIX = "perwalian:chat:v1:";
const STORAGE_PREFIX = "perwalian:chats:v2:";
const TOPIC_STORAGE_PREFIX = "perwalian:topics:v1:";
const MAX_CONVERSATIONS = 50;
const MAX_MESSAGES = 100;
const MAX_CONTENT_LENGTH = 8_000;

function legacyStorageKey(accountId: string) {
  return `${LEGACY_STORAGE_PREFIX}${encodeURIComponent(accountId)}`;
}

function storageKey(accountId: string) {
  return `${STORAGE_PREFIX}${encodeURIComponent(accountId)}`;
}

function topicStorageKey(accountId: string) {
  return `${TOPIC_STORAGE_PREFIX}${encodeURIComponent(accountId)}`;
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

function isConversation(value: unknown): value is StoredConversation {
  if (!value || typeof value !== "object") return false;
  const conversation = value as Partial<StoredConversation>;
  return (
    conversation.version === 1 &&
    typeof conversation.id === "string" &&
    typeof conversation.title === "string" &&
    (conversation.customTitle === undefined || typeof conversation.customTitle === "string") &&
    typeof conversation.createdAt === "number" &&
    typeof conversation.updatedAt === "number" &&
    typeof conversation.saved === "boolean" &&
    Array.isArray(conversation.messages) &&
    conversation.messages.every(isMessage)
  );
}

function emptyState(): StoredChatState {
  return { version: 2, activeId: null, conversations: [] };
}

function persistState(accountId: string, state: StoredChatState) {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(storageKey(accountId), JSON.stringify(state));
    window.dispatchEvent(new Event(CHAT_STORAGE_EVENT));
    return true;
  } catch {
    return false;
  }
}

function readLegacyConversation(accountId: string): StoredConversation | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(legacyStorageKey(accountId));
    if (!raw) return null;
    const value: unknown = JSON.parse(raw);
    return isConversation(value) ? value : null;
  } catch {
    return null;
  }
}

function readChatState(accountId: string): StoredChatState {
  if (typeof window === "undefined") return emptyState();
  try {
    const raw = window.localStorage.getItem(storageKey(accountId));
    if (raw) {
      const value = JSON.parse(raw) as Partial<StoredChatState>;
      if (
        value.version === 2 &&
        (value.activeId === null || typeof value.activeId === "string") &&
        Array.isArray(value.conversations) &&
        value.conversations.every(isConversation)
      ) {
        const conversations = value.conversations.slice(0, MAX_CONVERSATIONS);
        const activeId = conversations.some((item) => item.id === value.activeId)
          ? value.activeId
          : (conversations[0]?.id ?? null);
        return { version: 2, activeId, conversations };
      }
    }

    const legacy = readLegacyConversation(accountId);
    if (!legacy) return emptyState();
    const migrated: StoredChatState = {
      version: 2,
      activeId: legacy.id,
      conversations: [legacy],
    };
    persistState(accountId, migrated);
    return migrated;
  } catch {
    return emptyState();
  }
}

export function readConversations(accountId: string) {
  return [...readChatState(accountId).conversations].sort(
    (first, second) => second.updatedAt - first.updatedAt,
  );
}

export function readConversation(accountId: string, conversationId?: string) {
  const state = readChatState(accountId);
  const id = conversationId ?? state.activeId;
  return state.conversations.find((item) => item.id === id) ?? null;
}

export function createConversation(accountId: string, title: string) {
  const cleanTitle = title.trim().slice(0, 60);
  if (!cleanTitle || typeof window === "undefined") return null;
  const state = readChatState(accountId);
  const now = Date.now();
  const conversation: StoredConversation = {
    version: 1,
    id: `${now}-${Math.random().toString(36).slice(2, 9)}`,
    title: cleanTitle,
    customTitle: cleanTitle,
    createdAt: now,
    updatedAt: now,
    saved: false,
    messages: [],
  };
  const next = {
    version: 2 as const,
    activeId: conversation.id,
    conversations: [conversation, ...state.conversations].slice(0, MAX_CONVERSATIONS),
  };
  return persistState(accountId, next) ? conversation : null;
}

export function selectConversation(accountId: string, conversationId: string) {
  const state = readChatState(accountId);
  if (!state.conversations.some((item) => item.id === conversationId)) return false;
  return persistState(accountId, { ...state, activeId: conversationId });
}

export function writeConversation(
  accountId: string,
  messages: ChatMessage[],
  saved: boolean,
  conversationId?: string | null,
  // Plain storage module, no i18n context of its own — the caller (which
  // does have useT()) supplies the localized fallback used when there's no
  // first question yet to derive a title from.
  fallbackTitle = "Chat",
) {
  if (typeof window === "undefined") return null;
  const state = readChatState(accountId);
  const requestedId = conversationId ?? state.activeId;
  const previous = state.conversations.find((item) => item.id === requestedId);
  if (!previous && messages.length === 0) return null;

  const now = Date.now();
  const firstQuestion = messages.find((message) => message.role === "user")?.content.trim();
  const sanitizedMessages = messages.slice(-MAX_MESSAGES).map((message) => ({
    ...message,
    content: message.content.slice(0, MAX_CONTENT_LENGTH),
  }));
  const conversation: StoredConversation = {
    version: 1,
    id: previous?.id ?? `${now}-${Math.random().toString(36).slice(2, 9)}`,
    title: previous?.customTitle ?? (firstQuestion ?? fallbackTitle).slice(0, 100),
    ...(previous?.customTitle ? { customTitle: previous.customTitle } : {}),
    createdAt: previous?.createdAt ?? messages[0]?.at ?? now,
    updatedAt: messages.at(-1)?.at ?? previous?.updatedAt ?? now,
    saved,
    messages: sanitizedMessages,
  };
  const conversations = previous
    ? state.conversations.map((item) => (item.id === previous.id ? conversation : item))
    : [conversation, ...state.conversations];
  const next = {
    version: 2 as const,
    activeId: conversation.id,
    conversations: conversations.slice(0, MAX_CONVERSATIONS),
  };
  return persistState(accountId, next) ? conversation : null;
}

export function renameConversation(accountId: string, title: string, conversationId?: string) {
  const state = readChatState(accountId);
  const id = conversationId ?? state.activeId;
  const cleanTitle = title.trim().slice(0, 60);
  if (!id || !cleanTitle || typeof window === "undefined") return false;
  if (!state.conversations.some((conversation) => conversation.id === id)) return false;
  const conversations = state.conversations.map((conversation) =>
    conversation.id === id
      ? { ...conversation, title: cleanTitle, customTitle: cleanTitle }
      : conversation,
  );
  return persistState(accountId, { ...state, conversations });
}

export function setConversationSaved(accountId: string, saved: boolean, conversationId?: string) {
  const state = readChatState(accountId);
  const id = conversationId ?? state.activeId;
  if (!id || typeof window === "undefined") return false;
  if (!state.conversations.some((conversation) => conversation.id === id)) return false;
  const conversations = state.conversations.map((conversation) =>
    conversation.id === id ? { ...conversation, saved } : conversation,
  );
  return persistState(accountId, { ...state, conversations });
}

export function removeConversation(accountId: string, conversationId?: string) {
  const state = readChatState(accountId);
  const id = conversationId ?? state.activeId;
  if (!id || typeof window === "undefined") return false;
  const conversations = state.conversations.filter((conversation) => conversation.id !== id);
  if (conversations.length === state.conversations.length) return false;
  const activeId = state.activeId === id ? (conversations[0]?.id ?? null) : state.activeId;
  return persistState(accountId, { ...state, activeId, conversations });
}

export function readChatTopicSettings(accountId: string): ChatTopicSettings {
  const empty = { names: {}, custom: [] };
  if (typeof window === "undefined") return empty;
  try {
    const raw = window.localStorage.getItem(topicStorageKey(accountId));
    if (!raw) return empty;
    const value = JSON.parse(raw) as Partial<ChatTopicSettings>;
    const names: Record<string, string> = {};
    if (value.names && typeof value.names === "object" && !Array.isArray(value.names)) {
      for (const [id, title] of Object.entries(value.names)) {
        if (
          (id === "krs" || id === "schedule" || id === "courses" || id === "conflict") &&
          typeof title === "string" &&
          title.trim()
        ) {
          names[id] = title.trim().slice(0, 60);
        }
      }
    }
    return { names, custom: [] };
  } catch {
    return empty;
  }
}

export function writeChatTopicSettings(accountId: string, settings: ChatTopicSettings) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      topicStorageKey(accountId),
      JSON.stringify({ names: settings.names, custom: [] }),
    );
    window.dispatchEvent(new Event(TOPIC_STORAGE_EVENT));
  } catch {
    // The starter topic list stays usable in memory when browser storage is unavailable.
  }
}
