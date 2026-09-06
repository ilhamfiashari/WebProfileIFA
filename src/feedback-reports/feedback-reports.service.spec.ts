import { NotFoundException } from '@nestjs/common';
import { FeedbackReportsService } from './feedback-reports.service';

describe('FeedbackReportsService', () => {
  const prisma = {
    feedbackReport: {
      create: jest.fn(),
      update: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      delete: jest.fn(),
    },
  };
  const service = new FeedbackReportsService(prisma as never);

  beforeEach(() => jest.clearAllMocks());

  it('creates a report with normalized email and trimmed message', async () => {
    prisma.feedbackReport.create.mockResolvedValue({ id: 'r1' });

    await service.create({
      email: ' Budi@Example.com ',
      name: '  Budi  ',
      type: 'Bug',
      message: '  Tombol simpan tidak berfungsi  ',
    });

    expect(prisma.feedbackReport.create).toHaveBeenCalledWith({
      data: {
        studentEmail: 'budi@example.com',
        studentName: 'Budi',
        type: 'Bug',
        message: 'Tombol simpan tidak berfungsi',
      },
    });
  });

  it('saves an attached screenshot after creating the report', async () => {
    prisma.feedbackReport.create.mockResolvedValue({ id: 'r1' });
    prisma.feedbackReport.update.mockResolvedValue({
      id: 'r1',
      screenshotName: 'screenshot.png',
    });

    const result = await service.create(
      { email: 'budi@example.com', type: 'Bug', message: 'Ada error' } as never,
      { mimetype: 'image/png', buffer: Buffer.from('fake') } as never,
    );

    expect(prisma.feedbackReport.update).toHaveBeenCalledWith({
      where: { id: 'r1' },
      data: { screenshotName: 'screenshot.png' },
    });
    expect(result).toEqual({ id: 'r1', screenshotName: 'screenshot.png' });
  });

  it('rejects an unsupported screenshot type', async () => {
    prisma.feedbackReport.create.mockResolvedValue({ id: 'r1' });

    await expect(
      service.create(
        {
          email: 'budi@example.com',
          type: 'Bug',
          message: 'Ada error',
        } as never,
        { mimetype: 'application/pdf', buffer: Buffer.from('fake') } as never,
      ),
    ).rejects.toThrow('PNG, JPG, atau WEBP');
    expect(prisma.feedbackReport.update).not.toHaveBeenCalled();
  });

  it('throws NotFoundException when updating the status of a missing report', async () => {
    prisma.feedbackReport.findUnique.mockResolvedValue(null);

    await expect(service.updateStatus('missing', 'Selesai')).rejects.toThrow(
      NotFoundException,
    );
    expect(prisma.feedbackReport.update).not.toHaveBeenCalled();
  });

  it('updates the status of an existing report', async () => {
    prisma.feedbackReport.findUnique.mockResolvedValue({ id: 'r1' });
    prisma.feedbackReport.update.mockResolvedValue({
      id: 'r1',
      status: 'Selesai',
    });

    await service.updateStatus('r1', 'Selesai');

    expect(prisma.feedbackReport.update).toHaveBeenCalledWith({
      where: { id: 'r1' },
      data: { status: 'Selesai' },
    });
  });

  it('lists reports newest first', () => {
    service.findAll();

    expect(prisma.feedbackReport.findMany).toHaveBeenCalledWith({
      orderBy: { createdAt: 'desc' },
    });
  });

  it('deletes a report and its screenshot file reference', async () => {
    prisma.feedbackReport.findUnique.mockResolvedValue({
      id: 'r1',
      screenshotName: 'screenshot.png',
    });

    await service.remove('r1');

    expect(prisma.feedbackReport.delete).toHaveBeenCalledWith({
      where: { id: 'r1' },
    });
  });
});
