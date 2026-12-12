import "server-only";
import type { Components as HastComponents } from "hast-util-to-jsx-runtime";
import { Children, Fragment, isValidElement, type ReactNode } from "react";
import { jsx, jsxs } from "react/jsx-runtime";
import rehypeReact from "rehype-react";
import rehypePrettyCode from "rehype-pretty-code";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import { unified } from "unified";
import { getCodeTheme } from "@/utils/api";
import { CopyCodeButton } from "./CopyCodeButton";
import { mdxComponents } from "./mdx";

/** Flattens a Shiki-highlighted code block's React children back into plain
 * text, for the "Copy Code" button — the highlighted output is a tree of
 * per-token <span> elements, not a single text node. */
function extractText(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(extractText).join("");
  if (isValidElement<{ children?: ReactNode }>(node)) {
    return Children.toArray(node.props.children).map(extractText).join("");
  }
  return "";
}

// Code blocks render with one Shiki theme applied uniformly across the
// whole blog — a code editor's own dark/light chrome reads as more
// "finished" than trying to keep syntax colors in sync with the site's own
// (7-way) light/dark/retro/... theme switcher. Which theme is picked in
// Site Settings (see CodeThemeCard.tsx) rather than hardcoded here.
function buildProcessor(theme: string) {
  return unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkRehype)
    .use(rehypePrettyCode, { theme, keepBackground: true })
    .use(rehypeReact, {
      Fragment,
      jsx,
      jsxs,
      // react-markdown's Components type and hast-util-to-jsx-runtime's don't
      // line up 1:1, but the props each override actually receives (children +
      // standard DOM attributes) are compatible — hence the cast.
      components: {
        ...(mdxComponents as unknown as Partial<HastComponents>),
        pre: (props: React.ComponentPropsWithoutRef<"pre">) => (
          <div className="group relative my-6">
            <pre {...props} className="overflow-x-auto rounded-lg p-4 text-sm leading-relaxed" />
            <CopyCodeButton code={extractText(props.children).replace(/\n$/, "")} />
          </div>
        ),
        figure: (props: React.ComponentPropsWithoutRef<"figure">) => <figure {...props} className="my-6" />,
      } satisfies Partial<HastComponents>,
    });
}

export async function CustomMDXStatic({ source }: { source: string }): Promise<ReactNode> {
  const theme = await getCodeTheme();
  const file = await buildProcessor(theme).process(source);
  return file.result;
}
