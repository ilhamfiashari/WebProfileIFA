import { BadRequestException, NotFoundException } from '@nestjs/common';
import { TranslationsService } from './translations.service';

function makeService() {
  const prisma = {
    contentTranslation: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      upsert: jest.fn(),
      deleteMany: jest.fn(),
    },
    post: { findMany: jest.fn(), findUnique: jest.fn() },
    category: { findMany: jest.fn(), findUnique: jest.fn() },
  };
  return { prisma, service: new TranslationsService(prisma as never) };
}

describe('TranslationsService', () => {
  it('rejects unknown content types, including inherited property names', async () => {
    const { service } = makeService();
    await expect(service.listPublic('nope')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(service.listPublic('constructor')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(service.listPublic('__proto__')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('only supports known languages', async () => {
    const { service } = makeService();
    await expect(service.listPublic('post', 'fr')).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('keeps translations of unpublished records out of the public listing', async () => {
    const { prisma, service } = makeService();
    prisma.contentTranslation.findMany.mockResolvedValue([
      { entityId: 'a', fields: JSON.stringify({ title: 'Live' }) },
      { entityId: 'b', fields: JSON.stringify({ title: 'Draft' }) },
    ]);
    prisma.post.findMany.mockResolvedValue([{ id: 'a' }]);
    await expect(service.listPublic('post', 'en')).resolves.toEqual({
      a: { title: 'Live' },
    });
    expect(prisma.post.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ published: true }),
      }),
    );
  });

  it('ignores empty and malformed stored fields', async () => {
    const { prisma, service } = makeService();
    prisma.contentTranslation.findMany.mockResolvedValue([
      { entityId: 'c', fields: '{not json' },
      { entityId: 'd', fields: JSON.stringify({ name: '' }) },
    ]);
    await expect(service.listPublic('category', 'en')).resolves.toEqual({});
  });

  describe('save', () => {
    it('rejects fields outside the whitelist', async () => {
      const { prisma, service } = makeService();
      prisma.post.findUnique.mockResolvedValue({ id: 'a' });
      await expect(
        service.save('post', 'a', { slug: 'hacked' }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.contentTranslation.upsert).not.toHaveBeenCalled();
    });

    it('rejects non-text values', async () => {
      const { prisma, service } = makeService();
      prisma.post.findUnique.mockResolvedValue({ id: 'a' });
      await expect(
        service.save('post', 'a', { title: { $ne: 1 } }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('404s when the record does not exist', async () => {
      const { prisma, service } = makeService();
      prisma.post.findUnique.mockResolvedValue(null);
      await expect(
        service.save('post', 'missing', { title: 'x' }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('stores trimmed-non-empty fields only', async () => {
      const { prisma, service } = makeService();
      prisma.post.findUnique.mockResolvedValue({ id: 'a' });
      const result = await service.save('post', 'a', {
        title: 'Hello',
        summary: '   ',
      });
      expect(result).toEqual({ fields: { title: 'Hello' } });
      expect(prisma.contentTranslation.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          create: expect.objectContaining({
            fields: JSON.stringify({ title: 'Hello' }),
          }),
        }),
      );
    });

    it('deletes the row when every field is cleared', async () => {
      const { prisma, service } = makeService();
      prisma.post.findUnique.mockResolvedValue({ id: 'a' });
      await service.save('post', 'a', { title: '' });
      expect(prisma.contentTranslation.deleteMany).toHaveBeenCalled();
      expect(prisma.contentTranslation.upsert).not.toHaveBeenCalled();
    });

    it('accepts static page keys without a backing model', async () => {
      const { prisma, service } = makeService();
      await service.save('seo', 'home', { title: 'Home' });
      expect(prisma.contentTranslation.upsert).toHaveBeenCalled();
    });
  });
});
