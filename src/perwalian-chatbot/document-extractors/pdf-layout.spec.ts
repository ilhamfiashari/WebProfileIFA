import { type PdfTextItem, layoutPage } from './pdf-layout';

const item = (str: string, x: number, y: number, width = str.length * 4) => ({
  str,
  x,
  y,
  width,
});

/** Shaped like the curriculum handbook's elective-course pages: a title,
 * a three-line header with centred labels (and "SKS" grouping the last
 * three columns), left-aligned data rows, and a running footer. */
function electivePage(): PdfTextItem[] {
  const rows: PdfTextItem[] = [];
  const courses = [
    ['IF25-40301', 'Ethical Hacking'],
    ['IF25-40302', 'Teknologi Blockchain'],
    ['IF25-40303', 'Digital Watermarking'],
  ];
  courses.forEach(([code, name], index) => {
    const y = 263 - index * 15;
    rows.push(
      item('-', 42, y, 3),
      item(code, 64, y, 41),
      item(name, 125, y, 70),
      item('KSMI', 342, y, 18),
      item('3', 584, y, 4),
      item('0', 630, y, 4),
      item('3', 676, y, 4),
    );
  });
  return [
    item('Kuliah Pilihan Bidang Minat KSMI', 31, 342, 316),
    item('Program studi Teknik Informatika', 298, 19, 117),
    item('No', 38, 287, 11),
    item('KODE MATA ', 68, 294, 50),
    item('KULIAH', 77, 281, 30),
    item('NAMA MATA KULIAH', 171, 287, 82),
    item('KELOMPOK', 329, 287, 45),
    item('PREREQUISITE', 413, 287, 60),
    item('SKS', 624, 296, 15),
    item('TEORI', 573, 279, 26),
    item('PRAKTIKUM', 608, 279, 48),
    item('TOTAL', 665, 279, 26),
    ...rows,
  ];
}

describe('layoutPage', () => {
  it('rebuilds a positioned table with its title, merged header and rows', () => {
    const segments = layoutPage(electivePage());
    const table = segments.find((segment) => segment.kind === 'table');

    expect(table).toEqual({
      kind: 'table',
      title: ['Kuliah Pilihan Bidang Minat KSMI'],
      header: [
        'No',
        'KODE MATA KULIAH',
        'NAMA MATA KULIAH',
        'KELOMPOK',
        'SKS TEORI',
        'SKS PRAKTIKUM',
        'SKS TOTAL',
      ],
      rows: [
        ['-', 'IF25-40301', 'Ethical Hacking', 'KSMI', '3', '0', '3'],
        ['-', 'IF25-40302', 'Teknologi Blockchain', 'KSMI', '3', '0', '3'],
        ['-', 'IF25-40303', 'Digital Watermarking', 'KSMI', '3', '0', '3'],
      ],
    });
  });

  it('drops a short running footer on a page that has a table', () => {
    const segments = layoutPage(electivePage());
    expect(segments.some((segment) => segment.kind === 'text')).toBe(false);
  });

  it('keeps plain pages as text, one visual line per line', () => {
    const segments = layoutPage([
      item('Pasal 12', 40, 500),
      item('Macam-macam hukuman:', 40, 480),
    ]);
    expect(segments).toEqual([
      { kind: 'text', text: 'Pasal 12\nMacam-macam hukuman:' },
    ]);
  });

  it('joins glyph-by-glyph runs into words, splitting only on real spaces', () => {
    const glyphs = [...'Bahwa'].map((ch, i) => item(ch, 100 + i * 6, 300, 5));
    const space = item(' ', 131, 300, 2);
    const next = [...'Institut'].map((ch, i) => item(ch, 136 + i * 6, 300, 5));
    const [segment] = layoutPage([...glyphs, space, ...next]);
    expect(segment).toEqual({ kind: 'text', text: 'Bahwa Institut' });
  });

  it('re-attaches list markers drawn after the page text to their items', () => {
    const [segment] = layoutPage([
      item('Teguran lisan;', 61, 223, 60),
      item('Teguran tertulis;', 61, 205, 70),
      item('a.', 45, 224, 7),
      item('b.', 45, 206, 8),
    ]);
    expect(segment).toEqual({
      kind: 'text',
      text: 'a. Teguran lisan;\nb. Teguran tertulis;',
    });
  });

  it('strips control characters out of extracted text', () => {
    const [segment] = layoutPage([item('Pasal\u0000 1', 40, 500)]);
    expect(segment).toEqual({ kind: 'text', text: 'Pasal 1' });
  });
});
