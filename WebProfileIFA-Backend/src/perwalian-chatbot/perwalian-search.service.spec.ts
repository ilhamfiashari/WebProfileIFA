import { buildTableChunks } from './document-extractors/table-chunker';
import { normalize } from './perwalian-embedding.service';
import {
  expandHits,
  mergeChunkContents,
  rankChunks,
  scoreChunks,
  tokenize,
} from './perwalian-search.service';

const chunk = (
  chunkIndex: number,
  content: string,
  page: number | null = 1,
  documentId = 'doc',
) => ({
  documentId,
  documentTitle: 'Kurikulum',
  page,
  chunkIndex,
  content,
});

describe('tokenize', () => {
  it('expands campus shorthand and drops filler words', () => {
    expect(tokenize('saya ingin mengambil mk pilihan KSMI apa aja ya')).toEqual(
      ['mk', 'mata', 'kuliah', 'pilihan', 'ksmi'],
    );
  });

  it('strips Indonesian clitics from longer words', () => {
    expect(tokenize('syaratnya')).toEqual(['syarat']);
  });
});

describe('scoreChunks', () => {
  it('ranks the chunk whose heading names the topic first', () => {
    const chunks = [
      chunk(0, 'Daftar Pemetaan\nJika mengulang, ambil MK pilihan pengganti'),
      chunk(1, 'Mata Kuliah Pilihan Bidang Minat KSMI\nEthical Hacking'),
      chunk(2, 'Kalender akademik semester ganjil'),
    ];
    const hits = scoreChunks(chunks, 'mk pilihan KSMI');
    expect(hits[0].chunkIndex).toBe(1);
    expect(hits.map((hit) => hit.chunkIndex)).not.toContain(2);
  });

  it('matches a synonym the document uses instead of the question', () => {
    const chunks = [
      chunk(0, 'Bentuk hukuman disiplin berat adalah pemberhentian'),
      chunk(1, 'Jadwal perwalian semester ganjil'),
    ];
    expect(scoreChunks(chunks, 'sanksi disiplin berat')[0].chunkIndex).toBe(0);
  });
});

describe('mergeChunkContents', () => {
  it('stitches chunks of one table back under a single header', () => {
    const rows = Array.from({ length: 40 }, (_, i) => [
      `IF25-${40300 + i}`,
      `Mata Kuliah Pilihan Nomor ${i}`,
      '3',
    ]);
    const parts = buildTableChunks(
      ['Pilihan KSMI'],
      ['Kode', 'Nama', 'SKS'],
      rows,
    );
    expect(parts.length).toBeGreaterThan(1);

    const merged = mergeChunkContents(parts);
    expect(merged.match(/\| Kode \| Nama \| SKS \|/g)).toHaveLength(1);
    expect(merged.match(/^\| IF25-/gm)).toHaveLength(40);
  });

  it('joins overlapping text chunks without repeating the overlap', () => {
    const merged = mergeChunkContents([
      'Aturan transisi berfungsi untuk menjembatani mahasiswa angkatan lama',
      'menjembatani mahasiswa angkatan lama dengan kurikulum baru.',
    ]);
    expect(merged).toBe(
      'Aturan transisi berfungsi untuk menjembatani mahasiswa angkatan lama dengan kurikulum baru.',
    );
  });
});

describe('expandHits', () => {
  it('widens a hit to every chunk on its page', () => {
    const chunks = [
      chunk(0, 'Kuliah Pilihan KSMI bagian pertama', 15),
      chunk(1, 'lanjutan daftar Steganografi Generatif', 15),
      chunk(2, 'halaman lain', 16),
    ];
    const hits = scoreChunks(chunks, 'pilihan KSMI');
    const [block] = expandHits(chunks, hits, 3);
    expect(block.page).toBe(15);
    expect(block.content).toContain('Steganografi Generatif');
    expect(block.content).not.toContain('halaman lain');
  });
});

describe('rankChunks', () => {
  const vector = (...values: number[]) => normalize(values);

  it('finds a chunk only the embeddings connect to the question', () => {
    const chunks = [
      { ...chunk(0, 'Kalender akademik'), vector: vector(0, 1, 0) },
      {
        ...chunk(1, 'Kecurangan dalam ujian dikenai nilai nol'),
        vector: vector(1, 0.1, 0),
      },
    ];
    const hits = rankChunks(chunks, 'nyontek dihukum apa', vector(1, 0, 0));
    expect(hits.map((hit) => hit.chunkIndex)).toEqual([1]);
  });

  it('prefers a chunk both rankings agree on', () => {
    const chunks = [
      { ...chunk(0, 'hukuman disiplin berat'), vector: vector(1, 0.2, 0) },
      { ...chunk(1, 'hukuman ringan'), vector: vector(1, 0.1, 0) },
      { ...chunk(2, 'lain'), vector: vector(0.9, 0.3, 0) },
    ];
    const hits = rankChunks(
      chunks,
      'hukuman disiplin berat',
      vector(1, 0.15, 0),
    );
    expect(hits[0].chunkIndex).toBe(0);
  });

  it('is plain BM25 when there is no query vector', () => {
    const chunks = [{ ...chunk(0, 'hukuman'), vector: vector(1, 0, 0) }];
    expect(rankChunks(chunks, 'hukuman', null)).toEqual(
      scoreChunks(chunks, 'hukuman'),
    );
  });
});
