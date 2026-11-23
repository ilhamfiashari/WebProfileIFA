import { PDFDocument, StandardFonts } from 'pdf-lib';
import pdfParse from 'pdf-parse';
import {
  ThesisApprovalLetterPdfService,
  layoutThesisTitle,
} from './thesis-approval-letter-pdf.service';

describe('ThesisApprovalLetterPdfService', () => {
  it('wraps long thesis titles across multiple lines instead of truncating them', async () => {
    const service = new ThesisApprovalLetterPdfService();
    const longTitle =
      'Rancang Bangun Sistem Informasi Monitoring Bimbingan Tugas Akhir Berbasis Web dengan Analisis Keamanan Aplikasi dan Integrasi Notifikasi Otomatis';

    const pdfBuffer = await service.render(
      {
        student: {
          name: 'Budi Santoso',
          nim: '121140001',
          thesisTitle: longTitle,
        },
        type: 'proposal',
        issuedDate: '2026-11-23T00:00:00.000Z',
      },
      'https://ilhamfirmanashari.my.id/validasi-persetujuan/sample-code',
      null,
    );

    const doc = await PDFDocument.load(pdfBuffer);
    expect(doc.getPageCount()).toBe(1);

    const parsed = await pdfParse(pdfBuffer);
    const normalizedText = parsed.text.replace(/\s+/g, ' ');
    expect(normalizedText).toContain(longTitle);
    expect(normalizedText).not.toContain('…');
    expect(normalizedText).toContain('Pembimbing Tugas Akhir I');
    expect(normalizedText).toContain('Ilham Firman Ashari, S.Kom., M.T.');
    expect(normalizedText).toContain('Pembimbing Tugas Akhir II');
  });

  it('keeps single-line titles at standard size and wraps multi-line titles within bounds', async () => {
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.TimesRoman);

    const shortLayout = layoutThesisTitle('Analisis Keamanan Web', font, 258);
    expect(shortLayout.lines).toEqual(['Analisis Keamanan Web']);
    expect(shortLayout.fontSize).toBe(12);

    const longLayout = layoutThesisTitle(
      'Implementasi Deteksi Anomali Lalu Lintas Jaringan Menggunakan Machine Learning pada Infrastruktur Kampus',
      font,
      258,
    );
    expect(longLayout.lines.length).toBeGreaterThan(1);
    for (const line of longLayout.lines) {
      expect(
        font.widthOfTextAtSize(line, longLayout.fontSize),
      ).toBeLessThanOrEqual(258.5);
    }
  });
});
