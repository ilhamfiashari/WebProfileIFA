import ExcelJS from 'exceljs';
import { normalizeXlsxBuffer } from '../../common/xlsx-compat';

// Keeping LlamaIndex's `Document` constructor as a parameter (instead of a
// static `import { Document } from "llamaindex"` here) keeps the ESM
// dynamic-import boundary contained to quality-index.service.ts alone — see
// that file's module-level comment for why.
type DocumentCtor = new (init: {
  id_: string;
  text: string;
  metadata?: Record<string, unknown>;
}) => unknown;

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

/** No XLSX reader ships with @llamaindex/readers, so this hand-rolls
 * buffer → plain text via the backend's existing exceljs dependency (same
 * normalizeXlsxBuffer repair step Perwalian's Google Sheets extractor
 * uses). Every sheet becomes a tab-separated block prefixed with its name;
 * LlamaIndex's own default SentenceSplitter does the chunking once this
 * text is handed off as one Document. */
export async function extractXlsxDocument(
  buffer: Buffer,
  id: string,
  title: string,
  DocumentCtor: DocumentCtor,
  metadata: Record<string, unknown> = {},
): Promise<{ document: InstanceType<DocumentCtor>; sheetCount: number }> {
  const normalized = await normalizeXlsxBuffer(buffer);
  const workbook = new ExcelJS.Workbook();
  try {
    await workbook.xlsx.load(normalized as never);
  } catch (error) {
    throw new Error(
      `Gagal membaca spreadsheet: ${error instanceof Error ? error.message : String(error)}`,
    );
  }

  const sections: string[] = [];
  for (const sheet of workbook.worksheets) {
    const rows: string[] = [];
    sheet.eachRow({ includeEmpty: false }, (row) => {
      const values = row.values as unknown[];
      const cells = values
        .slice(1)
        .map((value) => cellToString(value as ExcelJS.CellValue).trim());
      if (cells.some((cell) => cell !== '')) rows.push(cells.join('\t'));
    });
    if (rows.length === 0) continue;
    sections.push(`Sheet: ${sheet.name}\n${rows.join('\n')}`);
  }

  const text = sections.join('\n\n');
  const document = new DocumentCtor({
    id_: id,
    text,
    metadata: { ...metadata, title },
  });
  return { document, sheetCount: workbook.worksheets.length };
}
