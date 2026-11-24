import { ThesisLogbookPdfService } from './thesis-logbook-pdf.service';

describe('ThesisLogbookPdfService', () => {
  it('renders a PDF cleanly even when title, name, or session activity contains newlines and non-WinAnsi symbols', async () => {
    const service = new ThesisLogbookPdfService();
    const buffer = await service.render(
      {
        student: {
          name: 'Handialrizky\n🚀',
          nim: '123140012\t',
          thesisTitle:
            'Sistem Deteksi\nAnomali Jaringan → Berbasis Deep Learning 🎉\r\nStudi Kasus Kampus',
        },
        sessions: [
          {
            date: '2026-11-23T00:00:00.000Z',
            activity:
              'Bab I - Pendahuluan\nRevisi latar belakang ✅ → tambah sitasi',
          },
          {
            date: '2026-11-24T00:00:00.000Z',
            activity: 'Bab II\r\nTinjauan Pustaka ≤ 2026',
          },
        ],
      },
      'https://ilhamfirmanashari.my.id/validasi-logbook/test-token',
    );

    expect(Buffer.isBuffer(buffer)).toBe(true);
    expect(buffer.subarray(0, 5).toString('ascii')).toBe('%PDF-');
  });
});
