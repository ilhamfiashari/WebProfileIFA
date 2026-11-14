import { PrismaClient } from '@prisma/client';
import { execFileSync } from 'child_process';
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import type { PrismaService } from '../prisma/prisma.service';
import { PostsService } from './posts.service';

// Real SQLite + real migrations: version history, references and related
// posts are mostly about what ends up in the tables.
describe('posts: version history, references and related articles', () => {
  let workDir: string;
  let prisma: PrismaClient;
  let service: PostsService;

  beforeAll(() => {
    workDir = mkdtempSync(join(tmpdir(), 'posts-spec-'));
    const url = `file:${join(workDir, 'test.db')}`;
    execFileSync('npx', ['prisma', 'migrate', 'deploy'], {
      env: { ...process.env, DATABASE_URL: url },
      stdio: 'ignore',
    });
    prisma = new PrismaClient({ datasources: { db: { url } } });
  }, 60_000);

  afterAll(async () => {
    await prisma.$disconnect();
    rmSync(workDir, { recursive: true, force: true });
  });

  beforeEach(async () => {
    await prisma.postRevision.deleteMany();
    await prisma.post.deleteMany();
    await prisma.tag.deleteMany();
    service = new PostsService(prisma as unknown as PrismaService);
  });

  const draft = (slug: string, extra: object = {}) =>
    service.create({
      slug,
      title: `Judul ${slug}`,
      summary: 'Ringkasan',
      content: 'Isi awal',
      ...extra,
    });

  const revisions = (slug: string) => service.listRevisions(slug);

  describe('version history', () => {
    it('starts the history when a post is created', async () => {
      await draft('a');
      const list = await revisions('a');
      expect(list).toHaveLength(1);
      expect(list[0].label).toBe('Dibuat');
    });

    it('keeps the original when the first edit is made', async () => {
      await draft('a');
      await prisma.postRevision.deleteMany(); // a post that existed before versions did
      await service.update('a', { content: 'Isi baru' });

      const list = await revisions('a');
      expect(list.map((row) => row.source).sort()).toEqual([
        'autosave',
        'initial',
      ]);
      const initial = list.find((row) => row.source === 'initial')!;
      expect((await service.getRevision('a', initial.id)).content).toBe(
        'Isi awal',
      );
    });

    it('records nothing for a save that changes no text', async () => {
      await draft('a');
      await service.update('a', { commentsEnabled: false, tagNames: ['x'] });
      expect(await revisions('a')).toHaveLength(1);
    });

    it('folds the autosaves of one editing session into one entry', async () => {
      await draft('a');
      await service.update('a', { content: 'satu' });
      await service.update('a', { content: 'satu dua' });
      await service.update('a', { content: 'satu dua tiga' });

      const list = await revisions('a');
      expect(list.filter((row) => row.source === 'autosave')).toHaveLength(1);
      const auto = list.find((row) => row.source === 'autosave')!;
      expect((await service.getRevision('a', auto.id)).content).toBe(
        'satu dua tiga',
      );
    });

    it('keeps an explicit save as its own entry', async () => {
      await draft('a');
      await service.update('a', { content: 'satu' });
      await service.update('a', { content: 'dua', versionLabel: 'Draft' });
      await service.update('a', { content: 'tiga' });

      const list = await revisions('a');
      expect(list.some((row) => row.label === 'Draft')).toBe(true);
      // the autosave after the manual one starts a fresh entry
      expect(list.filter((row) => row.source === 'autosave').length).toBe(2);
    });

    it('drops the oldest versions beyond the cap', async () => {
      await draft('a');
      for (let i = 1; i <= 60; i += 1) {
        await service.update('a', {
          content: `versi ${i}`,
          versionLabel: `v${i}`,
        });
      }
      const list = await revisions('a');
      expect(list).toHaveLength(50);
      expect(list[0].label).toBe('v60');
    });

    it('brings back an earlier version and keeps the one it replaced', async () => {
      await draft('a');
      await service.update('a', { content: 'perubahan', versionLabel: 'v1' });
      const first = (await revisions('a')).find(
        (row) => row.label === 'Dibuat',
      )!;

      const restored = await service.restoreRevision('a', first.id);
      expect(restored.content).toBe('Isi awal');

      const list = await revisions('a');
      const kept = list.find((row) => row.label === 'Sebelum dipulihkan')!;
      expect((await service.getRevision('a', kept.id)).content).toBe(
        'perubahan',
      );
      expect(list.some((row) => row.source === 'restore')).toBe(true);
    });

    it('does not restore a version of another post', async () => {
      await draft('a');
      await draft('b');
      const ofA = (await revisions('a'))[0];
      await expect(service.restoreRevision('b', ofA.id)).rejects.toThrow(
        'not found',
      );
    });

    it('removes the history together with the post', async () => {
      await draft('a');
      await service.remove('a');
      expect(await prisma.postRevision.count()).toBe(0);
    });
  });

  describe('references', () => {
    it('stores them and returns them as an array', async () => {
      await draft('a', {
        references: [
          {
            title: 'Argon2 RFC',
            authors: 'Biryukov',
            year: '2021',
            url: 'https://example.org',
          },
        ],
      });
      const post = await service.findBySlugAny('a');
      expect(post.references).toEqual([
        {
          title: 'Argon2 RFC',
          authors: 'Biryukov',
          year: '2021',
          url: 'https://example.org',
        },
      ]);
      expect('referencesJson' in post).toBe(false);
    });

    it('replaces them on update and clears them with an empty list', async () => {
      await draft('a', { references: [{ title: 'Satu' }] });
      await service.update('a', { references: [{ title: 'Dua' }] });
      expect((await service.findBySlugAny('a')).references).toEqual([
        { title: 'Dua' },
      ]);
      await service.update('a', { references: [] });
      expect((await service.findBySlugAny('a')).references).toEqual([]);
    });

    it('leaves them alone when an update does not mention them', async () => {
      await draft('a', { references: [{ title: 'Satu' }] });
      await service.update('a', { title: 'Judul lain' });
      expect((await service.findBySlugAny('a')).references).toHaveLength(1);
    });
  });

  describe('related articles', () => {
    it('links the chosen posts and never the post itself or a missing one', async () => {
      await draft('b');
      await draft('c');
      await draft('a', { relatedSlugs: ['b', 'a', 'tidak-ada', 'c', 'b'] });
      const post = await service.findBySlugAny('a');
      expect(post.related.map((row) => row.slug).sort()).toEqual(['b', 'c']);
    });

    it('replaces the choice on update', async () => {
      await draft('b');
      await draft('c');
      await draft('a', { relatedSlugs: ['b'] });
      await service.update('a', { relatedSlugs: ['c'] });
      expect(
        (await service.findBySlugAny('a')).related.map((row) => row.slug),
      ).toEqual(['c']);
    });

    it('shows readers only published picks', async () => {
      await draft('b', { published: true });
      await draft('c'); // still a draft
      await draft('a', { published: true, relatedSlugs: ['b', 'c'] });
      const post = await service.findPublishedBySlug('a');
      expect(post.related.map((row) => row.slug)).toEqual(['b']);
    });

    it('falls back to posts sharing a tag when nothing was picked', async () => {
      await draft('b', { published: true, tagNames: ['keamanan'] });
      await draft('c', { published: true, tagNames: ['lain'] });
      await draft('a', { published: true, tagNames: ['keamanan'] });
      const post = await service.findPublishedBySlug('a');
      expect(post.related.map((row) => row.slug)).toEqual(['b']);
    });

    it('still lists published posts after the pointed-at post is deleted', async () => {
      await draft('b', { published: true });
      await draft('a', { published: true, relatedSlugs: ['b'] });
      await service.remove('b');
      expect((await service.findPublishedBySlug('a')).related).toEqual([]);
    });
  });
});
