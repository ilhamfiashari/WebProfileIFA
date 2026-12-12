import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

// What the note editor can produce. Anything else (headings, images, tables,
// raw HTML) is unwrapped to its text, so a note never renders as more than
// formatted prose — whoever typed it.
const ALLOWED = ["p", "strong", "em", "del", "ul", "ol", "li", "a", "br", "blockquote", "code"];

const components: Components = {
  a: ({ href, children }) => (
    <a href={href} target="_blank" rel="noopener noreferrer nofollow" className="underline">
      {children}
    </a>
  ),
};

/**
 * Renders a supervisor's note written with `RichNoteEditor`. Plain notes from
 * before the editor render exactly as typed: single line breaks are kept
 * (`whitespace-pre-line`) instead of being folded into one paragraph.
 */
export function NoteMarkdown({
  value,
  className = "",
}: {
  value: string;
  className?: string;
}) {
  return (
    <div
      className={`min-w-0 wrap-break-word [&_blockquote]:border-l-2 [&_blockquote]:border-current/30 [&_blockquote]:pl-3 [&_code]:rounded [&_code]:bg-black/5 [&_code]:px-1 [&_li]:my-0.5 [&_ol]:my-1 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:my-1 [&_p]:whitespace-pre-line [&_strong]:font-semibold [&_ul]:my-1 [&_ul]:list-disc [&_ul]:pl-5 [&>:first-child]:mt-0 [&>:last-child]:mb-0 dark:[&_code]:bg-white/10 ${className}`}
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        allowedElements={ALLOWED}
        unwrapDisallowed
        skipHtml
        components={components}
      >
        {value}
      </ReactMarkdown>
    </div>
  );
}
