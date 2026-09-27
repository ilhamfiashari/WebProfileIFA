import ExcelJS from 'exceljs';
import { normalizeXlsxBuffer } from '../../common/xlsx-compat';
import { extractGoogleFileId, fetchGoogleExport } from './google-fetch';
import { type ExtractedChunk } from './text-chunker';

// Table chunks are grouped by row count (see buildSheetChunks below), not by
// chunkText's plain char-count splitter — a table needs its header row
// re-stated in every chunk, which a generic text splitter doesn't know to do.
const TABLE_CHUNK_TARGET_CHARS = 900;

/** Same cell-value unwrapping as the seminar-schedule importer (rich text,
 * formula results, dates, …), rendered for a chat answer rather than a
 * lookup key. */
function cellToString(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) return value.toLocaleDateString('id-ID');
  if (typeof value === 'object') {
    if ('richText' in value)
      return value.richText.map((part) => part.text).join('');
    if ('text' in value) return String(value.text);
    if ('result' in value) {
      const result: unknown = value.result;
      if (
        typeof result === 'string' ||
        typeof result === 'number' ||
        typeof result === 'boolean'
      ) {
        return String(result);
      }
      if (result instanceof Date) return result.toLocaleDateString('id-ID');
      return '';
    }
    return '';
  }
  return String(value).trim();
}

/** A literal "|" or line break inside a cell would otherwise be read as a
 * new table column/row and corrupt the Markdown table syntax. */
function escapeCell(value: string): string {
  return value.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ').trim();
}

/** Builds one sheet's rows into a real GFM Markdown table, split into
 * chunks that each re-state the header + separator row — so every chunk is
 * a standalone, valid table on its own (a citation or the LLM only ever
 * sees one chunk at a time, never the whole sheet). */
function buildSheetChunks(sheetName: string, rows: string[][]): string[] {
  const colCount = Math.max(...rows.map((row) => row.length));
  const toTableRow = (cells: string[]) => {
    const padded = cells.slice(0, colCount);
    while (padded.length < colCount) padded.push('');
    return `| ${padded.join(' | ')} |`;
  };

  const header = toTableRow(rows[0]);
  const separator = `| ${Array(colCount).fill('---').join(' | ')} |`;
  const prefixLines = [`Sheet: ${sheetName}`, header, separator];
  const prefixLength = prefixLines.join('\n').length;
  const dataRows = rows.slice(1).map(toTableRow);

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

/**
 * Downloads the whole spreadsheet (every tab, not just the one that happens
 * to be active — `export?format=xlsx` with no `gid` returns the full
 * workbook) and reads it with the same ExcelJS + namespace-repair pipeline
 * already used for the seminar-schedule import. Each sheet becomes one or
 * more Markdown-table chunks, prefixed with its tab name, so a citation can
 * say which sheet an answer came from and render as a real, readable table
 * instead of a wall of pipe-separated text.
 */
export async function extractGoogleSheetsChunks(url: string): Promise<{
  chunks: ExtractedChunk[];
  pageCount: number | null;
}> {
  const id = extractGoogleFileId(url, 'google_sheets');
  const buffer = await fetchGoogleExport(
    `https://docs.google.com/spreadsheets/d/${id}/export?format=xlsx`,
  );

  const normalized = await normalizeXlsxBuffer(buffer);
  const workbook = new ExcelJS.Workbook();
  try {
    await workbook.xlsx.load(normalized as never);
  } catch (error) {
    throw new Error(
      `Failed to read the spreadsheet: ${error instanceof Error ? error.message : String(error)}`,
    );
  }

  const chunks: ExtractedChunk[] = [];
  for (const sheet of workbook.worksheets) {
    const rows: string[][] = [];
    sheet.eachRow({ includeEmpty: false }, (row) => {
      const values = row.values as unknown[];
      const cells = values
        .slice(1)
        .map((value) => escapeCell(cellToString(value as ExcelJS.CellValue)));
      if (cells.some((cell) => cell !== '')) rows.push(cells);
    });
    if (rows.length === 0) continue;

    for (const content of buildSheetChunks(sheet.name, rows)) {
      chunks.push({ chunkIndex: chunks.length, page: null, content });
    }
  }

  return { chunks, pageCount: workbook.worksheets.length || null };
}
