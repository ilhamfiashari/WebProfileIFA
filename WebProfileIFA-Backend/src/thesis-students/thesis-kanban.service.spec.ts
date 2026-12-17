import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { ThesisKanbanService } from './thesis-kanban.service';

describe('ThesisKanbanService', () => {
  const studentA = {
    id: 'stu-a',
    nim: '121140001',
    name: 'Budi Mahasiswa',
    email: 'budi@student.itera.ac.id',
    thesisTitle: 'Analisis Steganografi Citra Digital',
    scheme: 'Reguler',
    status: 'Berjalan',
  };

  const capstoneStudent = {
    id: 'stu-cap-1',
    nim: '122128123',
    name: 'Edi Mulyadi',
    email: 'edi@student.itera.ac.id',
    thesisTitle: 'Sistem Monitoring Smart Campus Berbasis IoT',
    scheme: 'Capstone',
    status: 'Berjalan',
  };

  const makeMocks = (activeStudent = studentA) => {
    const prisma = {
      thesisStudent: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        findMany: jest.fn(),
      },
      thesisDocument: {
        findFirst: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
      },
      thesisProgress: {
        findFirst: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
      },
      thesisKanbanTeamMember: {
        count: jest.fn().mockResolvedValue(0),
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
        create: jest.fn(),
        delete: jest.fn(),
      },
      thesisKanbanAttachment: {
        create: jest.fn(),
        delete: jest.fn(),
      },
      thesisKanbanCard: {
        count: jest.fn(),
        findFirst: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      thesisKanbanChecklistItem: {
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      thesisKanbanComment: {
        create: jest.fn(),
      },
      thesisKanbanActivity: {
        create: jest.fn(),
        findMany: jest.fn(),
      },
      $transaction: jest.fn(),
    };
    const thesisStudents = {
      findByEmail: jest.fn().mockResolvedValue(activeStudent),
    };
    const service = new ThesisKanbanService(
      prisma as never,
      thesisStudents as never,
    );
    return { prisma, thesisStudents, service };
  };

  it('creates a card, sanitizes labels/links, and logs card_created activity', async () => {
    const { prisma, service } = makeMocks();
    prisma.thesisKanbanCard.count.mockResolvedValue(0);
    prisma.thesisKanbanCard.findFirst.mockResolvedValue(null);
    prisma.thesisKanbanCard.create.mockResolvedValue({
      id: 'card-1',
      thesisStudentId: studentA.id,
      column: 'in_progress',
      position: 0,
      title: 'Implementasi Modul LSB',
      description: 'Mengerjakan enkripsi bit akhir.',
      priority: 'high',
      category: 'Implementasi',
      labels: JSON.stringify([{ text: 'Python', color: 'blue' }]),
      assignees: '[]',
      dueDate: null,
      referenceLink: 'https://github.com/example/repo',
      createdByRole: 'student',
      createdAt: new Date(),
      updatedAt: new Date(),
      checklists: [],
      comments: [],
      attachments: [],
    });

    const card = await service.createMyCard(studentA.email, {
      title: '  Implementasi Modul LSB  ',
      description: 'Mengerjakan enkripsi bit akhir.',
      column: 'in_progress',
      priority: 'high',
      category: 'Implementasi',
      labels: [{ text: 'Python', color: 'blue' }],
      referenceLink: 'https://github.com/example/repo',
    });

    expect(card.title).toBe('Implementasi Modul LSB');
    expect(card.labels).toEqual([{ text: 'Python', color: 'blue' }]);
    expect(prisma.thesisKanbanActivity.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          thesisStudentId: studentA.id,
          action: 'card_created',
          actorRole: 'student',
          toColumn: 'in_progress',
        }),
      }),
    );
  });

  it('rejects javascript: URLs in referenceLink', async () => {
    const { prisma, service } = makeMocks();
    prisma.thesisKanbanCard.count.mockResolvedValue(0);
    prisma.thesisKanbanCard.findFirst.mockResolvedValue(null);

    await expect(
      service.createMyCard(studentA.email, {
        title: 'XSS test',
        referenceLink: 'javascript:alert(1)',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.thesisKanbanCard.create).not.toHaveBeenCalled();
  });

  it('prevents IDOR by rejecting updates to another student card', async () => {
    const { prisma, service } = makeMocks();
    prisma.thesisKanbanCard.findFirst.mockResolvedValue(null);

    await expect(
      service.updateMyCard(studentA.email, 'other-student-card', {
        title: 'Hacked',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.thesisKanbanCard.update).not.toHaveBeenCalled();
  });

  it('blocks uninvited student from accessing another Capstone board via ownerId', async () => {
    const { prisma, service } = makeMocks(studentA);
    prisma.thesisKanbanTeamMember.findFirst.mockResolvedValue(null);

    await expect(
      service.getMyBoard(studentA.email, capstoneStudent.id),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects Capstone team invitation for non-Capstone (Reguler) students', async () => {
    const { service } = makeMocks(studentA);

    await expect(
      service.inviteCapstoneMember(studentA.email, {
        email: 'teammate@student.itera.ac.id',
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('allows attaching an existing ThesisDocument without uploading a new file', async () => {
    const { prisma, service } = makeMocks(capstoneStudent);
    prisma.thesisKanbanCard.findFirst.mockResolvedValue({
      id: 'card-cap-1',
      thesisStudentId: capstoneStudent.id,
      title: 'Finalisasi Bab I',
      checklists: [],
      comments: [],
      attachments: [],
    });
    prisma.thesisDocument.findFirst.mockResolvedValue({
      id: 'doc-1',
      thesisStudentId: capstoneStudent.id,
      category: 'Bab I - Pendahuluan',
      title: 'Draft Bab I Capstone',
      driveLink: 'https://drive.google.com/file/d/abc123/view',
    });
    prisma.thesisKanbanAttachment.create.mockResolvedValue({
      id: 'att-1',
      cardId: 'card-cap-1',
      sourceType: 'thesis_document',
      sourceId: 'doc-1',
      title: 'Draft Bab I Capstone',
      url: 'https://drive.google.com/file/d/abc123/view',
      category: 'Bab I - Pendahuluan',
      addedByRole: 'student',
      addedByName: capstoneStudent.name,
      createdAt: new Date(),
    });

    const att = await service.addMyAttachment(capstoneStudent.email, 'card-cap-1', {
      sourceType: 'thesis_document',
      sourceId: 'doc-1',
    });

    expect(att.sourceType).toBe('thesis_document');
    expect(att.url).toBe('https://drive.google.com/file/d/abc123/view');
    expect(prisma.thesisKanbanActivity.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: 'attachment_added',
        }),
      }),
    );
  });

  it('moves card across columns in a transaction and logs card_moved activity', async () => {
    const { prisma, service } = makeMocks();
    const cardBefore = {
      id: 'card-1',
      thesisStudentId: studentA.id,
      column: 'in_progress',
      position: 0,
      title: 'Bab II Tinjauan Pustaka',
      description: null,
      priority: 'medium',
      category: 'Bab II',
      labels: '[]',
      assignees: '[]',
      dueDate: null,
      referenceLink: null,
      createdByRole: 'student',
      createdAt: new Date(),
      updatedAt: new Date(),
      checklists: [],
      comments: [],
      attachments: [],
    };
    const cardAfter = { ...cardBefore, column: 'review', position: 0 };

    prisma.thesisKanbanCard.findFirst
      .mockResolvedValueOnce(cardBefore)
      .mockResolvedValueOnce(cardAfter);

    const tx = {
      thesisKanbanCard: {
        findMany: jest.fn().mockResolvedValue([]),
        update: jest.fn().mockResolvedValue(cardAfter),
      },
    };
    prisma.$transaction.mockImplementation((cb: (t: typeof tx) => unknown) =>
      cb(tx),
    );

    const moved = await service.moveMyCard(studentA.email, 'card-1', {
      column: 'review',
      position: 0,
    });

    expect(moved.column).toBe('review');
    expect(prisma.thesisKanbanActivity.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: 'card_moved',
          fromColumn: 'in_progress',
          toColumn: 'review',
        }),
      }),
    );
  });
});
