import { existsSync } from 'fs';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import pdfParse from 'pdf-parse';
import {
  TurnitinCertificatePdfService,
  clampCellLayout,
  fitCellText,
  wrapText,
} from './turnitin-certificate-pdf.service';

const REGULAR_FONT_CANDIDATES = [
  '/System/Library/Fonts/Supplemental/Times New Roman.ttf',
  '/usr/share/fonts/truetype/msttcorefonts/Times_New_Roman.ttf',
  '/usr/share/fonts/truetype/liberation/LiberationSerif-Regular.ttf',
  '/usr/share/fonts/truetype/liberation2/LiberationSerif-Regular.ttf',
  '/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf',
  '/usr/share/fonts/truetype/freefont/FreeSerif.ttf',
  '/usr/share/fonts/truetype/noto/NotoSerif-Regular.ttf',
];

const BOLD_FONT_CANDIDATES = [
  '/System/Library/Fonts/Supplemental/Times New Roman Bold.ttf',
  '/usr/share/fonts/truetype/msttcorefonts/Times_New_Roman_Bold.ttf',
  '/usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf',
  '/usr/share/fonts/truetype/liberation2/LiberationSerif-Bold.ttf',
  '/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf',
  '/usr/share/fonts/truetype/freefont/FreeSerifBold.ttf',
  '/usr/share/fonts/truetype/noto/NotoSerif-Bold.ttf',
];

function findTestFontPair(): { regular: string; bold: string } | null {
  const regular =
    process.env.TURNITIN_TNR_REGULAR_FONT_PATH?.trim() ||
    REGULAR_FONT_CANDIDATES.find((candidate) => existsSync(candidate));
  const bold =
    process.env.TURNITIN_TNR_BOLD_FONT_PATH?.trim() ||
    BOLD_FONT_CANDIDATES.find((candidate) => existsSync(candidate));
  if (!regular || !bold) return null;
  return { regular, bold };
}

describe('TurnitinCertificatePdfService', () => {
  const service = new TurnitinCertificatePdfService();
  const prevRegular = process.env.TURNITIN_TNR_REGULAR_FONT_PATH;
  const prevBold = process.env.TURNITIN_TNR_BOLD_FONT_PATH;
  const testFonts = findTestFontPair();

  beforeAll(() => {
    if (testFonts) {
      process.env.TURNITIN_TNR_REGULAR_FONT_PATH = testFonts.regular;
      process.env.TURNITIN_TNR_BOLD_FONT_PATH = testFonts.bold;
    }
  });

  afterAll(() => {
    if (prevRegular === undefined) {
      delete process.env.TURNITIN_TNR_REGULAR_FONT_PATH;
    } else {
      process.env.TURNITIN_TNR_REGULAR_FONT_PATH = prevRegular;
    }
    if (prevBold === undefined) {
      delete process.env.TURNITIN_TNR_BOLD_FONT_PATH;
    } else {
      process.env.TURNITIN_TNR_BOLD_FONT_PATH = prevBold;
    }
  });

  it('fits long uppercase titles inside the table cell width and height without truncation', async () => {
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.TimesRoman);
    const title =
      'PENGEMBANGAN SISTEM PRIVATE CLOUD STORAGE BERBASIS OBJECT STORAGE CEPH DENGAN INTEGRASI AUTENTIKASI DAN MONITORING KINERJA';

    const layout = fitCellText(title, font, 153, 80);
    expect(layout.lines.join(' ')).toBe(title);
    expect(layout.blockHeight).toBeLessThanOrEqual(80);
    for (const line of layout.lines) {
      expect(font.widthOfTextAtSize(line, layout.fontSize)).toBeLessThanOrEqual(
        153.5,
      );
    }
  });

  it('breaks long unbroken tokens so text never crosses cell borders', async () => {
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.TimesRoman);
    const token = 'SUPERCALIFRAGILISTICEXPIALIDOCIOUS_OBJECT_STORAGE_CEPH';

    const lines = wrapText(token, font, 12, 153);
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.join('')).toBe(token);
    for (const line of lines) {
      expect(font.widthOfTextAtSize(line, 12)).toBeLessThanOrEqual(153.5);
    }

    const clamped = clampCellLayout(
      fitCellText(token.repeat(20), font, 153, 115, [7]),
      font,
      153,
      115,
    );
    expect(clamped.blockHeight).toBeLessThanOrEqual(115);
  });

  const renderTest = testFonts ? it : it.skip;

  renderTest(
    'renders the full thesis title without ellipsis for long uppercase titles',
    async () => {
      const longTitle =
        'PENGEMBANGAN SISTEM PRIVATE CLOUD STORAGE BERBASIS OBJECT STORAGE CEPH DENGAN INTEGRASI AUTENTIKASI DAN MONITORING KINERJA';

      const pdfBuffer = await service.render(
        {
          student: {
            name: 'Luthfiandri Ardanie',
            nim: '121140001',
            thesisTitle: longTitle,
          },
          examDate: '2026-12-15T00:00:00.000Z',
          similarityPercent: 7,
          status: 'Disetujui',
          dosenNotes: null,
          reviewedAt: '2026-12-15T00:00:00.000Z',
          reviewer: 'Ilham Firman Ashari, S.Kom., M.T',
        },
        'https://ilhamfirmanashari.my.id/validasi-turnitin/sample-code',
      );

      const doc = await PDFDocument.load(pdfBuffer);
      expect(doc.getPageCount()).toBe(1);

      const parsed = await pdfParse(pdfBuffer);
      const normalizedText = parsed.text.replace(/\s+/g, ' ');
      expect(normalizedText).toContain(longTitle);
      expect(normalizedText).not.toContain('…');
      expect(normalizedText).toContain(
        'Demikian Surat keterangan ini dibuat, untuk dapat digunakan sebagaimana semestinya.',
      );
    },
  );

  renderTest(
    'expands the table cleanly and preserves extra-long thesis titles without clipping',
    async () => {
      const extraLongTitle =
        'RANCANG BANGUN ARSITEKTUR KEAMANAN JARINGAN ZERO TRUST BERBASIS MIKROSEGMENTASI DAN DETEKSI INTRUSI OTOMATIS MENGGUNAKAN MACHINE LEARNING PADA INFRASTRUKTUR CLOUD HYBRID DI INSTITUT TEKNOLOGI SUMATERA UNTUK MENDUKUNG KEBERLANGSUNGAN LAYANAN AKADEMIK';

      const pdfBuffer = await service.render(
        {
          student: {
            name: 'Mahasiswa Dengan Nama Panjang Sekali',
            nim: '121140099',
            thesisTitle: extraLongTitle,
          },
          examDate: '2026-12-15T00:00:00.000Z',
          similarityPercent: 12,
          status: 'Disetujui',
          dosenNotes: null,
          reviewedAt: '2026-12-15T00:00:00.000Z',
          reviewer: 'Ilham Firman Ashari, S.Kom., M.T',
        },
        'https://ilhamfirmanashari.my.id/validasi-turnitin/sample-code-2',
      );

      const parsed = await pdfParse(pdfBuffer);
      const normalizedText = parsed.text.replace(/\s+/g, ' ');
      expect(normalizedText).toContain(extraLongTitle);
      expect(normalizedText).not.toContain('…');
      expect(normalizedText).toContain(
        'Demikian Surat keterangan ini dibuat, untuk dapat digunakan sebagaimana semestinya.',
      );
    },
  );
});
