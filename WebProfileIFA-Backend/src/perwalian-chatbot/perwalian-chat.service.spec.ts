import { citedSources, tidyAnswer } from './perwalian-chat.service';
import { fromBytes, normalize, toBytes } from './perwalian-embedding.service';

describe('tidyAnswer', () => {
  it('removes bold from table cells but keeps it in prose', () => {
    expect(
      tidyAnswer(
        'Daftar **KSMI**:\n| **Kode** | Nama |\n| --- | --- |\n| IF25-40301 | **Ethical Hacking** |',
      ),
    ).toBe(
      'Daftar **KSMI**:\n| Kode | Nama |\n| --- | --- |\n| IF25-40301 | Ethical Hacking |',
    );
  });

  it('unwraps an answer the model fenced as a markdown code block', () => {
    expect(tidyAnswer('```markdown\n**Jawaban**\n- satu\n```')).toBe(
      '**Jawaban**\n- satu',
    );
  });
});

describe('embedding vectors', () => {
  it('survive the round trip through the database column', () => {
    const vector = normalize([3, 4]);
    expect(Array.from(fromBytes(toBytes(vector)))).toEqual(Array.from(vector));
  });

  it('are normalized to unit length', () => {
    expect(Array.from(normalize([3, 4]))).toEqual([
      Math.fround(0.6),
      Math.fround(0.8),
    ]);
  });
});

describe('citedSources', () => {
  const sources = [
    { documentId: 'k', title: 'Sosialisasi Kurikulum 2025', page: 15 },
    { documentId: 'k', title: 'Sosialisasi Kurikulum 2025', page: 28 },
    { documentId: 'd', title: 'PERATURAN DISIPLIN MAHASISWA', page: 16 },
  ];

  it('keeps only the pages the answer cites', () => {
    expect(
      citedSources(
        'Tabel…\n\n_Sumber: Sosialisasi Kurikulum 2025, hal. 15_',
        sources,
      ),
    ).toEqual([sources[0]]);
  });

  it('understands a list of pages on one citation line', () => {
    expect(
      citedSources(
        '_Sumber: Sosialisasi Kurikulum 2025, hal. 15, 28_\n_Sumber: PERATURAN DISIPLIN MAHASISWA, hal. 16_',
        sources,
      ),
    ).toEqual(sources);
  });

  it("doesn't pair one line's title with another line's page", () => {
    expect(
      citedSources(
        '_Sumber: Sosialisasi Kurikulum 2025, hal. 15_\n_Sumber: PERATURAN DISIPLIN MAHASISWA, hal. 28_',
        sources,
      ),
    ).toEqual([sources[0]]);
  });

  it('falls back to every source when nothing is cited', () => {
    expect(citedSources('Jawaban tanpa baris sumber.', sources)).toEqual(
      sources,
    );
  });
});
