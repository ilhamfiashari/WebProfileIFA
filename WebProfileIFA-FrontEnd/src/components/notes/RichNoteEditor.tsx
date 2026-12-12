"use client";

import { useT } from "@/i18n/client";
import {
  Bold,
  Italic,
  List,
  ListOrdered,
  Maximize2,
  PencilLine,
  Quote,
  Strikethrough,
  X,
} from "lucide-react";
import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import { NoteMarkdown } from "./NoteMarkdown";

type LinePrefix = "bullet" | "numbered" | "quote";

const LINE_PATTERN: Record<LinePrefix, RegExp> = {
  bullet: /^- /,
  numbered: /^\d+\. /,
  quote: /^> /,
};
const ANY_PREFIX = /^(- |\d+\. |> )/;

/**
 * Replaces [start, end) of the textarea through the browser's own editing
 * command, so Ctrl/Cmd+Z still undoes a toolbar action; falls back to a plain
 * value swap where that command is unavailable.
 */
function replaceRange(
  textarea: HTMLTextAreaElement,
  start: number,
  end: number,
  text: string,
  select: [number, number],
  onChange: (value: string) => void,
) {
  textarea.focus();
  textarea.setSelectionRange(start, end);
  const done = text !== "" && document.execCommand?.("insertText", false, text);
  if (!done) {
    const value = textarea.value;
    onChange(value.slice(0, start) + text + value.slice(end));
  }
  requestAnimationFrame(() => textarea.setSelectionRange(select[0], select[1]));
}

function toggleWrap(
  textarea: HTMLTextAreaElement,
  marker: string,
  onChange: (value: string) => void,
) {
  const { selectionStart: start, selectionEnd: end, value } = textarea;
  const selected = value.slice(start, end);
  const size = marker.length;
  if (value.slice(start - size, start) === marker && value.slice(end, end + size) === marker) {
    replaceRange(
      textarea,
      start - size,
      end + size,
      selected,
      [start - size, end - size],
      onChange,
    );
    return;
  }
  if (selected.length >= size * 2 && selected.startsWith(marker) && selected.endsWith(marker)) {
    const inner = selected.slice(size, -size);
    replaceRange(textarea, start, end, inner, [start, start + inner.length], onChange);
    return;
  }
  replaceRange(
    textarea,
    start,
    end,
    `${marker}${selected}${marker}`,
    [start + size, end + size],
    onChange,
  );
}

function toggleLines(
  textarea: HTMLTextAreaElement,
  kind: LinePrefix,
  onChange: (value: string) => void,
) {
  const { selectionStart, selectionEnd, value } = textarea;
  const start = value.lastIndexOf("\n", selectionStart - 1) + 1;
  const lineEnd = value.indexOf("\n", selectionEnd);
  const end = lineEnd === -1 ? value.length : lineEnd;
  const lines = value.slice(start, end).split("\n");
  const filled = lines.filter((line) => line.trim());
  const remove = filled.length > 0 && filled.every((line) => LINE_PATTERN[kind].test(line));
  let number = 0;
  const next = lines
    .map((line) => {
      if (remove) return line.replace(LINE_PATTERN[kind], "");
      if (!line.trim() && lines.length > 1) return line;
      const bare = line.replace(ANY_PREFIX, "");
      number += 1;
      return `${kind === "bullet" ? "- " : kind === "quote" ? "> " : `${number}. `}${bare}`;
    })
    .join("\n");
  replaceRange(textarea, start, end, next, [start + next.length, start + next.length], onChange);
}

/** Enter inside a list or quote continues it; Enter on an empty item ends it. */
function continueLine(textarea: HTMLTextAreaElement, onChange: (value: string) => void): boolean {
  const { selectionStart, selectionEnd, value } = textarea;
  if (selectionStart !== selectionEnd) return false;
  const lineStart = value.lastIndexOf("\n", selectionStart - 1) + 1;
  const line = value.slice(lineStart, selectionStart);
  const match = line.match(ANY_PREFIX);
  if (!match) return false;
  if (!line.slice(match[0].length).trim()) {
    replaceRange(
      textarea,
      lineStart,
      selectionStart,
      "\n",
      [lineStart + 1, lineStart + 1],
      onChange,
    );
    return true;
  }
  const numbered = match[0].match(/^(\d+)\. $/);
  const marker = numbered ? `${Number(numbered[1]) + 1}. ` : match[0];
  const insert = `\n${marker}`;
  const caret = selectionStart + insert.length;
  replaceRange(textarea, selectionStart, selectionStart, insert, [caret, caret], onChange);
  return true;
}

/**
 * A supervisor's note: a compact preview on the card that opens a wide editor
 * with a formatting toolbar (Markdown underneath, rendered by `NoteMarkdown`)
 * and a live preview. The status control and the save action can be shown
 * inside the editor too, so a long review can be finished without closing it.
 */
export function RichNoteEditor({
  value,
  onChange,
  label,
  placeholder,
  maxLength,
  dialogTitle,
  dialogSubtitle,
  dialogAside,
  onSave,
  saving = false,
  canSave = true,
  saveLabel,
  error,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  placeholder: string;
  /** Omit for no limit; the counter then shows the length only. */
  maxLength?: number;
  dialogTitle: string;
  dialogSubtitle?: string;
  /** Rendered above the editor inside the popup — e.g. the review status. */
  dialogAside?: ReactNode;
  /** Resolves true when saved; the popup then closes. */
  onSave?: () => Promise<boolean>;
  saving?: boolean;
  canSave?: boolean;
  saveLabel?: string;
  error?: string;
}) {
  const t = useT();
  const id = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [open, setOpen] = useState(false);
  const [mobileView, setMobileView] = useState<"write" | "preview">("write");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      requestAnimationFrame(() => {
        const textarea = textareaRef.current;
        if (!textarea) return;
        textarea.focus();
        textarea.setSelectionRange(textarea.value.length, textarea.value.length);
      });
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const close = () => {
    if (saving) return;
    setOpen(false);
  };
  const save = async () => {
    if (!onSave) return;
    if (await onSave()) setOpen(false);
  };

  const tools: {
    label: string;
    shortcut?: string;
    icon: typeof Bold;
    apply: (textarea: HTMLTextAreaElement) => void;
  }[] = [
    {
      label: t("Tebal"),
      shortcut: "Ctrl/⌘+B",
      icon: Bold,
      apply: (el) => toggleWrap(el, "**", onChange),
    },
    {
      label: t("Miring"),
      shortcut: "Ctrl/⌘+I",
      icon: Italic,
      apply: (el) => toggleWrap(el, "_", onChange),
    },
    {
      label: t("Coret"),
      icon: Strikethrough,
      apply: (el) => toggleWrap(el, "~~", onChange),
    },
    {
      label: t("Daftar poin"),
      icon: List,
      apply: (el) => toggleLines(el, "bullet", onChange),
    },
    {
      label: t("Daftar bernomor"),
      icon: ListOrdered,
      apply: (el) => toggleLines(el, "numbered", onChange),
    },
    {
      label: t("Blok kutipan"),
      icon: Quote,
      apply: (el) => toggleLines(el, "quote", onChange),
    },
  ];

  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-2">
        <span className="block text-xs font-medium text-gray-500">{label}</span>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-1 text-xs font-semibold text-brand-500 hover:underline"
        >
          <Maximize2 className="size-3.5" />
          {t("Buka editor")}
        </button>
      </div>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="group block max-h-40 w-full overflow-hidden rounded-lg border border-gray-300 px-3 py-2 text-left text-sm text-gray-800 transition-colors hover:border-brand-400 dark:border-gray-700 dark:text-white/90 dark:hover:border-brand-500"
      >
        {value.trim() ? (
          <NoteMarkdown value={value} />
        ) : (
          <span className="flex items-center gap-2 text-gray-400">
            <PencilLine className="size-4" />
            {placeholder}
          </span>
        )}
      </button>

      <dialog
        ref={dialogRef}
        aria-labelledby={`${id}-title`}
        onClose={close}
        onCancel={(event) => {
          if (saving) event.preventDefault();
        }}
        className="m-auto w-[calc(100%-2rem)] max-w-6xl rounded-2xl border border-gray-200 bg-white p-0 text-left shadow-xl backdrop:bg-gray-900/50 backdrop:backdrop-blur-sm dark:border-gray-800 dark:bg-gray-900"
      >
        {open && (
          <div className="flex max-h-[92vh] flex-col">
            <div className="flex items-start justify-between gap-3 border-b border-gray-200 px-6 py-4 dark:border-gray-800">
              <div className="min-w-0">
                <h2
                  id={`${id}-title`}
                  className="text-base font-semibold text-gray-800 dark:text-white/90"
                >
                  {dialogTitle}
                </h2>
                {dialogSubtitle && (
                  <p className="mt-0.5 truncate text-sm text-gray-500 dark:text-gray-400">
                    {dialogSubtitle}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={close}
                disabled={saving}
                aria-label={t("Tutup")}
                className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100 disabled:opacity-50 dark:hover:bg-white/5"
              >
                <X className="size-5" />
              </button>
            </div>

            <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-6 py-4">
              {dialogAside}

              <div className="flex flex-wrap items-center gap-1 rounded-lg border border-gray-200 bg-gray-50 p-1 dark:border-gray-800 dark:bg-white/3">
                {tools.map((tool) => {
                  const Icon = tool.icon;
                  const title = tool.shortcut ? `${tool.label} (${tool.shortcut})` : tool.label;
                  return (
                    <button
                      key={tool.label}
                      type="button"
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => {
                        const textarea = textareaRef.current;
                        if (textarea) tool.apply(textarea);
                      }}
                      title={title}
                      aria-label={title}
                      className="flex size-9 items-center justify-center rounded-md text-gray-600 transition-colors hover:bg-white hover:text-gray-900 hover:shadow-theme-xs dark:text-gray-300 dark:hover:bg-white/10 dark:hover:text-white"
                    >
                      <Icon className="size-4" />
                    </button>
                  );
                })}
                <div className="ml-auto flex rounded-md bg-white p-0.5 text-xs font-semibold shadow-theme-xs dark:bg-white/5 lg:hidden">
                  {(["write", "preview"] as const).map((view) => (
                    <button
                      key={view}
                      type="button"
                      onClick={() => setMobileView(view)}
                      aria-pressed={mobileView === view}
                      className={`rounded px-3 py-1.5 ${
                        mobileView === view
                          ? "bg-brand-500 text-white"
                          : "text-gray-600 dark:text-gray-300"
                      }`}
                    >
                      {view === "write" ? t("Tulis") : t("Pratinjau")}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid min-h-0 gap-4 lg:grid-cols-2">
                <div className={`flex-col ${mobileView === "write" ? "flex" : "hidden lg:flex"}`}>
                  <label htmlFor={`${id}-text`} className="mb-1 text-xs font-medium text-gray-500">
                    {t("Tulis")}
                  </label>
                  <textarea
                    id={`${id}-text`}
                    ref={textareaRef}
                    value={value}
                    maxLength={maxLength}
                    onChange={(event) => onChange(event.target.value)}
                    onKeyDown={(event) => {
                      const textarea = event.currentTarget;
                      if ((event.metaKey || event.ctrlKey) && !event.altKey) {
                        const key = event.key.toLowerCase();
                        if (key === "b" || key === "i") {
                          event.preventDefault();
                          toggleWrap(textarea, key === "b" ? "**" : "_", onChange);
                        }
                        return;
                      }
                      if (
                        event.key === "Enter" &&
                        !event.shiftKey &&
                        !event.nativeEvent.isComposing &&
                        continueLine(textarea, onChange)
                      ) {
                        event.preventDefault();
                      }
                    }}
                    placeholder={placeholder}
                    className="h-[50vh] min-h-64 w-full resize-y rounded-lg border border-gray-300 bg-transparent px-4 py-3 text-sm leading-relaxed text-gray-800 outline-none focus:border-brand-500 dark:border-gray-700 dark:text-white/90"
                  />
                  <div className="mt-1 flex justify-between gap-2 text-[11px] text-gray-400">
                    <span>{t("**tebal**, _miring_, ~~coret~~, - poin, 1. nomor, > kutipan")}</span>
                    <span className="tabular-nums">
                      {maxLength ? `${value.length}/${maxLength}` : value.length}
                    </span>
                  </div>
                </div>
                <div className={`flex-col ${mobileView === "preview" ? "flex" : "hidden lg:flex"}`}>
                  <span className="mb-1 text-xs font-medium text-gray-500">{t("Pratinjau")}</span>
                  <div className="h-[50vh] min-h-64 overflow-y-auto rounded-lg border border-dashed border-gray-300 bg-gray-50/60 px-4 py-3 text-sm leading-relaxed text-gray-800 dark:border-gray-700 dark:bg-white/2 dark:text-white/90">
                    {value.trim() ? (
                      <NoteMarkdown value={value} />
                    ) : (
                      <p className="text-gray-400">{t("Pratinjau catatan muncul di sini.")}</p>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-gray-200 px-6 py-4 dark:border-gray-800">
              {error && (
                <p className="mr-auto text-sm text-error-600 dark:text-error-400" role="alert">
                  {error}
                </p>
              )}
              <button
                type="button"
                onClick={close}
                disabled={saving}
                className="rounded-lg px-4 py-2 text-sm font-medium text-gray-600 ring-1 ring-inset ring-gray-300 hover:bg-gray-50 disabled:opacity-50 dark:text-gray-300 dark:ring-gray-700 dark:hover:bg-white/5"
              >
                {t("Tutup")}
              </button>
              {onSave && (
                <button
                  type="button"
                  onClick={save}
                  disabled={saving || !canSave}
                  className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white hover:bg-brand-600 disabled:opacity-50"
                >
                  {saving ? t("Menyimpan…") : (saveLabel ?? t("Simpan"))}
                </button>
              )}
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
