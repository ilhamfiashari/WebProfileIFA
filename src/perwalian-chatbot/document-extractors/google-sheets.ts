import ExcelJS from 'exceljs';
import { normalizeXlsxBuffer } from '../../common/xlsx-compat';
import { extractGoogleFileId, fetchGoogleExport } from './google-fetch';
import { type ExtractedChunk, chunkText } from './text-chunker';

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

/**
 * Downloads the whole spreadsheet (every tab, not just the one that happens
 * to be active — `export?format=xlsx` with no `gid` returns the full
 * workbook) and reads it with the same ExcelJS + namespace-repair pipeline
 * already used for the seminar-schedule import. One chunk group per sheet,
 * prefixed with its tab name, so a citation can say which sheet an answer
 * came from.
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
    const lines: string[] = [];
    sheet.eachRow({ includeEmpty: false }, (row) => {
      const values = row.values as unknown[];
      const cells = values
        .slice(1)
        .map((value) => cellToString(value as ExcelJS.CellValue));
      const line = cells
        .join(' | ')
        .replace(/\s*\|(\s*\|)+/g, ' | ')
        .trim();
      if (line) lines.push(line);
    });
    if (lines.length === 0) continue;

    const sheetText = `Sheet: ${sheet.name}\n${lines.join('\n')}`;
    for (const content of chunkText(sheetText)) {
      chunks.push({ chunkIndex: chunks.length, page: null, content });
    }
  }

  return { chunks, pageCount: workbook.worksheets.length || null };
}
