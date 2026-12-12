import { BadRequestException, NotFoundException } from '@nestjs/common';
import {
  PerwalianService,
  assertPerwalianEmail,
  extractNimFromPerwalianEmail,
} from './perwalian.service';

function setup() {
  const prisma = {
    perwalianStudent: {
      findUnique: jest.fn().mockResolvedValue(null),
      findFirst: jest.fn().mockResolvedValue(null),
      upsert: jest.fn().mockReturnValue('upsert'),
    },
    perwalianStudentRequest: {
      findFirst: jest.fn().mockResolvedValue(null),
      findUnique: jest.fn(),
      create: jest.fn().mockResolvedValue({ id: 'r1' }),
      update: jest.fn().mockReturnValue('update'),
    },
    $transaction: jest.fn().mockResolvedValue([]),
  };
  const mailer = {
    notifyAdminPerwalianRequest: jest.fn().mockResolvedValue(undefined),
    notifyStudentPerwalianDecision: jest.fn().mockResolvedValue(undefined),
  };
  return {
    prisma,
    mailer,
    service: new PerwalianService(prisma as never, mailer as never),
  };
}

describe('perwalian email rules', () => {
  it('reads the NIM out of a student email', () => {
    expect(
      extractNimFromPerwalianEmail('Nama.121450123@student.itera.ac.id'),
    ).toBe('121450123');
  });

  it('accepts only the two campus domains', () => {
    expect(assertPerwalianEmail('x.121450123@student.itera.ac.id')).toBe(
      '121450123',
    );
    expect(assertPerwalianEmail('x.121450123@if.itera.ac.id')).toBe(
      '121450123',
    );
    expect(() => assertPerwalianEmail('x.121450123@gmail.com')).toThrow(
      BadRequestException,
    );
    // a look-alike domain must not pass
    expect(() =>
      assertPerwalianEmail('x.121450123@student.itera.ac.id.evil.com'),
    ).toThrow(BadRequestException);
  });

  it('needs a NIM in the address', () => {
    expect(() => assertPerwalianEmail('firman.ashari@if.itera.ac.id')).toThrow(
      BadRequestException,
    );
  });
});

describe('PerwalianService', () => {
  const dto = {
    email: 'Ada.121450123@student.itera.ac.id',
    angkatan: 2021,
    sks: 72,
  };

  it('derives the NIM from the email and tells the admin', async () => {
    const { prisma, mailer, service } = setup();
    await service.submitRequest({ ...dto, locale: 'en' });
    expect(prisma.perwalianStudentRequest.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        nim: '121450123',
        email: 'ada.121450123@student.itera.ac.id',
        locale: 'en',
        status: 'Pending',
      }),
    });
    expect(mailer.notifyAdminPerwalianRequest).toHaveBeenCalled();
  });

  it('refuses an already registered student and a duplicate pending request', async () => {
    const registered = setup();
    registered.prisma.perwalianStudent.findFirst.mockResolvedValue({ id: 's' });
    await expect(registered.service.submitRequest(dto)).rejects.toBeInstanceOf(
      BadRequestException,
    );

    const pending = setup();
    pending.prisma.perwalianStudentRequest.findFirst.mockResolvedValue({
      id: 'r',
    });
    await expect(pending.service.submitRequest(dto)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(
      pending.prisma.perwalianStudentRequest.create,
    ).not.toHaveBeenCalled();
  });

  it('reports registered / pending state for a student', async () => {
    const { prisma, service } = setup();
    prisma.perwalianStudentRequest.findFirst.mockResolvedValue({ id: 'r' });
    await expect(service.findMe(dto.email)).resolves.toMatchObject({
      registered: false,
      pending: true,
      nim: '121450123',
    });
  });

  it('allows an explicitly approved student with a personal email', async () => {
    const { prisma, service } = setup();
    const student = {
      id: 'edi-test',
      nim: '122128123',
      email: 'edi.mulyadi3432@gmail.com',
      angkatan: 0,
      sks: null,
    };
    prisma.perwalianStudent.findUnique.mockResolvedValue(student);

    await expect(
      service.findMe(' EDI.MULYADI3432@GMAIL.COM '),
    ).resolves.toEqual({
      registered: true,
      pending: false,
      nim: student.nim,
      student,
    });
    expect(prisma.perwalianStudent.findUnique).toHaveBeenCalledWith({
      where: { email: student.email },
    });
    expect(prisma.perwalianStudentRequest.findFirst).not.toHaveBeenCalled();
  });

  it('still rejects an unapproved personal email', async () => {
    const { service } = setup();
    await expect(
      service.findMe('other.student@gmail.com'),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  describe('decisions', () => {
    const pending = {
      id: 'r1',
      status: 'Pending',
      nim: '121450123',
      email: 'a@student.itera.ac.id',
      angkatan: 2021,
      sks: null,
      locale: 'en',
    };

    it('approves into the allow-list and emails the student in their language', async () => {
      const { prisma, mailer, service } = setup();
      prisma.perwalianStudentRequest.findUnique.mockResolvedValue(pending);
      await service.approveRequest('r1');
      expect(prisma.$transaction).toHaveBeenCalled();
      expect(mailer.notifyStudentPerwalianDecision).toHaveBeenCalledWith(
        expect.objectContaining({ approved: true, locale: 'en' }),
      );
    });

    it('rejects with a reason', async () => {
      const { mailer, prisma, service } = setup();
      prisma.perwalianStudentRequest.findUnique.mockResolvedValue(pending);
      await service.rejectRequest('r1', ' angkatan tidak sesuai ');
      expect(mailer.notifyStudentPerwalianDecision).toHaveBeenCalledWith(
        expect.objectContaining({
          approved: false,
          reason: 'angkatan tidak sesuai',
        }),
      );
    });

    it('only decides a request once and 404s on an unknown one', async () => {
      const done = setup();
      done.prisma.perwalianStudentRequest.findUnique.mockResolvedValue({
        ...pending,
        status: 'Approved',
      });
      await expect(done.service.approveRequest('r1')).rejects.toBeInstanceOf(
        BadRequestException,
      );

      const missing = setup();
      missing.prisma.perwalianStudentRequest.findUnique.mockResolvedValue(null);
      await expect(missing.service.approveRequest('x')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });
});
