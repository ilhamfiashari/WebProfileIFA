import type { ReactNode } from "react";

// The announcement body is a small, safe Markdown subset — **bold**, *italic*,
// [label](https://link), "- bullets" and "1. numbers" — the same one the
// backend turns into email HTML (student-email.ts). It is rendered here as
// React elements, never as raw HTML, so nothing an author types can become
// markup.

const INLINE = /\[([^\]]+?)\]\((https?:\/\/[^\s)]+)\)|\*\*(.+?)\*\*|\*(?!\s)(.+?)(?<!\s)\*/g;
const BULLET = /^-\s+/;
const NUMBERED = /^\d+[.)]\s+/;

function inline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let last = 0;
  let index = 0;
  for (const match of text.matchAll(INLINE)) {
    if (match.index > last) nodes.push(text.slice(last, match.index));
    const key = `${keyPrefix}-${index++}`;
    if (match[2]) {
      nodes.push(
        <a
          key={key}
          href={match[2]}
          target="_blank"
          rel="noreferrer noopener"
          className="text-brand-600 underline dark:text-brand-400"
        >
          {match[1]}
        </a>,
      );
    } else if (match[3]) {
      nodes.push(<strong key={key}>{match[3]}</strong>);
    } else {
      nodes.push(<em key={key}>{match[4]}</em>);
    }
    last = match.index + match[0].length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

export function RichText({ text, className }: { text: string; className?: string }) {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const blocks: ReactNode[] = [];
  let seq = 0; // Blocks are static and only ever appended, so a counter is a stable key.
  let items: { text: string }[] = [];
  let listTag: "ul" | "ol" = "ul";
  const flush = () => {
    if (items.length === 0) return;
    const Tag = listTag;
    const key = `list-${seq++}`;
    blocks.push(
      <Tag
        key={key}
        className={`ml-5 space-y-0.5 ${listTag === "ul" ? "list-disc" : "list-decimal"}`}
      >
        {items.map((item) => {
          const itemKey = `${key}-${seq++}`;
          return <li key={itemKey}>{inline(item.text, itemKey)}</li>;
        })}
      </Tag>,
    );
    items = [];
  };

  for (const line of lines) {
    const kind = BULLET.test(line) ? "ul" : NUMBERED.test(line) ? "ol" : null;
    if (kind) {
      if (kind !== listTag) flush();
      listTag = kind;
      items.push({ text: line.replace(kind === "ul" ? BULLET : NUMBERED, "") });
    } else {
      flush();
      const key = `p-${seq++}`;
      blocks.push(<p key={key}>{inline(line, key)}</p>);
    }
  }
  flush();

  return <div className={`space-y-1.5 ${className ?? ""}`}>{blocks}</div>;
}

/** Plain text (markers removed) for one-line summaries. */
export function stripRichText(text: string): string {
  return text
    .replace(/\[([^\]]+?)\]\((https?:\/\/[^\s)]+)\)/g, "$1")
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/\*(?!\s)(.+?)(?<!\s)\*/g, "$1");
}
