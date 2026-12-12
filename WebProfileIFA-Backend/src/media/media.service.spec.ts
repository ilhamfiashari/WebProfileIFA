import { ConflictException, NotFoundException } from '@nestjs/common';
import { mkdtempSync, writeFileSync, existsSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { MediaService } from './media.service';

const dir = mkdtempSync(join(tmpdir(), 'media-'));
jest.mock('../uploads/image-storage', () => {
  const actual = jest.requireActual<typeof import('../uploads/image-storage')>(
    '../uploads/image-storage',
  );
  return {
    ...actual,
    imageFilePath: (name: string) => join(dir, name),
    listImageUploads: () =>
      ['aaa-111.png', 'bbb-222.jpg'].map((filename) => ({
        filename,
        url: `/uploads/image/${filename}`,
        uploadedAt: '2026-09-01T00:00:00.000Z',
      })),
  };
});

function setup() {
  const empty = () => jest.fn().mockResolvedValue([]);
  const prisma = {
    mediaMeta: { findMany: empty(), upsert: jest.fn(), deleteMany: jest.fn() },
    post: { findMany: jest.fn().mockResolvedValue([]) },
    project: { findMany: empty() },
    course: { findMany: empty() },
    certification: { findMany: empty() },
    experience: { findMany: empty() },
    thesisProgress: { findMany: empty() },
    plagiarismCheckRequest: { findMany: empty() },
    thesisDocument: { findMany: empty() },
    courseMaterialFile: { findMany: empty() },
  };
  return { prisma, service: new MediaService(prisma as never) };
}

beforeAll(() => {
  writeFileSync(join(dir, 'aaa-111.png'), Buffer.alloc(2048));
  writeFileSync(join(dir, 'bbb-222.jpg'), Buffer.alloc(1024));
});

describe('MediaService', () => {
  it('lists images with size, and counts each kind', async () => {
    const { service } = setup();
    const result = await service.list({});
    expect(result.total).toBe(2);
    expect(result.counts).toEqual({ all: 2, image: 2, document: 0, drive: 0 });
    expect(result.items.find((item) => item.name === 'aaa-111.png')?.size).toBe(
      2048,
    );
    expect(result.storage.usedBytes).toBe(3072);
  });

  it('includes students’ files and Drive links, with who they belong to', async () => {
    const { prisma, service } = setup();
    prisma.thesisProgress.findMany.mockResolvedValue([
      {
        id: 'p1',
        date: new Date('2026-09-10T00:00:00Z'),
        fileName: 'laporan.pdf',
        driveLink: 'https://drive.google.com/x',
        createdAt: new Date('2026-09-11T00:00:00Z'),
        thesisStudent: { name: 'Ada', nim: '1' },
      },
    ]);
    const result = await service.list({ type: 'drive' });
    expect(result.items).toHaveLength(1);
    expect(result.items[0]).toMatchObject({
      kind: 'drive',
      owner: 'Ada',
      url: 'https://drive.google.com/x',
    });
    const docs = await service.list({ type: 'document' });
    expect(docs.items[0]).toMatchObject({ name: 'laporan.pdf', ext: 'pdf' });
  });

  it('searches names and owners', async () => {
    const { service } = setup();
    expect((await service.list({ q: 'aaa' })).total).toBe(1);
    expect((await service.list({ q: 'nothing-here' })).total).toBe(0);
  });

  it('refuses names that are not our own upload filenames', async () => {
    const { service } = setup();
    await expect(
      service.deleteImage('../../etc/passwd'),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      service.updateImage('missing-999.png', {}),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('will not delete an image a post still shows', async () => {
    const { prisma, service } = setup();
    prisma.post.findMany.mockResolvedValue([
      { title: 'Hello', image: '/uploads/image/aaa-111.png', content: '' },
    ]);
    await expect(service.deleteImage('aaa-111.png')).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(existsSync(join(dir, 'aaa-111.png'))).toBe(true);
  });

  it('deletes an unused image and its details', async () => {
    const { prisma, service } = setup();
    await expect(service.deleteImage('bbb-222.jpg')).resolves.toEqual({
      deleted: true,
    });
    expect(existsSync(join(dir, 'bbb-222.jpg'))).toBe(false);
    expect(prisma.mediaMeta.deleteMany).toHaveBeenCalledWith({
      where: { filename: 'bbb-222.jpg' },
    });
  });

  it('saves alt text and description, trimmed', async () => {
    const { prisma, service } = setup();
    await service.updateImage('aaa-111.png', {
      altText: ' Gedung D ',
      description: '',
    });
    expect(prisma.mediaMeta.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: {
          filename: 'aaa-111.png',
          altText: 'Gedung D',
          description: null,
        },
      }),
    );
  });
});
