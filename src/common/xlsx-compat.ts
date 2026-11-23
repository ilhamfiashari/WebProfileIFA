import JSZip from 'jszip';

const MAIN_NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';

function findMainNsPrefix(xml: string): string | null {
  const target = `="${MAIN_NS}"`;
  let from = 0;
  while (from < xml.length) {
    const idx = xml.indexOf(target, from);
    if (idx === -1) return null;
    const prefixStart = xml.lastIndexOf('xmlns:', idx);
    if (prefixStart !== -1) {
      const candidate = xml.slice(prefixStart + 'xmlns:'.length, idx);
      if (/^[A-Za-z0-9]+$/.test(candidate)) return candidate;
    }
    from = idx + target.length;
  }
  return null;
}

/**
 * Some xlsx generators (seen from a real faculty scheduling export, likely
 * a lightweight non-Excel writer) bind the main SpreadsheetML namespace to
 * a custom prefix — `<x:workbook xmlns:x=".../spreadsheetml/2006/main">`
 * throughout every part — instead of leaving it as the default namespace.
 * The file is valid XML and Excel opens it without complaint, but ExcelJS's
 * lightweight SAX parser matches tag names literally ("workbook", never
 * "x:workbook") and silently produces a broken model, surfacing as
 * "Cannot read properties of undefined". Rebinding that one namespace to
 * the default is a no-op for every normally-generated file.
 *
 * The same export also emits a structured-table part (`xl/tables/*.xml`)
 * referenced via `<tableParts>` — ExcelJS's table reconciliation is far
 * more fragile than its plain cell parsing against non-Excel writers, and
 * we only ever need the cell values here, so that reference is dropped
 * entirely rather than repaired.
 */
export async function normalizeXlsxBuffer(buffer: Buffer): Promise<Buffer> {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(buffer);
  } catch {
    return buffer; // not a zip at all — let ExcelJS's own error handling report it
  }

  let changed = false;
  await Promise.all(
    Object.values(zip.files).map(async (entry) => {
      if (entry.dir || !entry.name.endsWith('.xml')) return;
      let text = await entry.async('string');
      const original = text;

      const prefix = findMainNsPrefix(text);
      if (prefix) {
        text = text
          .replaceAll(`xmlns:${prefix}="${MAIN_NS}"`, `xmlns="${MAIN_NS}"`)
          .replaceAll(`<${prefix}:`, '<')
          .replaceAll(`</${prefix}:`, '</');
      }

      text = text
        .replace(/<tableParts[^>]*>[\s\S]*?<\/tableParts>/g, '')
        .replace(/<tableParts[^/]*\/>/g, '');

      if (text !== original) {
        zip.file(entry.name, text);
        changed = true;
      }
    }),
  );

  if (!changed) return buffer;
  return zip.generateAsync({ type: 'nodebuffer' });
}
