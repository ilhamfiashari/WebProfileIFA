import ExcelJS from 'exceljs';
import JSZip from 'jszip';
import { normalizeXlsxBuffer } from './xlsx-compat';

/** Reproduces the exact shape of a real faculty schedule export that broke
 * ExcelJS: every SpreadsheetML part binds the main namespace to a custom
 * `x:` prefix instead of the default namespace, and the sheet references a
 * structured table part via `<tableParts>`. */
async function prefixedNamespaceWorkbookBuffer(): Promise<Buffer> {
  const zip = new JSZip();
  const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const RELS_NS =
    'http://schemas.openxmlformats.org/package/2006/relationships';
  const REL_TYPE =
    'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="utf-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml" /><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml" /><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml" /><Override PartName="/xl/tables/table1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.table+xml" /></Types>`,
  );
  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="utf-8"?><Relationships xmlns="${RELS_NS}"><Relationship Type="${REL_TYPE}/officeDocument" Target="/xl/workbook.xml" Id="R1" /></Relationships>`,
  );
  zip.file(
    'xl/workbook.xml',
    `<?xml version="1.0" encoding="utf-8"?><x:workbook xmlns:x="${NS}"><x:sheets><x:sheet name="Jadwal" sheetId="1" r:id="R2" xmlns:r="${REL_TYPE}" /></x:sheets></x:workbook>`,
  );
  zip.file(
    'xl/_rels/workbook.xml.rels',
    `<?xml version="1.0" encoding="utf-8"?><Relationships xmlns="${RELS_NS}"><Relationship Type="${REL_TYPE}/worksheet" Target="/xl/worksheets/sheet1.xml" Id="R2" /></Relationships>`,
  );
  zip.file(
    'xl/worksheets/_rels/sheet1.xml.rels',
    `<?xml version="1.0" encoding="utf-8"?><Relationships xmlns="${RELS_NS}"><Relationship Type="${REL_TYPE}/table" Target="/xl/tables/table1.xml" Id="R3" /></Relationships>`,
  );
  zip.file(
    'xl/worksheets/sheet1.xml',
    `<?xml version="1.0" encoding="utf-8"?><x:worksheet xmlns:x="${NS}"><x:sheetData><x:row r="1"><x:c r="A1" t="str"><x:v>Date</x:v></x:c><x:c r="B1" t="str"><x:v>Start Time</x:v></x:c></x:row><x:row r="2"><x:c r="A2" t="str"><x:v>Senin, 08 Juni 2026</x:v></x:c><x:c r="B2" t="str"><x:v>08:00</x:v></x:c></x:row></x:sheetData><x:tableParts count="1"><x:tablePart r:id="R3" xmlns:r="${REL_TYPE}" /></x:tableParts></x:worksheet>`,
  );
  zip.file(
    'xl/tables/table1.xml',
    `<?xml version="1.0" encoding="utf-8"?><x:table id="1" name="JadwalTable" displayName="JadwalTable" ref="A1:B2" headerRowCount="1" xmlns:x="${NS}"><x:tableColumns count="2"><x:tableColumn id="1" name="Date" /><x:tableColumn id="2" name="Start Time" /></x:tableColumns></x:table>`,
  );

  return zip.generateAsync({ type: 'nodebuffer' });
}

describe('normalizeXlsxBuffer', () => {
  it('rewrites a custom-prefixed main namespace so ExcelJS can read it', async () => {
    const buffer = await prefixedNamespaceWorkbookBuffer();
    const normalized = await normalizeXlsxBuffer(buffer);

    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(normalized as never);
    const sheet = workbook.worksheets[0];

    expect(sheet.getCell('A1').value).toBe('Date');
    expect(sheet.getCell('A2').value).toBe('Senin, 08 Juni 2026');
    expect(sheet.getCell('B2').value).toBe('08:00');
  });

  it('leaves a normally-generated workbook untouched', async () => {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Jadwal');
    sheet.addRow(['Date', 'Start Time']);
    sheet.addRow(['Senin, 08 Juni 2026', '08:00']);
    const buffer = (await workbook.xlsx.writeBuffer()) as Buffer;

    const normalized = await normalizeXlsxBuffer(buffer);
    expect(normalized).toBe(buffer);
  });
});
