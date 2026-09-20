import { BadRequestException, NotFoundException } from '@nestjs/common';
import { copyFileSync } from 'fs';
import { PlagiarismChecksService } from './plagiarism-checks.service';

jest.mock('fs', () => ({
  ...jest.requireActual('fs'),
  writeFileSync: jest.fn(),
  copyFileSync: jest.fn(),
  existsSync: jest.fn(() => true),
}));

describe('PlagiarismChecksService', () => {
  const prisma = {
    plagiarismCheckRequest: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
  };
  const thesisStudents = {
    findByEmail: jest.fn(),
  };
  const mailer = {
    notifyAdminNewPlagiarismCheck: jest.fn().mockResolvedValue(undefined),
    notifyStudentPlagiarismReviewed: jest.fn().mockResolvedValue(undefined),
  };
  const service = new PlagiarismChecksService(
    prisma as never,
    thesisStudents as never,
    mailer as never,
  );

  const student = {
    id: 'stu-1',
    nim: '121140104',
    name: 'Agus',
    email: 'agus.121140104@student.itera.ac.id',
  };

  const pdfFile = {
    mimetype: 'application/pdf',
    buffer: Buffer.from('%PDF-1.4 fake'),
    originalname: 'BAP.pdf',
  } as Express.Multer.File;

  const dto = {
    email: student.email,
    driveFolderLink: 'https://drive.google.com/drive/folders/abc',
    examDate: '2026-10-01',
  };

  beforeEach(() => {
    jest.clearAllMocks();
    thesisStudents.findByEmail.mockResolvedValue(student);
    prisma.plagiarismCheckRequest.findUnique.mockResolvedValue(null);
    prisma.plagiarismCheckRequest.findFirst.mockResolvedValue(null);
  });

  describe('submit', () => {
    it('rejects when no file is provided', async () => {
      await expect(service.submit(dto, undefined)).rejects.toThrow(
        'Dokumen BAP Sidang Akhir wajib diunggah.',
      );
      expect(prisma.plagiarismCheckRequest.create).not.toHaveBeenCalled();
    });

    it('rejects a non-PDF mimetype', async () => {
      await expect(
        service.submit(dto, { ...pdfFile, mimetype: 'image/png' }),
      ).rejects.toThrow('Dokumen BAP harus berupa PDF.');
    });

    it('rejects file bytes that do not match the PDF signature', async () => {
      await expect(
        service.submit(dto, { ...pdfFile, buffer: Buffer.from('not a pdf') }),
      ).rejects.toThrow(BadRequestException);
    });

    it('creates a new Menunggu request and notifies the admin', async () => {
      prisma.plagiarismCheckRequest.create.mockResolvedValue({
        id: 'req-1',
        thesisStudentId: student.id,
        status: 'Menunggu',
      });

      const result = await service.submit(dto, pdfFile);

      expect(result).toEqual({
        id: 'req-1',
        thesisStudentId: student.id,
        status: 'Menunggu',
      });
      expect(prisma.plagiarismCheckRequest.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          thesisStudentId: student.id,
          driveFolderLink: dto.driveFolderLink,
          bapDocumentName: 'BAP.pdf',
          status: 'Menunggu',
          dosenNotes: null,
          reviewedAt: null,
        }),
      });
      expect(mailer.notifyAdminNewPlagiarismCheck).toHaveBeenCalledWith({
        nim: student.nim,
        name: student.name,
        email: student.email,
        driveFolderLink: dto.driveFolderLink,
        examDate: dto.examDate,
      });
    });

    it('blocks resubmission once the request is already Disetujui', async () => {
      prisma.plagiarismCheckRequest.findFirst.mockResolvedValue({
        id: 'req-1',
        status: 'Disetujui',
      });

      await expect(service.submit(dto, pdfFile)).rejects.toThrow(
        'Pengajuan cek plagiarisme kamu sudah disetujui dosen. Hubungi dosen pembimbing jika perlu perubahan.',
      );
      expect(prisma.plagiarismCheckRequest.update).not.toHaveBeenCalled();
      expect(prisma.plagiarismCheckRequest.create).not.toHaveBeenCalled();
    });

    it('allows resubmission while Menunggu, updating the same row in place', async () => {
      prisma.plagiarismCheckRequest.findFirst.mockResolvedValue({
        id: 'req-1',
        status: 'Menunggu',
      });
      prisma.plagiarismCheckRequest.update.mockResolvedValue({
        id: 'req-1',
        status: 'Menunggu',
      });

      const result = await service.submit(dto, pdfFile);

      expect(result.status).toBe('Menunggu');
      expect(prisma.plagiarismCheckRequest.update).toHaveBeenCalledWith({
        where: { id: 'req-1' },
        data: expect.objectContaining({ status: 'Menunggu' }),
      });
      expect(prisma.plagiarismCheckRequest.create).not.toHaveBeenCalled();
    });

    it('starts a new history row when resubmitting after Perlu Revisi', async () => {
      prisma.plagiarismCheckRequest.findFirst.mockResolvedValue({
        id: 'req-1',
        status: 'Perlu Revisi',
        bapDocumentName: 'BAP-lama.pdf',
      });
      prisma.plagiarismCheckRequest.create.mockResolvedValue({
        id: 'req-2',
        status: 'Menunggu',
      });

      const result = await service.submit(dto, pdfFile);

      expect(result.id).toBe('req-2');
      expect(prisma.plagiarismCheckRequest.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          thesisStudentId: student.id,
          status: 'Menunggu',
          bapDocumentName: 'BAP.pdf',
        }),
      });
      expect(prisma.plagiarismCheckRequest.update).not.toHaveBeenCalled();
      // A fresh file was uploaded, so nothing needed copying forward.
      expect(copyFileSync).not.toHaveBeenCalled();
    });

    it('reuses the previous document by copying it to the new row when resubmitting without a new file', async () => {
      prisma.plagiarismCheckRequest.findFirst.mockResolvedValue({
        id: 'req-1',
        status: 'Perlu Revisi',
        bapDocumentName: 'BAP-lama.pdf',
      });
      prisma.plagiarismCheckRequest.create.mockResolvedValue({
        id: 'req-2',
        status: 'Menunggu',
        bapDocumentName: 'BAP-lama.pdf',
      });

      const result = await service.submit(dto, undefined);

      expect(result.status).toBe('Menunggu');
      expect(prisma.plagiarismCheckRequest.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          status: 'Menunggu',
          bapDocumentName: 'BAP-lama.pdf',
        }),
      });
      expect(copyFileSync).toHaveBeenCalledWith(
        expect.stringContaining('req-1'),
        expect.stringContaining('req-2'),
      );
      expect(mailer.notifyAdminNewPlagiarismCheck).toHaveBeenCalledWith(
        expect.objectContaining({ nim: student.nim }),
      );
    });
  });

  describe('getOwnFileForDownload', () => {
    it('throws when the student has no request yet', async () => {
      prisma.plagiarismCheckRequest.findFirst.mockResolvedValue(null);

      await expect(
        service.getOwnFileForDownload(student.email),
      ).rejects.toThrow(NotFoundException);
    });

    it('resolves the latest request via findByEmail', async () => {
      prisma.plagiarismCheckRequest.findFirst.mockResolvedValue({
        id: 'req-2',
        thesisStudentId: student.id,
      });

      const result = await service.getOwnFileForDownload(student.email);

      expect(thesisStudents.findByEmail).toHaveBeenCalledWith(student.email);
      expect(prisma.plagiarismCheckRequest.findFirst).toHaveBeenCalledWith({
        where: { thesisStudentId: student.id },
        orderBy: { createdAt: 'desc' },
      });
      expect(result.id).toBe('req-2');
    });
  });

  describe('getHistory', () => {
    it('returns every submission for the student, newest first', async () => {
      prisma.plagiarismCheckRequest.findMany.mockResolvedValue([
        { id: 'req-2' },
        { id: 'req-1' },
      ]);

      const result = await service.getHistory(student.email);

      expect(prisma.plagiarismCheckRequest.findMany).toHaveBeenCalledWith({
        where: { thesisStudentId: student.id },
        orderBy: { createdAt: 'desc' },
      });
      expect(result).toEqual([{ id: 'req-2' }, { id: 'req-1' }]);
    });
  });

  describe('getFileForStudent', () => {
    it('throws when the row does not exist', async () => {
      prisma.plagiarismCheckRequest.findUnique.mockResolvedValue(null);

      await expect(
        service.getFileForStudent(student.email, 'missing'),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws the same not-found error when the row belongs to someone else', async () => {
      prisma.plagiarismCheckRequest.findUnique.mockResolvedValue({
        id: 'req-1',
        thesisStudentId: 'someone-else',
      });

      await expect(
        service.getFileForStudent(student.email, 'req-1'),
      ).rejects.toThrow(NotFoundException);
    });

    it('resolves a past submission owned by the caller', async () => {
      prisma.plagiarismCheckRequest.findUnique.mockResolvedValue({
        id: 'req-1',
        thesisStudentId: student.id,
      });

      const result = await service.getFileForStudent(student.email, 'req-1');

      expect(result.id).toBe('req-1');
    });
  });

  describe('review', () => {
    const existing = {
      id: 'req-1',
      status: 'Menunggu',
      thesisStudent: {
        email: student.email,
        name: student.name,
        nim: student.nim,
        notifyEmailEnabled: true,
      },
    };

    it('throws when the request does not exist', async () => {
      prisma.plagiarismCheckRequest.findUnique.mockResolvedValue(null);

      await expect(
        service.review('missing', { status: 'Disetujui' }),
      ).rejects.toThrow('Pengajuan cek plagiarisme "missing" tidak ditemukan');
    });

    it('marks Disetujui and emails the student with the approval copy', async () => {
      prisma.plagiarismCheckRequest.findUnique.mockResolvedValue(existing);
      prisma.plagiarismCheckRequest.update.mockResolvedValue({
        ...existing,
        status: 'Disetujui',
        dosenNotes: null,
      });

      const result = await service.review('req-1', { status: 'Disetujui' });

      expect(result.status).toBe('Disetujui');
      expect(mailer.notifyStudentPlagiarismReviewed).toHaveBeenCalledWith({
        to: student.email,
        studentName: student.name,
        status: 'Disetujui',
        dosenNotes: null,
      });
    });

    it('marks Perlu Revisi with dosen notes and emails the student', async () => {
      prisma.plagiarismCheckRequest.findUnique.mockResolvedValue(existing);
      prisma.plagiarismCheckRequest.update.mockResolvedValue({
        ...existing,
        status: 'Perlu Revisi',
        dosenNotes: 'Similarity 30%, revisi bab 3.',
      });

      await service.review('req-1', {
        status: 'Perlu Revisi',
        dosenNotes: '  Similarity 30%, revisi bab 3.  ',
      });

      expect(prisma.plagiarismCheckRequest.update).toHaveBeenCalledWith({
        where: { id: 'req-1' },
        data: expect.objectContaining({
          status: 'Perlu Revisi',
          dosenNotes: 'Similarity 30%, revisi bab 3.',
        }),
      });
      expect(mailer.notifyStudentPlagiarismReviewed).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'Perlu Revisi',
          dosenNotes: 'Similarity 30%, revisi bab 3.',
        }),
      );
    });

    it('skips the email when the student has no email on file', async () => {
      prisma.plagiarismCheckRequest.findUnique.mockResolvedValue({
        ...existing,
        thesisStudent: { ...existing.thesisStudent, email: null },
      });
      prisma.plagiarismCheckRequest.update.mockResolvedValue({
        ...existing,
        status: 'Disetujui',
      });

      await service.review('req-1', { status: 'Disetujui' });

      expect(mailer.notifyStudentPlagiarismReviewed).not.toHaveBeenCalled();
    });

    it('skips the email when the student turned email notifications off', async () => {
      prisma.plagiarismCheckRequest.findUnique.mockResolvedValue({
        ...existing,
        thesisStudent: { ...existing.thesisStudent, notifyEmailEnabled: false },
      });
      prisma.plagiarismCheckRequest.update.mockResolvedValue({
        ...existing,
        status: 'Disetujui',
      });

      await service.review('req-1', { status: 'Disetujui' });

      expect(mailer.notifyStudentPlagiarismReviewed).not.toHaveBeenCalled();
    });
  });
});
