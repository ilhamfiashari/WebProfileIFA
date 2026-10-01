const BULLET = /[●•▪◦○■◆▶►]/;
const BULLET_AT_START = new RegExp(`^${BULLET.source}\\s*`);
const HEADING_MAX_CHARS = 70;

type Block =
  | { kind: 'heading'; text: string }
  | { kind: 'paragraph'; text: string }
  | { kind: 'bullet'; heading: string | null; body: string };

/** A short line that doesn't end like a sentence and doesn't continue a
 * lowercase run is a slide/section heading, not a wrapped line of body text. */
function isHeading(line: string): boolean {
  return (
    line.length <= HEADING_MAX_CHARS &&
    !/[.;:,!?…]$/.test(line) &&
    !/^[a-z]/.test(line)
  );
}

function toBlocks(text: string): Block[] {
  // Bullet glyphs are sometimes drawn mid-line or on their own line; either
  // way each one starts a new item.
  const lines = text
    .split('\n')
    .flatMap((line) => line.split(new RegExp(`(?=${BULLET.source})`)))
    .map((line) => line.trim())
    // A bare number is the slide's page number.
    .filter((line) => line !== '' && !/^\d{1,3}$/.test(line));

  const blocks: Block[] = [];
  let paragraph: string[] = [];
  const flushParagraph = () => {
    if (paragraph.length) {
      blocks.push({ kind: 'paragraph', text: paragraph.join(' ') });
    }
    paragraph = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    if (BULLET_AT_START.test(raw)) {
      flushParagraph();
      let first = raw.replace(BULLET_AT_START, '');
      // "●" alone on its line: the item text is the next line.
      if (first === '' && i + 1 < lines.length) first = lines[++i];
      if (isHeading(first)) {
        blocks.push({ kind: 'bullet', heading: first, body: '' });
      } else {
        blocks.push({ kind: 'bullet', heading: null, body: first });
      }
      continue;
    }

    const last = blocks[blocks.length - 1];
    const underBullet = last?.kind === 'bullet' && paragraph.length === 0;
    // Under a bullet, a short line is a heading only once the item's
    // sentence has finished; mid-sentence it is just a wrapped line.
    const sentenceOpen = underBullet && !/[.;:!?…]$/.test(last.body);
    if (isHeading(raw) && i + 1 < lines.length && !sentenceOpen) {
      flushParagraph();
      blocks.push({ kind: 'heading', text: raw });
    } else if (underBullet) {
      last.body = last.body ? `${last.body} ${raw}` : raw;
    } else {
      paragraph.push(raw);
    }
  }
  flushParagraph();
  return blocks;
}

/**
 * Turns extracted prose — one flat run of lines — into Markdown with
 * structure: headings in bold, bullet items as a list, body lines of one
 * thought joined into a paragraph. Rendered as-is, consecutive lines would
 * collapse into a single wall of text.
 */
export function formatProse(text: string): string {
  const out: string[] = [];
  for (const block of toBlocks(text)) {
    if (block.kind === 'heading') {
      out.push(`**${block.text}**`);
    } else if (block.kind === 'paragraph') {
      out.push(block.text);
    } else if (block.heading) {
      out.push(
        block.body
          ? `- **${block.heading}**\n\n  ${block.body}`
          : `- **${block.heading}**`,
      );
    } else {
      out.push(`- ${block.body}`);
    }
  }
  return out.join('\n\n');
}
