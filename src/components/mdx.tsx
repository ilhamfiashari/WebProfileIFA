import Image from "next/image";
import React, { type ReactNode } from "react";
import Markdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { slugify as transliterate } from "transliteration";
import { LabEmbed } from "./LabEmbed";

function safeHref(href: string | undefined): string | null {
  if (!href) return null;
  if (href.startsWith("/") || href.startsWith("#")) return href;

  try {
    const url = new URL(href);
    return ["http:", "https:", "mailto:"].includes(url.protocol) ? href : null;
  } catch {
    return null;
  }
}

const YOUTUBE_URL_RE = /^https:\/\/(www\.)?(youtube\.com\/watch\?v=([\w-]+)|youtu\.be\/([\w-]+))/i;

function youtubeEmbedId(href: string): string | null {
  const match = href.match(YOUTUBE_URL_RE);
  if (!match) return null;
  return match[3] || match[4] || null;
}

/** Only our own lab pages (/labs/<name>) may be embedded; anything else stays a plain link. */
const LAB_PATH_RE = /^\/labs\/[a-z0-9-]+\/?$/;

function onlyText(children: ReactNode): string | null {
  const items = React.Children.toArray(children);
  return items.length === 1 && typeof items[0] === "string" ? items[0].trim() : null;
}

function isBareLinkParagraph(children: ReactNode): string | null {
  const items = React.Children.toArray(children);
  if (items.length !== 1) return null;
  const only = items[0];
  if (!React.isValidElement<{ href?: string; children?: ReactNode }>(only)) return null;
  if (only.type !== CustomLink) return null;
  const childText = React.Children.toArray(only.props.children).join("");
  if (childText !== only.props.href) return null;
  return only.props.href ?? null;
}

function CustomLink({ href, children, ...props }: React.ComponentPropsWithoutRef<"a">) {
  const sanitizedHref = safeHref(href);
  if (!sanitizedHref) return <span>{children}</span>;

  const external = sanitizedHref.startsWith("http://") || sanitizedHref.startsWith("https://");
  return (
    <a
      href={sanitizedHref}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      {...props}
    >
      {children}
    </a>
  );
}

function CustomParagraph({ children, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  const bareLink = isBareLinkParagraph(children);
  // A relative path is not an autolink in GFM, so it arrives as plain text.
  const labPath = bareLink ?? onlyText(children);
  if (labPath && LAB_PATH_RE.test(labPath)) {
    return <LabEmbed href={labPath.replace(/\/$/, "")} />;
  }
  const videoId = bareLink ? youtubeEmbedId(bareLink) : null;
  if (videoId) {
    return (
      <span className="relative my-6 block aspect-video w-full overflow-hidden rounded-lg">
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${videoId}`}
          title="YouTube video"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          className="absolute inset-0 h-full w-full"
        />
      </span>
    );
  }
  return <p {...props}>{children}</p>;
}

function createImage({ alt, src }: React.ComponentPropsWithoutRef<"img">) {
  // Blog images are restricted to trusted files shipped under /public. This
  // avoids remote tracking images and SVG/data-URL script edge cases.
  if (typeof src !== "string" || !src.startsWith("/") || src.startsWith("//")) return null;

  // Natural aspect ratio at full width: diagrams and screenshots carry text,
  // so cropping them into a fixed-height box would cut words off.
  return (
    <span className="my-6 block">
      <Image
        src={src}
        alt={alt || ""}
        width={0}
        height={0}
        sizes="(min-width: 768px) 768px, 100vw"
        className="h-auto w-full rounded-lg"
      />
    </span>
  );
}

function headingText(children: ReactNode): string {
  return React.Children.toArray(children)
    .map((child) => (typeof child === "string" || typeof child === "number" ? child : ""))
    .join(" ");
}

function slugify(value: string): string {
  return transliterate(value.replace(/&/g, " and "), {
    lowercase: true,
    separator: "-",
  }).replace(/--+/g, "-");
}

function createHeading(as: "h1" | "h2" | "h3" | "h4" | "h5" | "h6") {
  const Heading = ({ children, ...props }: React.HTMLAttributes<HTMLHeadingElement>) => {
    const Tag = as;
    return (
      <Tag id={slugify(headingText(children))} {...props}>
        {children}
      </Tag>
    );
  };
  Heading.displayName = as;
  return Heading;
}

// Exported so the Shiki-highlighted server renderer (mdx-static.tsx) can
// reuse the exact same link/image/heading/table safety and styling rules —
// only the code-block rendering differs between the two.
export const mdxComponents: Components = {
  h1: createHeading("h1"),
  h2: createHeading("h2"),
  h3: createHeading("h3"),
  h4: createHeading("h4"),
  h5: createHeading("h5"),
  h6: createHeading("h6"),
  img: createImage,
  a: CustomLink,
  p: CustomParagraph,
  table: (props) => (
    <div className="my-6 overflow-x-auto">
      <table className="w-full border-collapse text-sm" {...props} />
    </div>
  ),
  th: (props) => (
    <th
      className="border border-gray-200 bg-gray-50 px-3 py-2 text-left font-semibold dark:border-gray-800 dark:bg-white/5"
      {...props}
    />
  ),
  td: (props) => (
    <td className="border border-gray-200 px-3 py-2 dark:border-gray-800" {...props} />
  ),
};

export function CustomMDX({ source }: { source: string }) {
  return (
    <Markdown remarkPlugins={[remarkGfm]} skipHtml components={mdxComponents}>
      {source}
    </Markdown>
  );
}
