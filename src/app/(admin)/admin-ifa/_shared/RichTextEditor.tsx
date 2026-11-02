"use client";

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
  Code2,
  ImageIcon,
  Italic,
  Link2,
  List,
  ListOrdered,
  Quote,
  Table2,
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

export function RichTextEditor({
  id,
  value,
  onChange,
}: {
  id?: string;
  value: string;
  onChange: (markdown: string) => void;
}) {
  const t = useT();
  const [mediaPickerOpen, setMediaPickerOpen] = useState(false);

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

  if (!editor) return null;

  const wordCount = editor.storage.characterCount?.words() ?? 0;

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

  return (
    <div className="rounded-lg border border-gray-300 dark:border-gray-700">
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
      </div>

      <EditorContent editor={editor} />

      <div className="border-t border-gray-200 px-4 py-2 text-xs text-gray-400 dark:border-gray-800">
        {t("{count} kata", { count: wordCount })}
      </div>

      <MediaPickerModal
        open={mediaPickerOpen}
        onOpenChange={setMediaPickerOpen}
        onSelect={insertImage}
      />
    </div>
  );
}
