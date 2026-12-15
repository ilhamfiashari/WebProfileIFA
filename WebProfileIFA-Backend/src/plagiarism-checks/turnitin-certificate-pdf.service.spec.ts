import { PDFDocument } from 'pdf-lib';
import pdfParse from 'pdf-parse';
import { TurnitinCertificatePdfService } from './turnitin-certificate-pdf.service';

describe('TurnitinCertificatePdfService', () => {
  const service = new TurnitinCertificatePdfService();

  it('renders the full thesis title without ellipsis for long uppercase titles', async () => {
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
  });

  it('expands the table cleanly and preserves extra-long thesis titles without clipping', async () => {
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
  });
});
