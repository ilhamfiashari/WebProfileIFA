const TABLE_CHUNK_TARGET_CHARS = 900;

/** A literal "|" or line break inside a cell would otherwise be read as a
 * new table column/row and corrupt the Markdown table syntax. */
export function escapeCell(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\|/g, '\\|')
    .replace(/\r?\n/g, ' ')
    .trim();
}

/**
 * Renders a table as GFM Markdown, split into chunks that each re-state the
 * title line(s), header and separator row — so every chunk is a standalone,
 * valid table (retrieval scores, cites and shows one chunk at a time, and a
 * chunk without its header is just a run of unlabeled numbers).
 */
export function buildTableChunks(
  titleLines: string[],
  header: string[],
  rows: string[][],
): string[] {
  const colCount = Math.max(header.length, ...rows.map((row) => row.length));
  const toTableRow = (cells: string[]) => {
    const padded = cells.slice(0, colCount).map(escapeCell);
    while (padded.length < colCount) padded.push('');
    return `| ${padded.join(' | ')} |`;
  };

  const prefixLines = [
    ...titleLines,
    toTableRow(header),
    `| ${Array(colCount).fill('---').join(' | ')} |`,
  ];
  const prefixLength = prefixLines.join('\n').length;
  const dataRows = rows.map(toTableRow);

  if (dataRows.length === 0) return [prefixLines.join('\n')];

  const chunks: string[] = [];
  let batch: string[] = [];
  let batchLength = prefixLength;
  const flush = () => {
    if (batch.length === 0) return;
    chunks.push([...prefixLines, ...batch].join('\n'));
    batch = [];
    batchLength = prefixLength;
  };
  for (const row of dataRows) {
    if (
      batch.length > 0 &&
      batchLength + row.length + 1 > TABLE_CHUNK_TARGET_CHARS
    ) {
      flush();
    }
    batch.push(row);
    batchLength += row.length + 1;
  }
  flush();
  return chunks;
}

/** Index of the `| --- |` separator row when `content` is a table chunk
 * built by buildTableChunks (header row directly above it, at most a couple
 * of title lines before that), else -1. */
export function tableSeparatorIndex(content: string): number {
  const lines = content.split('\n');
  for (let i = 1; i < Math.min(lines.length, 5); i++) {
    if (
      /^\|.+\|$/.test(lines[i - 1].trim()) &&
      /^\|(\s*:?-{3,}:?\s*\|)+$/.test(lines[i].trim())
    ) {
      return i;
    }
  }
  return -1;
}
