import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { existsSync, readFileSync, rmSync } from 'fs';
import { perwalianIssueFilePath } from './perwalian-issue-storage';
import { PerwalianIssuesService } from './perwalian-issues.service';

describe('PerwalianIssuesService', () => {
  const prisma = {
    perwalianStudent: { findUnique: jest.fn() },
    perwalianIssue: {
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
    },
  };
  const service = new PerwalianIssuesService(prisma as never);
  const dto = {
    category: 'krs',
    priority: 'high',
    title: '  KRS tidak bisa disimpan  ',
    description: '  Muncul pesan error saat menekan tombol simpan KRS.  ',
  };

  beforeEach(() => jest.clearAllMocks());

  it('rejects a student who is not on the perwalian allow-list', async () => {
    prisma.perwalianStudent.findUnique.mockResolvedValue(null);

    await expect(
      service.create('budi@student.itera.ac.id', dto),
    ).rejects.toThrow(ForbiddenException);
    expect(prisma.perwalianIssue.create).not.toHaveBeenCalled();
  });

  it('creates an issue with the NIM from the allow-list and trimmed text', async () => {
    prisma.perwalianStudent.findUnique.mockResolvedValue({
      nim: '121140001',
    });
    prisma.perwalianIssue.create.mockResolvedValue({ id: 'i1' });

    await service.create(' Budi@Student.itera.ac.id ', dto);

    expect(prisma.perwalianIssue.create).toHaveBeenCalledWith({
      data: {
        studentEmail: 'budi@student.itera.ac.id',
        nim: '121140001',
        category: 'krs',
        priority: 'high',
        title: 'KRS tidak bisa disimpan',
        description: 'Muncul pesan error saat menekan tombol simpan KRS.',
      },
    });
    expect(prisma.perwalianIssue.update).not.toHaveBeenCalled();
  });

  it('stores an attachment under the issue id with a sanitized display name', async () => {
    const id = `test-${Date.now()}`;
    prisma.perwalianStudent.findUnique.mockResolvedValue({ nim: '1' });
    prisma.perwalianIssue.create.mockResolvedValue({ id });
    prisma.perwalianIssue.update.mockResolvedValue({ id });

    try {
      await service.create('budi@student.itera.ac.id', dto, {
        mimetype: 'application/pdf',
        originalname: '../../"bukti"\r\n.pdf',
        buffer: Buffer.from('%PDF-1.4'),
      } as never);

      expect(readFileSync(perwalianIssueFilePath(id, '.pdf'), 'utf8')).toBe(
        '%PDF-1.4',
      );
      expect(prisma.perwalianIssue.update).toHaveBeenCalledWith({
        where: { id },
        data: { attachmentExt: '.pdf', attachmentName: 'bukti.pdf' },
      });
    } finally {
      rmSync(perwalianIssueFilePath(id, '.pdf'), { force: true });
    }
  });

  it('rejects an unsupported attachment type before creating anything', async () => {
    prisma.perwalianStudent.findUnique.mockResolvedValue({ nim: '1' });

    await expect(
      service.create('budi@student.itera.ac.id', dto, {
        mimetype: 'image/webp',
        originalname: 'a.webp',
        buffer: Buffer.from('x'),
      } as never),
    ).rejects.toThrow('PNG, JPG, atau PDF');
    expect(prisma.perwalianIssue.create).not.toHaveBeenCalled();
  });

  it("lists only the caller's own issues, newest first", () => {
    service.findByEmail(' Budi@Student.itera.ac.id ');

    expect(prisma.perwalianIssue.findMany).toHaveBeenCalledWith({
      where: { studentEmail: 'budi@student.itera.ac.id' },
      orderBy: { createdAt: 'desc' },
    });
  });

  it("404s another student's issue the same way as a missing one", async () => {
    prisma.perwalianIssue.findUnique.mockResolvedValue({
      id: 'i1',
      studentEmail: 'orang.lain@student.itera.ac.id',
    });

    await expect(
      service.findOneForStudent('budi@student.itera.ac.id', 'i1'),
    ).rejects.toThrow(NotFoundException);
  });

  it('records the follow-up status and note', async () => {
    prisma.perwalianIssue.findUnique.mockResolvedValue({ id: 'i1' });

    await service.update('i1', {
      status: 'Diproses',
      adminNote: '  Sudah diteruskan ke bagian akademik.  ',
    });

    expect(prisma.perwalianIssue.update).toHaveBeenCalledWith({
      where: { id: 'i1' },
      data: {
        status: 'Diproses',
        adminNote: 'Sudah diteruskan ke bagian akademik.',
        reviewedAt: expect.any(Date),
      },
    });
  });

  it('deletes the issue row and leaves no attachment behind', async () => {
    prisma.perwalianIssue.findUnique.mockResolvedValue({
      id: 'missing-file',
      attachmentExt: '.png',
    });

    await service.remove('missing-file');

    expect(existsSync(perwalianIssueFilePath('missing-file', '.png'))).toBe(
      false,
    );
    expect(prisma.perwalianIssue.delete).toHaveBeenCalledWith({
      where: { id: 'missing-file' },
    });
  });
});
