"use client";

import { CustomMDX } from "@/components/mdx";
import { useT } from "@/i18n/client";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import CharacterCount from "@tiptap/extension-character-count";
import Image from "@tiptap/extension-image";
import { TableKit } from "@tiptap/extension-table";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import {
  Bold,
  ChevronDown,
  Code,
  Code2,
  ImageIcon,
  Italic,
  Link2,
  List,
  ListOrdered,
  Maximize2,
  Minimize2,
  Minus,
  Quote,
  Redo2,
  Strikethrough,
  Table2,
  Undo2,
  Video,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Markdown, type MarkdownStorage } from "tiptap-markdown";
import MediaPickerModal from "./MediaPickerModal";

declare module "@tiptap/core" {
  interface Storage {
    markdown: MarkdownStorage;
  }
}

const YOUTUBE_URL_RE = /^https?:\/\/(www\.)?(youtube\.com\/watch\?v=|youtu\.be\/)[\w-]+/i;

function ToolbarButton({
  active,
  onClick,
  title,
  children,
}: {
  active?: boolean;
  onClick: () => void;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={title}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={`flex h-8 w-8 items-center justify-center rounded-md text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-white/5 ${
        active ? "bg-gray-100 text-brand-500 dark:bg-white/10" : ""
      }`}
    >
      {children}
    </button>
  );
}

/** Words in markdown text, ignoring the syntax characters themselves. */
function countMarkdownWords(markdown: string): number {
  const text = markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[#>*_`|~-]/g, " ");
  return text.split(/\s+/).filter(Boolean).length;
}

export function RichTextEditor({
  id,
  value,
  onChange,
  lastEdited,
}: {
  id?: string;
  value: string;
  onChange: (markdown: string) => void;
  /** Shown in the footer, e.g. "12 Nov 2026, 23.37 oleh admin". */
  lastEdited?: string;
}) {
  const t = useT();
  const [mediaPickerOpen, setMediaPickerOpen] = useState(false);
  // "editor" is the writing surface, "preview" renders the article as readers see it.
  const [view, setView] = useState<"editor" | "preview">("editor");
  // Visual is the rich editor; Markdown is the raw text it is stored as.
  const [mode, setMode] = useState<"visual" | "markdown">("visual");
  const [fullscreen, setFullscreen] = useState(false);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        link: { openOnClick: false, autolink: true, defaultProtocol: "https" },
      }),
      Image,
      TableKit.configure({ table: { resizable: false } }),
      CharacterCount,
      // Pasting Markdown (an article drafted elsewhere) becomes formatted
      // content instead of literal "##" and "**" text.
      Markdown.configure({
        html: false,
        tightLists: true,
        linkify: true,
        transformPastedText: true,
      }),
    ],
    content: value,
    editorProps: {
      attributes: {
        id: id || "",
        class:
          "min-h-64 max-w-none rounded-b-lg px-4 py-3 text-sm text-gray-800 focus:outline-hidden dark:text-white/90 " +
          "[&_p]:my-2 [&_h2]:mt-4 [&_h2]:mb-2 [&_h2]:text-xl [&_h2]:font-semibold [&_h3]:mt-3 [&_h3]:mb-1.5 [&_h3]:text-lg [&_h3]:font-semibold " +
          "[&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-5 " +
          "[&_blockquote]:my-2 [&_blockquote]:border-l-2 [&_blockquote]:border-gray-300 [&_blockquote]:pl-3 [&_blockquote]:text-gray-500 dark:[&_blockquote]:border-gray-700 dark:[&_blockquote]:text-gray-400 " +
          "[&_pre]:my-2 [&_pre]:rounded-md [&_pre]:bg-gray-100 [&_pre]:p-3 [&_pre]:text-xs dark:[&_pre]:bg-white/5 " +
          "[&_img]:my-2 [&_img]:max-w-full [&_img]:rounded-lg " +
          "[&_table]:my-2 [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:border-gray-300 [&_td]:p-2 [&_th]:border [&_th]:border-gray-300 [&_th]:bg-gray-50 [&_th]:p-2 dark:[&_td]:border-gray-700 dark:[&_th]:border-gray-700 dark:[&_th]:bg-white/5 " +
          "[&_a]:text-brand-500 [&_a]:underline",
      },
    },
    onUpdate: ({ editor }) => {
      onChange(editor.storage.markdown.getMarkdown());
    },
  });

  // biome-ignore lint: destroy only, not a reactive dependency on `editor`
  useEffect(() => () => editor?.destroy(), [editor]);

  // Text changed from outside (a restored version): bring the editor along.
  // Typing never trips this, because what is typed is what `value` then holds.
  // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new `value` should re-run this
  useEffect(() => {
    if (!editor || mode !== "visual") return;
    if (value !== editor.storage.markdown.getMarkdown()) {
      editor.commands.setContent(value, { emitUpdate: false });
    }
  }, [value]);

  if (!editor) return null;

  const wordCount = countMarkdownWords(value);
  const readMinutes = Math.max(1, Math.round(wordCount / 200));

  const switchMode = (next: "visual" | "markdown") => {
    if (next === mode) return;
    // Back to the visual editor: load whatever was typed as Markdown.
    if (next === "visual") editor.commands.setContent(value);
    setMode(next);
  };

  const toggleLink = () => {
    if (editor.isActive("link")) {
      editor.chain().focus().unsetLink().run();
      return;
    }
    const url = window.prompt(t("URL tautan"));
    if (!url) return;
    editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
  };

  const insertYoutube = () => {
    const url = window.prompt(t("URL video YouTube"));
    if (!url) return;
    if (!YOUTUBE_URL_RE.test(url)) {
      window.alert(
        t("Masukkan URL YouTube yang valid (youtube.com/watch?v=... atau youtu.be/...)."),
      );
      return;
    }
    editor
      .chain()
      .focus()
      .insertContent({
        type: "paragraph",
        content: [{ type: "text", text: url, marks: [{ type: "link", attrs: { href: url } }] }],
      })
      .run();
  };

  const insertImage = (url: string) => {
    editor.chain().focus().setImage({ src: url }).run();
  };

  const tabClass = (active: boolean) =>
    `-mb-px flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-sm font-semibold transition-colors ${
      active
        ? "border-brand-500 text-brand-500"
        : "border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
    }`;
  const pillClass = (active: boolean) =>
    `px-3 py-1.5 text-xs font-semibold transition-colors ${
      active
        ? "bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300"
        : "text-gray-500 hover:bg-gray-50 dark:text-gray-400 dark:hover:bg-white/5"
    }`;

  return (
    <div
      className={
        fullscreen
          ? "fixed inset-0 z-99999 flex flex-col overflow-y-auto bg-white dark:bg-gray-900"
          : "rounded-lg border border-gray-300 dark:border-gray-700"
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 px-2 dark:border-gray-800">
        <div className="flex" role="tablist" aria-label={t("Tampilan editor")}>
          <button
            type="button"
            role="tab"
            aria-selected={view === "editor"}
            onClick={() => setView("editor")}
            className={tabClass(view === "editor")}
          >
            {t("Editor")}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={view === "preview"}
            onClick={() => setView("preview")}
            className={tabClass(view === "preview")}
          >
            {t("Preview")}
          </button>
        </div>
        <div className="flex items-center gap-3 py-1.5">
          {view === "editor" && (
            <div className="flex items-center gap-2">
              <span className="text-xs text-gray-400">{t("Mode Penulisan")}</span>
              <div className="flex overflow-hidden rounded-lg border border-gray-200 dark:border-gray-700">
                <button
                  type="button"
                  onClick={() => switchMode("visual")}
                  aria-pressed={mode === "visual"}
                  className={pillClass(mode === "visual")}
                >
                  {t("Visual")}
                </button>
                <button
                  type="button"
                  onClick={() => switchMode("markdown")}
                  aria-pressed={mode === "markdown"}
                  className={pillClass(mode === "markdown")}
                >
                  {t("Markdown")}
                </button>
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={() => setFullscreen((on) => !on)}
            title={fullscreen ? t("Keluar layar penuh") : t("Layar penuh")}
            aria-label={fullscreen ? t("Keluar layar penuh") : t("Layar penuh")}
            className="flex h-8 w-8 items-center justify-center rounded-md text-gray-500 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-white/5"
          >
            {fullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {view === "editor" && mode === "visual" && (
      <div className="flex flex-wrap items-center gap-1 border-b border-gray-200 p-2 dark:border-gray-800">
        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <button
              type="button"
              className="flex h-8 items-center gap-1 rounded-md px-2 text-sm text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-white/5"
            >
              {editor.isActive("heading", { level: 2 })
                ? t("Heading 2")
                : editor.isActive("heading", { level: 3 })
                  ? t("Heading 3")
                  : t("Paragraph")}
              <ChevronDown className="h-3.5 w-3.5" />
            </button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content
              align="start"
              className="z-50 min-w-32 rounded-lg border border-gray-200 bg-white p-1 shadow-lg dark:border-gray-800 dark:bg-gray-900"
            >
              <DropdownMenu.Item
                onSelect={() => editor.chain().focus().setParagraph().run()}
                className="cursor-pointer rounded-md px-3 py-1.5 text-sm text-gray-700 outline-hidden hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-white/5"
              >
                {t("Paragraph")}
              </DropdownMenu.Item>
              <DropdownMenu.Item
                onSelect={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
                className="cursor-pointer rounded-md px-3 py-1.5 text-sm text-gray-700 outline-hidden hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-white/5"
              >
                {t("Heading 2")}
              </DropdownMenu.Item>
              <DropdownMenu.Item
                onSelect={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
                className="cursor-pointer rounded-md px-3 py-1.5 text-sm text-gray-700 outline-hidden hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-white/5"
              >
                {t("Heading 3")}
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>

        <div className="mx-1 h-5 w-px bg-gray-200 dark:bg-gray-800" />

        <ToolbarButton title={t("Undo")} onClick={() => editor.chain().focus().undo().run()}>
          <Undo2 className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton title={t("Redo")} onClick={() => editor.chain().focus().redo().run()}>
          <Redo2 className="h-4 w-4" />
        </ToolbarButton>

        <div className="mx-1 h-5 w-px bg-gray-200 dark:bg-gray-800" />

        <ToolbarButton
          title={t("Bold")}
          active={editor.isActive("bold")}
          onClick={() => editor.chain().focus().toggleBold().run()}
        >
          <Bold className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          title={t("Italic")}
          active={editor.isActive("italic")}
          onClick={() => editor.chain().focus().toggleItalic().run()}
        >
          <Italic className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          title={t("Strikethrough")}
          active={editor.isActive("strike")}
          onClick={() => editor.chain().focus().toggleStrike().run()}
        >
          <Strikethrough className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          title={t("Inline code")}
          active={editor.isActive("code")}
          onClick={() => editor.chain().focus().toggleCode().run()}
        >
          <Code className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton title={t("Link")} active={editor.isActive("link")} onClick={toggleLink}>
          <Link2 className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          title={t("Quote")}
          active={editor.isActive("blockquote")}
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
        >
          <Quote className="h-4 w-4" />
        </ToolbarButton>

        <div className="mx-1 h-5 w-px bg-gray-200 dark:bg-gray-800" />

        <ToolbarButton
          title={t("Bullet list")}
          active={editor.isActive("bulletList")}
          onClick={() => editor.chain().focus().toggleBulletList().run()}
        >
          <List className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          title={t("Numbered list")}
          active={editor.isActive("orderedList")}
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
        >
          <ListOrdered className="h-4 w-4" />
        </ToolbarButton>

        <div className="mx-1 h-5 w-px bg-gray-200 dark:bg-gray-800" />

        <ToolbarButton title={t("Image")} onClick={() => setMediaPickerOpen(true)}>
          <ImageIcon className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          title={t("Table")}
          onClick={() =>
            editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()
          }
        >
          <Table2 className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          title={t("Code block")}
          active={editor.isActive("codeBlock")}
          onClick={() => editor.chain().focus().toggleCodeBlock().run()}
        >
          <Code2 className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton title={t("YouTube")} onClick={insertYoutube}>
          <Video className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          title={t("Garis pemisah")}
          onClick={() => editor.chain().focus().setHorizontalRule().run()}
        >
          <Minus className="h-4 w-4" />
        </ToolbarButton>
      </div>
      )}

      <div className={fullscreen ? "mx-auto w-full max-w-4xl flex-1" : ""}>
        {view === "preview" ? (
          <div className="min-h-64 px-4 py-3 text-sm text-gray-700 dark:text-gray-300">
            {value.trim() ? (
              <CustomMDX source={value} />
            ) : (
              <p className="text-gray-400">{t("Belum ada isi untuk dipratinjau.")}</p>
            )}
          </div>
        ) : mode === "markdown" ? (
          <textarea
            value={value}
            onChange={(event) => onChange(event.target.value)}
            spellCheck={false}
            aria-label={t("Isi artikel dalam Markdown")}
            className="block min-h-96 w-full resize-y bg-transparent px-4 py-3 font-mono text-sm text-gray-800 focus:outline-hidden dark:text-white/90"
          />
        ) : (
          <EditorContent editor={editor} />
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 border-t border-gray-200 px-4 py-2 text-xs text-gray-500 dark:border-gray-800 dark:text-gray-400">
        <span>
          {t("Jumlah kata: {count}", { count: wordCount })} ·{" "}
          {t("Estimasi baca: {minutes} menit", { minutes: readMinutes })}
        </span>
        {lastEdited && <span>{t("Terakhir diedit: {when}", { when: lastEdited })}</span>}
      </div>

      <MediaPickerModal
        open={mediaPickerOpen}
        onOpenChange={setMediaPickerOpen}
        onSelect={insertImage}
      />
    </div>
  );
}
