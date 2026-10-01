import { formatProse } from './prose-format';

describe('formatProse', () => {
  const page = [
    'Aturan Transisi',
    'Aturan transisi berfungsi untuk menjembatani mahasiswa angkatan 2019-2024 dengan kurikulum baru',
    'tanpa merugikan masa studi. Aturan ini akan mencakup beberapa hal:',
    '● Konversi dan Ekuivalensi Mata Kuliah',
    'Untuk mata kuliah yang berubah nama, kode, atau bergeser semester, akan ada tabel konversi.',
    'Misalnya, Mata Kuliah A setara dengan Mata Kuliah B.',
    '● Pengganti Mata Kuliah Hilang',
    'Mahasiswa yang belum mengambil mata kuliah tersebut akan diarahkan',
    'pilihan.',
    'Program studi Teknik Informatika',
    '18',
  ].join('\n');

  it('splits headings, paragraphs and bullet items', () => {
    expect(formatProse(page)).toBe(
      [
        '**Aturan Transisi**',
        'Aturan transisi berfungsi untuk menjembatani mahasiswa angkatan 2019-2024 dengan kurikulum baru tanpa merugikan masa studi. Aturan ini akan mencakup beberapa hal:',
        '- **Konversi dan Ekuivalensi Mata Kuliah**\n\n  Untuk mata kuliah yang berubah nama, kode, atau bergeser semester, akan ada tabel konversi. Misalnya, Mata Kuliah A setara dengan Mata Kuliah B.',
        '- **Pengganti Mata Kuliah Hilang**\n\n  Mahasiswa yang belum mengambil mata kuliah tersebut akan diarahkan pilihan. Program studi Teknik Informatika',
      ].join('\n\n'),
    );
  });

  it('puts a bullet glyph that sits alone on its line with the next line', () => {
    expect(formatProse('Daftar:\n●\nSatu\n●\nDua')).toBe(
      'Daftar:\n\n- **Satu**\n\n- **Dua**',
    );
  });

  it('drops a lone page number', () => {
    expect(formatProse('Isi kalimat panjang yang berakhir titik.\n7')).toBe(
      'Isi kalimat panjang yang berakhir titik.',
    );
  });
});
