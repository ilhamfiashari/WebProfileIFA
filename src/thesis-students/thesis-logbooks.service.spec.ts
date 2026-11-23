import { logbookBlockers } from './thesis-logbooks.service';

const note = 'Revisi Bab I sesuai arahan dosen';

describe('logbookBlockers', () => {
  it('allows a complete logbook', () => {
    expect(
      logbookBlockers({
        thesisTitle: 'Sistem Rekomendasi',
        notes: [note, note],
        pending: false,
      }),
    ).toEqual([]);
  });

  it('needs at least two recorded sessions', () => {
    expect(
      logbookBlockers({ thesisTitle: 'Judul', notes: [note], pending: false }),
    ).toEqual([
      'Logbook dapat diajukan setelah minimal 2 riwayat bimbingan tercatat.',
    ]);
  });

  it('accepts short non-empty notes and flags only blank notes or missing title', () => {
    expect(
      logbookBlockers({
        thesisTitle: '  ',
        notes: [note, 'ok', '   ', null],
        pending: false,
      }),
    ).toEqual([
      'Lengkapi judul tugas akhir pada profil terlebih dahulu.',
      'Lengkapi catatan kegiatan pada 2 riwayat bimbingan.',
    ]);
  });

  it('blocks a second submission while one is still under review', () => {
    expect(
      logbookBlockers({
        thesisTitle: 'Judul',
        notes: [note, note],
        pending: true,
      }),
    ).toEqual(['Masih ada pengajuan logbook yang menunggu validasi admin.']);
  });
});
