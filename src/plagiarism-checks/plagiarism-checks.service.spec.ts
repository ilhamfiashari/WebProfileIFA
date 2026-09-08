import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PlagiarismChecksService } from './plagiarism-checks.service';

jest.mock('fs', () => ({
  ...jest.requireActual('fs'),
  writeFileSync: jest.fn(),
  existsSync: jest.fn(() => true),
}));

describe('PlagiarismChecksService', () => {
  const prisma = {
    plagiarismCheckRequest: {
      findUnique: jest.fn(),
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
      prisma.plagiarismCheckRequest.findUnique.mockResolvedValue({
        id: 'req-1',
        status: 'Disetujui',
      });

      await expect(service.submit(dto, pdfFile)).rejects.toThrow(
        'Pengajuan cek plagiarisme kamu sudah disetujui dosen. Hubungi dosen pembimbing jika perlu perubahan.',
      );
      expect(prisma.plagiarismCheckRequest.update).not.toHaveBeenCalled();
    });

    it('allows resubmission while Menunggu or Perlu Revisi, updating in place and resetting status', async () => {
      prisma.plagiarismCheckRequest.findUnique.mockResolvedValue({
        id: 'req-1',
        status: 'Perlu Revisi',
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

    it('allows a revision without a new file, keeping the stored document and still notifying the admin', async () => {
      prisma.plagiarismCheckRequest.findUnique.mockResolvedValue({
        id: 'req-1',
        status: 'Perlu Revisi',
        bapDocumentName: 'BAP-lama.pdf',
      });
      prisma.plagiarismCheckRequest.update.mockResolvedValue({
        id: 'req-1',
        status: 'Menunggu',
        bapDocumentName: 'BAP-lama.pdf',
      });

      const result = await service.submit(dto, undefined);

      expect(result.status).toBe('Menunggu');
      expect(prisma.plagiarismCheckRequest.update).toHaveBeenCalledWith({
        where: { id: 'req-1' },
        data: expect.objectContaining({
          status: 'Menunggu',
          bapDocumentName: 'BAP-lama.pdf',
        }),
      });
      expect(mailer.notifyAdminNewPlagiarismCheck).toHaveBeenCalledWith(
        expect.objectContaining({ nim: student.nim }),
      );
    });
  });

  describe('getOwnFileForDownload', () => {
    it('throws when the student has no request yet', async () => {
      prisma.plagiarismCheckRequest.findUnique.mockResolvedValue(null);

      await expect(
        service.getOwnFileForDownload(student.email),
      ).rejects.toThrow(NotFoundException);
    });

    it('resolves only the caller-owned request via findByEmail', async () => {
      prisma.plagiarismCheckRequest.findUnique.mockResolvedValue({
        id: 'req-1',
        thesisStudentId: student.id,
      });

      const result = await service.getOwnFileForDownload(student.email);

      expect(thesisStudents.findByEmail).toHaveBeenCalledWith(student.email);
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
  });
});
