import Image from "next/image";
import React, { type ReactNode } from "react";
import Markdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { slugify as transliterate } from "transliteration";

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

function createImage({ alt, src }: React.ComponentPropsWithoutRef<"img">) {
  // Blog images are restricted to trusted files shipped under /public. This
  // avoids remote tracking images and SVG/data-URL script edge cases.
  if (typeof src !== "string" || !src.startsWith("/") || src.startsWith("//")) return null;

  return (
    <span className="relative block h-80 w-full my-6">
      <Image src={src} alt={alt || ""} fill className="object-cover rounded-lg" />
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

const components: Components = {
  h1: createHeading("h1"),
  h2: createHeading("h2"),
  h3: createHeading("h3"),
  h4: createHeading("h4"),
  h5: createHeading("h5"),
  h6: createHeading("h6"),
  img: createImage,
  a: CustomLink,
};

export function CustomMDX({ source }: { source: string }) {
  return (
    <Markdown remarkPlugins={[remarkGfm]} skipHtml components={components}>
      {source}
    </Markdown>
  );
}
