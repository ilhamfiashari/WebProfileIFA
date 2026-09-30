/** One positioned text run from pdf.js `getTextContent()` (x/y are the
 * bottom-left of the run in PDF points, y growing upward). */
export type PdfTextItem = { str: string; x: number; y: number; width: number };

export type PageSegment =
  | { kind: 'text'; text: string }
  | { kind: 'table'; title: string[]; header: string[]; rows: string[][] };

type Cell = { text: string; x: number; end: number };
type Run = PdfTextItem & {
  order: number;
  spaceBefore: boolean;
  glyphLine?: boolean;
};
type Line = { y: number; cells: Cell[]; runs: Run[] };

const LINE_Y_TOLERANCE = 3;
// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g;
// Two runs closer than this on the same line are one cell ("Ethical" +
// "Hacking"); further apart they're separate table columns.
const CELL_GAP = 8;
const COLUMN_GAP = 12;
const MIN_TABLE_CELLS = 3;
const MIN_TABLE_ROWS = 2;
const MAX_HEADER_LINES = 4;
const HEADER_MAX_Y_GAP = 24;
const HEADER_COLUMN_SLACK = 15;
// Leftover text this short on a page that also has a table is its running
// footer/page number, not content — kept, it'd be a near-empty chunk that
// BM25's length normalization pushes to the top of unrelated searches.
const MIN_TEXT_BESIDE_TABLE = 50;
const MAX_TITLE_CHARS = 150;

function toLines(items: PdfTextItem[]): Line[] {
  const runs: Run[] = items
    .map((item, order) => ({
      ...item,
      // Stray control characters (a NUL in a font's glyph map, say) would
      // otherwise end up in chunk text and in answers.
      str: item.str.replace(CONTROL_CHARS, ''),
      order,
      // Word spaces are often their own whitespace-only item (dropped
      // below), so whether one preceded this run has to be read here.
      spaceBefore:
        /^\s/.test(item.str) || (order > 0 && /\s$/.test(items[order - 1].str)),
    }))
    .filter((item) => item.str.trim() !== '')
    .sort((a, b) => b.y - a.y || a.x - b.x);

  const grouped: Run[][] = [];
  for (const run of runs) {
    const current = grouped[grouped.length - 1];
    if (current && Math.abs(current[0].y - run.y) <= LINE_Y_TOLERANCE) {
      current.push(run);
    } else {
      grouped.push([run]);
    }
  }

  return grouped.map((group) => {
    // A justified line typeset glyph by glyph has inter-letter gaps as wide
    // as a narrow word space; there, only the source's own spaces count.
    const glyphLine =
      group.filter((run) => run.str.trim().length <= 2).length >=
        group.length * 0.6 && group.some((run) => run.spaceBefore);
    for (const run of group) run.glyphLine = glyphLine;
    const sorted = [...group].sort((a, b) => a.x - b.x);
    const cells: Cell[] = [];
    let previous: Run | undefined;
    for (const run of sorted) {
      const last = cells[cells.length - 1];
      if (last && previous && run.x - last.end < CELL_GAP) {
        last.text += wordJoiner(previous, run) + run.str.trim();
        last.end = Math.max(last.end, run.x + run.width);
      } else {
        cells.push({ text: run.str.trim(), x: run.x, end: run.x + run.width });
      }
      previous = run;
    }
    return { y: group[0].y, cells, runs: group };
  });
}

// Some PDFs (justified or letter-spaced text) emit one run per glyph with
// no gap between them — "B","a","h","w","a" — so a space is only a word
// break when the source had one or the glyphs are visibly apart.
const WORD_GAP = 1.5;
const LIST_MARKER = /^(\d{1,2}|[a-z])[.)]$/i;
// Markers are often set in a different font whose baseline sits a few
// points off the item text beside them.
const MARKER_Y_TOLERANCE = 6;

function wordJoiner(previous: Run, run: Run): string {
  if (run.glyphLine) return run.spaceBefore ? ' ' : '';
  return run.spaceBefore || run.x - (previous.x + previous.width) > WORD_GAP
    ? ' '
    : '';
}

const lineText = (line: Line) => line.cells.map((cell) => cell.text).join(' ');

/** Non-table text in the PDF's own content-stream order, not top-to-bottom:
 * a table with multi-line cells (too few cells per visual line to detect as
 * a table) is written cell by cell, so stream order keeps each record's
 * text together where visual lines would interleave neighbouring columns. */
function streamText(lines: Line[]): string {
  // List markers ("1.", "a.") are often drawn in a separate pass after the
  // page's text, so in stream order they pile up at the end, detached from
  // their items. Each is moved to just before the first run to its right on
  // its own visual line — "a. Teguran lisan;" instead of a trailing "a. b. c.".
  const all = lines.flatMap((line) => line.runs);
  const isMarker = (run: Run) => LIST_MARKER.test(run.str.trim());
  const position = new Map<Run, number>();
  for (const marker of all.filter(isMarker)) {
    let item: Run | undefined;
    for (const run of all) {
      if (
        !isMarker(run) &&
        run.x > marker.x &&
        Math.abs(run.y - marker.y) <= MARKER_Y_TOLERANCE &&
        (!item || run.x < item.x)
      ) {
        item = run;
      }
    }
    if (item) position.set(marker, item.order - 0.5);
  }
  const key = (run: Run) => position.get(run) ?? run.order;
  const runs = [...all].sort((a, b) => key(a) - key(b));
  let out = '';
  let previous: Run | undefined;
  for (const run of runs) {
    if (previous) {
      out += position.has(previous)
        ? ' '
        : Math.abs(previous.y - run.y) > LINE_Y_TOLERANCE
          ? '\n'
          : wordJoiner(previous, run);
    }
    out += run.str.trim();
    previous = run;
  }
  return out;
}

type Column = { anchor: number; min: number; max: number };

function columnsFor(rows: Line[]): Column[] {
  const starts = rows
    .flatMap((row) => row.cells.map((cell) => cell.x))
    .sort((a, b) => a - b);
  const anchors: number[] = [];
  for (const x of starts) {
    if (anchors.length === 0 || x - anchors[anchors.length - 1] > COLUMN_GAP) {
      anchors.push(x);
    }
  }
  const columns = anchors.map((anchor) => ({
    anchor,
    min: Infinity,
    max: -Infinity,
  }));
  for (const cell of rows.flatMap((row) => row.cells)) {
    const column = columns[nearestColumn(columns, cell.x)];
    column.min = Math.min(column.min, cell.x);
    column.max = Math.max(column.max, cell.end);
  }
  return columns;
}

function nearestColumn(columns: Column[], x: number): number {
  let best = 0;
  for (let i = 1; i < columns.length; i++) {
    if (Math.abs(columns[i].anchor - x) < Math.abs(columns[best].anchor - x)) {
      best = i;
    }
  }
  return best;
}

/** The column whose data spans overlap this header cell the most — a header
 * over a column that turned out to be empty on this page (e.g. no course has
 * a corequisite) matches nothing and is dropped rather than glued onto a
 * neighbour's label. */
function headerColumn(columns: Column[], cell: Cell): number {
  let best = -1;
  let bestOverlap = 0;
  columns.forEach((column, index) => {
    const overlap =
      Math.min(cell.end, column.max + HEADER_COLUMN_SLACK) -
      Math.max(cell.x, column.min - HEADER_COLUMN_SLACK);
    if (overlap > bestOverlap) {
      bestOverlap = overlap;
      best = index;
    }
  });
  return best;
}

type LabelPart = { line: number; text: string };

/** "SKS" printed once above "TEORI | PRAKTIKUM | TOTAL" is a group label, but
 * it only overlaps the middle column. A column whose label has an upper part
 * AND whose neighbours are labelled only from the same lowest header line is
 * that case — its upper part is copied onto those neighbours ("SKS TEORI",
 * "SKS TOTAL"). A two-line label like "KODE MATA / KULIAH" doesn't match:
 * its neighbours' labels sit on a different line. */
function spreadGroupLabels(parts: LabelPart[][]) {
  parts.forEach((column, c) => {
    if (column.length < 2) return;
    const upper = column[0];
    const lowerLine = column[column.length - 1].line;
    if (upper.line === lowerLine) return;
    const isSibling = (k: number) => {
      const neighbour = parts[k];
      return (
        neighbour !== undefined &&
        neighbour.length > 0 &&
        neighbour[neighbour.length - 1].line === lowerLine &&
        !neighbour.some((part) => part.line <= upper.line)
      );
    };
    for (const step of [-1, 1]) {
      for (let k = c + step; isSibling(k); k += step) parts[k].unshift(upper);
    }
  });
}

const ALIGN_TOLERANCE = 3;
const MIN_ALIGNED_SHARE = 0.6;

/** A line is "aligned" when most of its cells start where cells in at least
 * half the other rows start too — the signature of table data. */
function alignmentTest(rows: Line[]): (line: Line) => boolean {
  const needed = Math.max(2, Math.ceil(rows.length * 0.5));
  const sharedStart = (x: number) =>
    rows.filter((row) =>
      row.cells.some((cell) => Math.abs(cell.x - x) <= ALIGN_TOLERANCE),
    ).length >= needed;
  return (line) =>
    line.cells.filter((cell) => sharedStart(cell.x)).length >=
    line.cells.length * MIN_ALIGNED_SHARE;
}

function placeCells(columns: Column[], line: Line, into: string[]) {
  for (const cell of line.cells) {
    const index = nearestColumn(columns, cell.x);
    into[index] = into[index] ? `${into[index]} ${cell.text}` : cell.text;
  }
}

/**
 * Rebuilds one PDF page from positioned text runs into reading-order text
 * and real tables. Slide decks and curriculum handbooks lay course lists out
 * as tables; joining their runs with spaces (what plain text extraction does)
 * turns 13 courses into one unreadable line that neither search nor the LLM
 * can reliably split back into rows. Here a table is any run of ≥2 lines
 * with ≥3 separated cells each; its header is the few tightly-spaced lines
 * right above it, and the text line just above that becomes its title.
 */
export function layoutPage(items: PdfTextItem[]): PageSegment[] {
  const lines = toLines(items);
  const isRow = (line: Line) => line.cells.length >= MIN_TABLE_CELLS;

  const segments: PageSegment[] = [];
  let textLines: Line[] = [];
  const flushText = () => {
    if (textLines.length) {
      segments.push({ kind: 'text', text: streamText(textLines) });
    }
    textLines = [];
  };

  let i = 0;
  while (i < lines.length) {
    // Header lines are a short, tightly-spaced run directly above the data;
    // find where the data starts first, then look back for them.
    let dataStart = i;
    while (dataStart < lines.length && !isRow(lines[dataStart])) dataStart++;
    let dataEnd = dataStart;
    const typicalGap =
      dataStart + 1 < lines.length
        ? lines[dataStart].y - lines[dataStart + 1].y
        : Infinity;
    while (dataEnd < lines.length) {
      const line = lines[dataEnd];
      if (isRow(line)) {
        dataEnd++;
        continue;
      }
      // A 1–2 cell line wedged between rows is a wrapped cell, not the end
      // of the table.
      const next = lines[dataEnd + 1];
      const gap = lines[dataEnd - 1].y - line.y;
      if (next && isRow(next) && gap <= typicalGap * 1.5) {
        dataEnd++;
        continue;
      }
      break;
    }

    // A multi-line header's lines can have ≥3 cells too, so they land in
    // the block — but header labels are centred over their columns while
    // data cells share exact start positions row after row. Leading lines
    // that don't line up with the rest are header, not data.
    const isAligned = alignmentTest(
      lines.slice(dataStart, dataEnd).filter(isRow),
    );
    let bodyStart = dataStart;
    while (
      bodyStart < dataEnd &&
      !(isRow(lines[bodyStart]) && isAligned(lines[bodyStart]))
    ) {
      bodyStart++;
    }
    const bodyLines = lines.slice(bodyStart, dataEnd);
    if (
      dataStart >= lines.length ||
      bodyLines.filter(isRow).length < MIN_TABLE_ROWS
    ) {
      const end = Math.max(dataEnd, dataStart + 1);
      textLines.push(...lines.slice(i, end));
      i = end;
      continue;
    }

    let headerStart = dataStart;
    while (
      headerStart > i &&
      bodyStart - headerStart < MAX_HEADER_LINES &&
      lines[headerStart - 1].y - lines[headerStart].y <= HEADER_MAX_Y_GAP
    ) {
      headerStart--;
    }

    textLines.push(...lines.slice(i, headerStart));
    // The line right above a table names it ("Mata Kuliah Pilihan Bidang
    // Minat KSMI") — carried into every chunk of the table so each one is
    // findable by that name on its own.
    const titleLine = textLines[textLines.length - 1];
    const title =
      titleLine && lineText(titleLine).length <= MAX_TITLE_CHARS
        ? [lineText(textLines.pop() as Line)]
        : [];
    flushText();

    segments.push({
      kind: 'table',
      title,
      ...buildTable(lines.slice(headerStart, bodyStart), bodyLines, isRow),
    });
    i = dataEnd;
  }
  flushText();

  const hasTable = segments.some((segment) => segment.kind === 'table');
  return segments.filter(
    (segment) =>
      segment.kind === 'table' ||
      !hasTable ||
      segment.text.trim().length >= MIN_TEXT_BESIDE_TABLE,
  );
}

function buildTable(
  headerLines: Line[],
  bodyLines: Line[],
  isRow: (line: Line) => boolean,
): { header: string[]; rows: string[][] } {
  const columns = columnsFor(bodyLines.filter(isRow));
  const labelParts: LabelPart[][] = columns.map(() => []);
  headerLines.forEach((line, lineIndex) => {
    for (const cell of line.cells) {
      const index = headerColumn(columns, cell);
      if (index >= 0) {
        labelParts[index].push({ line: lineIndex, text: cell.text });
      }
    }
  });
  spreadGroupLabels(labelParts);
  let header = labelParts.map((parts) =>
    parts.map((part) => part.text).join(' '),
  );

  let rows: string[][] = [];
  for (const line of bodyLines) {
    if (isRow(line) || rows.length === 0) {
      rows.push(Array<string>(columns.length).fill(''));
    }
    placeCells(columns, line, rows[rows.length - 1]);
  }
  // Left-aligned header labels line up exactly like data, so they end up
  // as the first "row" — promote it when there's no other header and it
  // reads like labels (no digits), not like a record.
  if (header.every((cell) => cell === '') && !/\d/.test(rows[0].join(''))) {
    header = rows[0];
    rows = rows.slice(1);
  }

  // An unlabeled column that never shares a row with its left neighbour is
  // that neighbour's values printed at a different indent ("TPB" centred,
  // "Wajib Prodi" left-aligned, both under KELOMPOK) — fold it back in.
  for (let c = header.length - 1; c > 0; c--) {
    const complementary = rows.every(
      (row) => row[c] === '' || row[c - 1] === '',
    );
    if (header[c] === '' && complementary) {
      for (const row of rows) row[c - 1] = row[c - 1] || row[c];
      header.splice(c, 1);
      for (const row of rows) row.splice(c, 1);
    }
  }
  // Columns neither the header nor any row filled on this page carry
  // nothing — dropped so the table stays readable.
  const keep = header.map(
    (label, index) => label !== '' || rows.some((row) => row[index] !== ''),
  );
  header = header.filter((_, index) => keep[index]);
  rows = rows.map((row) => row.filter((_, index) => keep[index]));
  return { header, rows };
}
