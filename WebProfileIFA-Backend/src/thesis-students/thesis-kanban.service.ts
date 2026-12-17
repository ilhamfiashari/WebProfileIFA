import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateKanbanAttachmentDto,
  CreateKanbanCardDto,
  CreateKanbanChecklistItemDto,
  CreateKanbanCommentDto,
  InviteCapstoneMemberDto,
  KANBAN_COLUMNS,
  KANBAN_LABEL_COLORS,
  KanbanAssigneeDto,
  KanbanColumn,
  KanbanLabelColor,
  KanbanLabelDto,
  MoveKanbanCardDto,
  UpdateKanbanCardDto,
  UpdateKanbanChecklistItemDto,
} from './dto/thesis-kanban.dto';
import { ThesisStudentsService } from './thesis-students.service';

export interface ParsedKanbanLabel {
  text: string;
  color: KanbanLabelColor;
}

export interface ParsedKanbanAssignee {
  email: string;
  name: string;
  nim: string | null;
}

export interface KanbanTeamMemberView {
  id: string;
  studentId: string | null;
  email: string;
  name: string;
  nim: string | null;
  role: 'owner' | 'member';
  invitedByName?: string;
  createdAt?: Date;
}

export interface AvailableRiwayatDocument {
  sourceType: 'thesis_document' | 'thesis_progress';
  sourceId: string;
  title: string;
  category: string;
  url: string;
  status: string;
  createdAt: Date;
}

const COLUMN_LABEL_ID: Record<KanbanColumn, string> = {
  backlog: 'Rencana',
  in_progress: 'Sedang Dikerjakan',
  review: 'Siap Review Dosen',
  revision: 'Revisi',
  done: 'Selesai',
};

const MAX_CARDS_PER_STUDENT = 120;
const MAX_CHECKLIST_ITEMS_PER_CARD = 40;
const MAX_ATTACHMENTS_PER_CARD = 15;
const MAX_TEAM_MEMBERS_PER_BOARD = 8;

function isCapstoneScheme(scheme: string | null | undefined): boolean {
  return (scheme ?? '').trim().toLowerCase().includes('capstone');
}

function sanitizeReferenceLink(raw?: string | null): string | null {
  if (raw === undefined || raw === null) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new BadRequestException(
      'Tautan referensi harus berupa URL valid (https:// atau http://).',
    );
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new BadRequestException(
      'Tautan referensi hanya boleh menggunakan protokol http:// atau https://.',
    );
  }
  return parsed.toString();
}

function sanitizeLabels(labels?: KanbanLabelDto[]): ParsedKanbanLabel[] {
  if (!labels || labels.length === 0) return [];
  const validColors = new Set<string>(KANBAN_LABEL_COLORS);
  const seen = new Set<string>();
  const clean: ParsedKanbanLabel[] = [];
  for (const item of labels) {
    const text = item.text.trim().slice(0, 32);
    if (!text) continue;
    const key = text.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const color: KanbanLabelColor = validColors.has(item.color)
      ? item.color
      : 'slate';
    clean.push({ text, color });
    if (clean.length >= 6) break;
  }
  return clean;
}

function serializeLabels(labels?: KanbanLabelDto[]): string {
  return JSON.stringify(sanitizeLabels(labels));
}

function parseLabels(raw: string | null | undefined): ParsedKanbanLabel[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const validColors = new Set<string>(KANBAN_LABEL_COLORS);
    return parsed
      .filter(
        (item): item is { text: string; color: string } =>
          typeof item === 'object' &&
          item !== null &&
          typeof (item as { text?: unknown }).text === 'string' &&
          typeof (item as { color?: unknown }).color === 'string',
      )
      .slice(0, 6)
      .map((item) => ({
        text: item.text.slice(0, 32),
        color: validColors.has(item.color)
          ? (item.color as KanbanLabelColor)
          : 'slate',
      }));
  } catch {
    return [];
  }
}

function sanitizeAssignees(
  assignees: KanbanAssigneeDto[] | undefined,
  allowedEmails: Set<string>,
): ParsedKanbanAssignee[] {
  if (!assignees || assignees.length === 0) return [];
  const seen = new Set<string>();
  const clean: ParsedKanbanAssignee[] = [];
  for (const item of assignees) {
    const email = item.email.trim().toLowerCase();
    if (!email || seen.has(email)) continue;
    if (allowedEmails.size > 0 && !allowedEmails.has(email)) continue;
    seen.add(email);
    clean.push({
      email,
      name: item.name.trim().slice(0, 120) || email,
      nim: item.nim?.trim().slice(0, 40) || null,
    });
    if (clean.length >= 8) break;
  }
  return clean;
}

function parseAssignees(raw: string | null | undefined): ParsedKanbanAssignee[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is { email: string; name: string; nim?: string | null } =>
          typeof item === 'object' &&
          item !== null &&
          typeof (item as { email?: unknown }).email === 'string' &&
          typeof (item as { name?: unknown }).name === 'string',
      )
      .slice(0, 8)
      .map((item) => ({
        email: item.email.trim().toLowerCase(),
        name: item.name.trim().slice(0, 120),
        nim: typeof item.nim === 'string' ? item.nim.slice(0, 40) : null,
      }));
  } catch {
    return [];
  }
}

function parseDueDate(raw?: string | null): Date | null {
  if (raw === undefined || raw === null) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const date = new Date(trimmed);
  if (Number.isNaN(date.getTime())) {
    throw new BadRequestException('Format tenggat waktu tidak valid.');
  }
  return date;
}

function isOverdue(dueDate: Date | null, column: string): boolean {
  if (!dueDate || column === 'done') return false;
  return dueDate.getTime() < Date.now();
}

@Injectable()
export class ThesisKanbanService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly thesisStudents: ThesisStudentsService,
  ) {}

  private serializeCard(card: {
    id: string;
    thesisStudentId: string;
    column: string;
    position: number;
    title: string;
    description: string | null;
    priority: string;
    category: string;
    labels: string;
    assignees: string;
    dueDate: Date | null;
    referenceLink: string | null;
    createdByRole: string;
    createdAt: Date;
    updatedAt: Date;
    checklists: {
      id: string;
      cardId: string;
      title: string;
      done: boolean;
      position: number;
      createdAt: Date;
      updatedAt: Date;
    }[];
    comments: {
      id: string;
      cardId: string;
      authorRole: string;
      authorName: string;
      body: string;
      createdAt: Date;
    }[];
    attachments: {
      id: string;
      cardId: string;
      sourceType: string;
      sourceId: string | null;
      title: string;
      url: string;
      category: string | null;
      addedByRole: string;
      addedByName: string;
      createdAt: Date;
    }[];
  }) {
    return {
      ...card,
      labels: parseLabels(card.labels),
      assignees: parseAssignees(card.assignees),
      overdue: isOverdue(card.dueDate, card.column),
    };
  }

  private computeStats(
    cards: { column: string; dueDate: Date | null }[],
  ): {
    total: number;
    byColumn: Record<KanbanColumn, number>;
    donePercent: number;
    overdueCount: number;
  } {
    const byColumn: Record<KanbanColumn, number> = {
      backlog: 0,
      in_progress: 0,
      review: 0,
      revision: 0,
      done: 0,
    };
    let overdueCount = 0;
    for (const card of cards) {
      if ((KANBAN_COLUMNS as readonly string[]).includes(card.column)) {
        byColumn[card.column as KanbanColumn] += 1;
      }
      if (isOverdue(card.dueDate, card.column)) overdueCount += 1;
    }
    const total = cards.length;
    const donePercent = total > 0 ? Math.round((byColumn.done / total) * 100) : 0;
    return { total, byColumn, donePercent, overdueCount };
  }

  private async resolveStudentByEmail(email: string) {
    return this.thesisStudents.findByEmail(email);
  }

  private async resolveStudentById(studentId: string) {
    const student = await this.prisma.thesisStudent.findUnique({
      where: { id: studentId },
    });
    if (!student) {
      throw new NotFoundException('Data mahasiswa bimbingan tidak ditemukan.');
    }
    return student;
  }

  /**
   * Resolves which board a logged-in student is accessing.
   * Students can always access their own board, and can also access a Capstone
   * teammate's board if they were explicitly invited to `ThesisKanbanTeamMember`.
   */
  private async resolveStudentBoardContext(
    callerEmail: string,
    requestedOwnerId?: string,
  ) {
    const caller = await this.resolveStudentByEmail(callerEmail);
    const normalizedEmail = (caller.email || callerEmail).trim().toLowerCase();

    if (!requestedOwnerId || requestedOwnerId === caller.id) {
      return {
        caller,
        boardOwner: caller,
        isOwner: true,
        actorName: caller.name || caller.nim,
      };
    }

    const membership = await this.prisma.thesisKanbanTeamMember.findFirst({
      where: {
        boardOwnerId: requestedOwnerId,
        OR: [
          { memberStudentId: caller.id },
          { email: normalizedEmail },
        ],
      },
      include: {
        boardOwner: true,
      },
    });

    if (!membership || !membership.boardOwner) {
      throw new ForbiddenException(
        'Anda tidak memiliki akses ke papan tugas tim ini.',
      );
    }

    return {
      caller,
      boardOwner: membership.boardOwner,
      isOwner: false,
      actorName: caller.name || caller.nim,
    };
  }

  private async getBoardMembers(boardOwner: {
    id: string;
    nim: string;
    name: string | null;
    email: string | null;
  }): Promise<KanbanTeamMemberView[]> {
    const invited = await this.prisma.thesisKanbanTeamMember.findMany({
      where: { boardOwnerId: boardOwner.id },
      orderBy: { createdAt: 'asc' },
    });

    const members: KanbanTeamMemberView[] = [];
    if (boardOwner.email) {
      members.push({
        id: `owner-${boardOwner.id}`,
        studentId: boardOwner.id,
        email: boardOwner.email.toLowerCase(),
        name: boardOwner.name || boardOwner.nim,
        nim: boardOwner.nim,
        role: 'owner',
      });
    } else {
      members.push({
        id: `owner-${boardOwner.id}`,
        studentId: boardOwner.id,
        email: `${boardOwner.nim}@student.local`,
        name: boardOwner.name || boardOwner.nim,
        nim: boardOwner.nim,
        role: 'owner',
      });
    }

    for (const m of invited) {
      members.push({
        id: m.id,
        studentId: m.memberStudentId,
        email: m.email.toLowerCase(),
        name: m.name,
        nim: m.nim,
        role: 'member',
        invitedByName: m.invitedByName,
        createdAt: m.createdAt,
      });
    }
    return members;
  }

  private async listAvailableRiwayatDocuments(
    studentIds: string[],
  ): Promise<AvailableRiwayatDocument[]> {
    const uniqueIds = Array.from(new Set(studentIds.filter(Boolean)));
    if (uniqueIds.length === 0) return [];

    const [docs, progressEntries] = await Promise.all([
      this.prisma.thesisDocument.findMany({
        where: { thesisStudentId: { in: uniqueIds } },
        orderBy: { createdAt: 'desc' },
        take: 40,
        select: {
          id: true,
          category: true,
          title: true,
          driveLink: true,
          status: true,
          createdAt: true,
        },
      }),
      this.prisma.thesisProgress.findMany({
        where: {
          thesisStudentId: { in: uniqueIds },
          OR: [{ driveLink: { not: null } }, { fileName: { not: null } }],
        },
        orderBy: { date: 'desc' },
        take: 30,
        select: {
          id: true,
          date: true,
          notes: true,
          driveLink: true,
          fileName: true,
          status: true,
        },
      }),
    ]);

    const items: AvailableRiwayatDocument[] = [];
    for (const doc of docs) {
      if (!doc.driveLink) continue;
      items.push({
        sourceType: 'thesis_document',
        sourceId: doc.id,
        title: doc.title?.trim() || doc.category,
        category: doc.category,
        url: doc.driveLink,
        status: doc.status,
        createdAt: doc.createdAt,
      });
    }

    for (const entry of progressEntries) {
      const dateStr = entry.date.toISOString().slice(0, 10);
      if (entry.driveLink) {
        items.push({
          sourceType: 'thesis_progress',
          sourceId: entry.id,
          title: entry.fileName || `Tautan Riwayat Bimbingan (${dateStr})`,
          category: 'Riwayat Bimbingan',
          url: entry.driveLink,
          status: entry.status,
          createdAt: entry.date,
        });
      } else if (entry.fileName) {
        items.push({
          sourceType: 'thesis_progress',
          sourceId: entry.id,
          title: entry.fileName,
          category: 'Berkas Riwayat Bimbingan',
          url: `internal:progress-file:${entry.id}`,
          status: entry.status,
          createdAt: entry.date,
        });
      }
    }

    return items;
  }

  private async assertCardOwnership(cardId: string, thesisStudentId: string) {
    const card = await this.prisma.thesisKanbanCard.findFirst({
      where: { id: cardId, thesisStudentId },
      include: {
        checklists: { orderBy: [{ position: 'asc' }, { createdAt: 'asc' }] },
        comments: { orderBy: { createdAt: 'asc' } },
        attachments: { orderBy: { createdAt: 'desc' } },
      },
    });
    if (!card) {
      throw new NotFoundException('Kartu tugas tidak ditemukan.');
    }
    return card;
  }

  private async logActivity(data: {
    thesisStudentId: string;
    cardId?: string | null;
    actorRole: 'student' | 'admin';
    actorName: string;
    action: string;
    cardTitle: string;
    fromColumn?: string | null;
    toColumn?: string | null;
    detail?: string | null;
  }) {
    await this.prisma.thesisKanbanActivity.create({
      data: {
        thesisStudentId: data.thesisStudentId,
        cardId: data.cardId ?? null,
        actorRole: data.actorRole,
        actorName: data.actorName,
        action: data.action,
        cardTitle: data.cardTitle,
        fromColumn: data.fromColumn ?? null,
        toColumn: data.toColumn ?? null,
        detail: data.detail ?? null,
      },
    });
  }

  async getBoardForStudentId(
    studentId: string,
    activityLimit = 60,
    viewer?: {
      id: string;
      email: string | null;
      name: string | null;
      nim: string;
      isOwner: boolean;
    },
  ) {
    const student = await this.resolveStudentById(studentId);
    const docOwnerIds =
      viewer && viewer.id !== student.id ? [viewer.id, student.id] : [student.id];

    const [cards, activities, teamMembers, availableDocuments] = await Promise.all([
      this.prisma.thesisKanbanCard.findMany({
        where: { thesisStudentId: student.id },
        orderBy: [{ column: 'asc' }, { position: 'asc' }, { createdAt: 'asc' }],
        include: {
          checklists: { orderBy: [{ position: 'asc' }, { createdAt: 'asc' }] },
          comments: { orderBy: { createdAt: 'asc' } },
          attachments: { orderBy: { createdAt: 'desc' } },
        },
      }),
      this.prisma.thesisKanbanActivity.findMany({
        where: { thesisStudentId: student.id },
        orderBy: { createdAt: 'desc' },
        take: activityLimit,
      }),
      this.getBoardMembers(student),
      this.listAvailableRiwayatDocuments(docOwnerIds),
    ]);

    let accessibleBoards: {
      ownerId: string;
      ownerName: string;
      ownerNim: string;
      scheme: string;
      isOwner: boolean;
      memberCount: number;
    }[] = [];

    if (viewer) {
      const normalizedEmail = (viewer.email || '').trim().toLowerCase();
      const [ownTeamCount, invitedMemberships] = await Promise.all([
        this.prisma.thesisKanbanTeamMember.count({
          where: { boardOwnerId: viewer.id },
        }),
        this.prisma.thesisKanbanTeamMember.findMany({
          where: {
            OR: [
              { memberStudentId: viewer.id },
              ...(normalizedEmail ? [{ email: normalizedEmail }] : []),
            ],
          },
          include: {
            boardOwner: {
              select: {
                id: true,
                nim: true,
                name: true,
                scheme: true,
                _count: { select: { kanbanTeamOwned: true } },
              },
            },
          },
        }),
      ]);

      const viewerRecord =
        viewer.id === student.id
          ? student
          : await this.prisma.thesisStudent.findUnique({
              where: { id: viewer.id },
              select: { id: true, nim: true, name: true, scheme: true },
            });

      accessibleBoards = [
        {
          ownerId: viewer.id,
          ownerName: viewerRecord?.name || viewer.name || viewer.nim,
          ownerNim: viewerRecord?.nim || viewer.nim,
          scheme: viewerRecord?.scheme || 'Reguler',
          isOwner: true,
          memberCount: ownTeamCount + 1,
        },
        ...invitedMemberships
          .filter((m) => m.boardOwner && m.boardOwner.id !== viewer.id)
          .map((m) => ({
            ownerId: m.boardOwner.id,
            ownerName: m.boardOwner.name || m.boardOwner.nim,
            ownerNim: m.boardOwner.nim,
            scheme: m.boardOwner.scheme || 'Capstone',
            isOwner: false,
            memberCount: m.boardOwner._count.kanbanTeamOwned + 1,
          })),
      ];
    }

    return {
      student: {
        id: student.id,
        nim: student.nim,
        name: student.name,
        email: student.email,
        thesisTitle: student.thesisTitle,
        scheme: student.scheme,
        status: student.status,
      },
      currentUser: viewer
        ? {
            id: viewer.id,
            email: viewer.email,
            name: viewer.name || viewer.nim,
            nim: viewer.nim,
            isOwner: viewer.isOwner,
          }
        : undefined,
      accessibleBoards,
      teamMembers,
      availableDocuments,
      isCapstone: isCapstoneScheme(student.scheme),
      cards: cards.map((card) => this.serializeCard(card)),
      activities,
      stats: this.computeStats(cards),
    };
  }

  async getMyBoard(email: string, ownerId?: string) {
    const ctx = await this.resolveStudentBoardContext(email, ownerId);
    return this.getBoardForStudentId(ctx.boardOwner.id, 60, {
      id: ctx.caller.id,
      email: ctx.caller.email || email,
      name: ctx.caller.name,
      nim: ctx.caller.nim,
      isOwner: ctx.isOwner,
    });
  }

  async createCardForStudent(
    student: { id: string; name: string | null; nim: string; email?: string | null },
    dto: CreateKanbanCardDto,
    actor: { role: 'student' | 'admin'; name: string },
  ) {
    const count = await this.prisma.thesisKanbanCard.count({
      where: { thesisStudentId: student.id },
    });
    if (count >= MAX_CARDS_PER_STUDENT) {
      throw new BadRequestException(
        `Maksimal ${MAX_CARDS_PER_STUDENT} kartu tugas per papan.`,
      );
    }

    const title = dto.title.trim();
    if (!title) {
      throw new BadRequestException('Judul kartu tugas wajib diisi.');
    }
    const column: KanbanColumn = dto.column ?? 'backlog';
    const last = await this.prisma.thesisKanbanCard.findFirst({
      where: { thesisStudentId: student.id, column },
      orderBy: { position: 'desc' },
      select: { position: true },
    });
    const position = last ? last.position + 1 : 0;

    const members = await this.getBoardMembers({
      id: student.id,
      nim: student.nim,
      name: student.name,
      email: student.email ?? null,
    });
    const allowedEmails = new Set(members.map((m) => m.email.toLowerCase()));
    const cleanAssignees = sanitizeAssignees(dto.assignees, allowedEmails);

    const created = await this.prisma.thesisKanbanCard.create({
      data: {
        thesisStudentId: student.id,
        column,
        position,
        title,
        description: dto.description?.trim() || null,
        priority: dto.priority ?? 'medium',
        category: dto.category?.trim() || 'Umum',
        labels: serializeLabels(dto.labels),
        assignees: JSON.stringify(cleanAssignees),
        dueDate: parseDueDate(dto.dueDate),
        referenceLink: sanitizeReferenceLink(dto.referenceLink),
        createdByRole: actor.role,
      },
      include: {
        checklists: { orderBy: { position: 'asc' } },
        comments: { orderBy: { createdAt: 'asc' } },
        attachments: { orderBy: { createdAt: 'desc' } },
      },
    });

    await this.logActivity({
      thesisStudentId: student.id,
      cardId: created.id,
      actorRole: actor.role,
      actorName: actor.name,
      action: 'card_created',
      cardTitle: created.title,
      toColumn: column,
      detail: `Menambahkan kartu "${created.title}" di kolom ${COLUMN_LABEL_ID[column]}`,
    });

    return this.serializeCard(created);
  }

  async createMyCard(email: string, dto: CreateKanbanCardDto, ownerId?: string) {
    const ctx = await this.resolveStudentBoardContext(email, ownerId);
    return this.createCardForStudent(ctx.boardOwner, dto, {
      role: 'student',
      name: ctx.actorName,
    });
  }

  async createAdminCard(
    studentId: string,
    dto: CreateKanbanCardDto,
    adminName: string,
  ) {
    const student = await this.resolveStudentById(studentId);
    return this.createCardForStudent(student, dto, {
      role: 'admin',
      name: adminName || 'Dosen Pembimbing',
    });
  }

  async updateMyCard(
    email: string,
    cardId: string,
    dto: UpdateKanbanCardDto,
    ownerId?: string,
  ) {
    const ctx = await this.resolveStudentBoardContext(email, ownerId);
    const existing = await this.assertCardOwnership(cardId, ctx.boardOwner.id);

    const data: Record<string, unknown> = {};
    const changedFields: string[] = [];

    if (dto.title !== undefined) {
      const title = dto.title.trim();
      if (!title) throw new BadRequestException('Judul kartu tidak boleh kosong.');
      if (title !== existing.title) {
        data.title = title;
        changedFields.push('judul');
      }
    }
    if (dto.description !== undefined) {
      const desc = dto.description?.trim() || null;
      if (desc !== existing.description) {
        data.description = desc;
        changedFields.push('deskripsi');
      }
    }
    if (dto.priority !== undefined && dto.priority !== existing.priority) {
      data.priority = dto.priority;
      changedFields.push('prioritas');
    }
    if (dto.category !== undefined) {
      const cat = dto.category.trim() || 'Umum';
      if (cat !== existing.category) {
        data.category = cat;
        changedFields.push('kategori');
      }
    }
    if (dto.labels !== undefined) {
      const nextLabels = serializeLabels(dto.labels);
      if (nextLabels !== existing.labels) {
        data.labels = nextLabels;
        changedFields.push('label');
      }
    }
    if (dto.assignees !== undefined) {
      const members = await this.getBoardMembers(ctx.boardOwner);
      const allowedEmails = new Set(members.map((m) => m.email.toLowerCase()));
      const nextAssignees = JSON.stringify(
        sanitizeAssignees(dto.assignees, allowedEmails),
      );
      if (nextAssignees !== existing.assignees) {
        data.assignees = nextAssignees;
        changedFields.push('anggota');
      }
    }
    if (dto.dueDate !== undefined) {
      const dueDate = parseDueDate(dto.dueDate);
      const prevTime = existing.dueDate ? existing.dueDate.getTime() : null;
      const nextTime = dueDate ? dueDate.getTime() : null;
      if (prevTime !== nextTime) {
        data.dueDate = dueDate;
        changedFields.push('tenggat waktu');
      }
    }
    if (dto.referenceLink !== undefined) {
      const link = sanitizeReferenceLink(dto.referenceLink);
      if (link !== existing.referenceLink) {
        data.referenceLink = link;
        changedFields.push('tautan referensi');
      }
    }

    if (Object.keys(data).length === 0) {
      return this.serializeCard(existing);
    }

    const updated = await this.prisma.thesisKanbanCard.update({
      where: { id: existing.id },
      data,
      include: {
        checklists: { orderBy: [{ position: 'asc' }, { createdAt: 'asc' }] },
        comments: { orderBy: { createdAt: 'asc' } },
        attachments: { orderBy: { createdAt: 'desc' } },
      },
    });

    await this.logActivity({
      thesisStudentId: ctx.boardOwner.id,
      cardId: updated.id,
      actorRole: 'student',
      actorName: ctx.actorName,
      action: 'card_updated',
      cardTitle: updated.title,
      detail: `Memperbarui ${changedFields.join(', ')} pada "${updated.title}"`,
    });

    return this.serializeCard(updated);
  }

  async duplicateMyCard(email: string, cardId: string, ownerId?: string) {
    const ctx = await this.resolveStudentBoardContext(email, ownerId);
    const existing = await this.assertCardOwnership(cardId, ctx.boardOwner.id);

    const count = await this.prisma.thesisKanbanCard.count({
      where: { thesisStudentId: ctx.boardOwner.id },
    });
    if (count >= MAX_CARDS_PER_STUDENT) {
      throw new BadRequestException(
        `Maksimal ${MAX_CARDS_PER_STUDENT} kartu tugas per papan.`,
      );
    }

    const last = await this.prisma.thesisKanbanCard.findFirst({
      where: { thesisStudentId: ctx.boardOwner.id, column: existing.column },
      orderBy: { position: 'desc' },
      select: { position: true },
    });

    const copyTitle = `${existing.title} (Salinan)`.slice(0, 160);
    const duplicated = await this.prisma.thesisKanbanCard.create({
      data: {
        thesisStudentId: ctx.boardOwner.id,
        column: existing.column,
        position: last ? last.position + 1 : 0,
        title: copyTitle,
        description: existing.description,
        priority: existing.priority,
        category: existing.category,
        labels: existing.labels,
        assignees: existing.assignees,
        dueDate: existing.dueDate,
        referenceLink: existing.referenceLink,
        createdByRole: 'student',
        checklists: {
          create: existing.checklists.map((item, idx) => ({
            title: item.title,
            done: false,
            position: idx,
          })),
        },
        attachments: {
          create: existing.attachments.map((att) => ({
            sourceType: att.sourceType,
            sourceId: att.sourceId,
            title: att.title,
            url: att.url,
            category: att.category,
            addedByRole: 'student',
            addedByName: ctx.actorName,
          })),
        },
      },
      include: {
        checklists: { orderBy: [{ position: 'asc' }, { createdAt: 'asc' }] },
        comments: { orderBy: { createdAt: 'asc' } },
        attachments: { orderBy: { createdAt: 'desc' } },
      },
    });

    await this.logActivity({
      thesisStudentId: ctx.boardOwner.id,
      cardId: duplicated.id,
      actorRole: 'student',
      actorName: ctx.actorName,
      action: 'card_created',
      cardTitle: duplicated.title,
      toColumn: duplicated.column,
      detail: `Menyalin kartu "${existing.title}" menjadi "${duplicated.title}"`,
    });

    return this.serializeCard(duplicated);
  }

  async moveCardForStudent(
    student: { id: string; name: string | null; nim: string },
    cardId: string,
    dto: MoveKanbanCardDto,
    actor: { role: 'student' | 'admin'; name: string },
  ) {
    const existing = await this.assertCardOwnership(cardId, student.id);
    const fromColumn = existing.column as KanbanColumn;
    const toColumn = dto.column;

    await this.prisma.$transaction(async (tx) => {
      const sourceCards = await tx.thesisKanbanCard.findMany({
        where: { thesisStudentId: student.id, column: fromColumn },
        orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
        select: { id: true },
      });

      if (fromColumn === toColumn) {
        const filtered = sourceCards.filter((c) => c.id !== existing.id);
        const targetPos = Math.max(0, Math.min(dto.position, filtered.length));
        filtered.splice(targetPos, 0, { id: existing.id });
        for (let i = 0; i < filtered.length; i++) {
          await tx.thesisKanbanCard.update({
            where: { id: filtered[i].id },
            data: { position: i },
          });
        }
      } else {
        const remainingSource = sourceCards.filter((c) => c.id !== existing.id);
        for (let i = 0; i < remainingSource.length; i++) {
          await tx.thesisKanbanCard.update({
            where: { id: remainingSource[i].id },
            data: { position: i },
          });
        }

        const destCards = await tx.thesisKanbanCard.findMany({
          where: { thesisStudentId: student.id, column: toColumn },
          orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
          select: { id: true },
        });
        const targetPos = Math.max(0, Math.min(dto.position, destCards.length));
        destCards.splice(targetPos, 0, { id: existing.id });
        for (let i = 0; i < destCards.length; i++) {
          await tx.thesisKanbanCard.update({
            where: { id: destCards[i].id },
            data: {
              column: toColumn,
              position: i,
            },
          });
        }
      }
    });

    if (fromColumn !== toColumn) {
      await this.logActivity({
        thesisStudentId: student.id,
        cardId: existing.id,
        actorRole: actor.role,
        actorName: actor.name,
        action: 'card_moved',
        cardTitle: existing.title,
        fromColumn,
        toColumn,
        detail: `Memindahkan "${existing.title}" dari ${COLUMN_LABEL_ID[fromColumn]} ke ${COLUMN_LABEL_ID[toColumn]}`,
      });
    }

    const updated = await this.assertCardOwnership(existing.id, student.id);
    return this.serializeCard(updated);
  }

  async moveMyCard(
    email: string,
    cardId: string,
    dto: MoveKanbanCardDto,
    ownerId?: string,
  ) {
    const ctx = await this.resolveStudentBoardContext(email, ownerId);
    return this.moveCardForStudent(ctx.boardOwner, cardId, dto, {
      role: 'student',
      name: ctx.actorName,
    });
  }

  async moveAdminCard(
    studentId: string,
    cardId: string,
    dto: MoveKanbanCardDto,
    adminName: string,
  ) {
    const student = await this.resolveStudentById(studentId);
    return this.moveCardForStudent(student, cardId, dto, {
      role: 'admin',
      name: adminName || 'Dosen Pembimbing',
    });
  }

  async deleteMyCard(email: string, cardId: string, ownerId?: string) {
    const ctx = await this.resolveStudentBoardContext(email, ownerId);
    const existing = await this.assertCardOwnership(cardId, ctx.boardOwner.id);

    await this.prisma.thesisKanbanCard.delete({
      where: { id: existing.id },
    });

    await this.logActivity({
      thesisStudentId: ctx.boardOwner.id,
      cardId: null,
      actorRole: 'student',
      actorName: ctx.actorName,
      action: 'card_deleted',
      cardTitle: existing.title,
      fromColumn: existing.column,
      detail: `Menghapus kartu "${existing.title}"`,
    });

    return { deleted: true, id: existing.id };
  }

  async addMyChecklistItem(
    email: string,
    cardId: string,
    dto: CreateKanbanChecklistItemDto,
    ownerId?: string,
  ) {
    const ctx = await this.resolveStudentBoardContext(email, ownerId);
    const card = await this.assertCardOwnership(cardId, ctx.boardOwner.id);
    if (card.checklists.length >= MAX_CHECKLIST_ITEMS_PER_CARD) {
      throw new BadRequestException(
        `Maksimal ${MAX_CHECKLIST_ITEMS_PER_CARD} sub-tugas per kartu.`,
      );
    }

    const title = dto.title.trim();
    if (!title) {
      throw new BadRequestException('Judul sub-tugas wajib diisi.');
    }
    const position = card.checklists.length;
    const item = await this.prisma.thesisKanbanChecklistItem.create({
      data: {
        cardId: card.id,
        title,
        position,
      },
    });

    await this.logActivity({
      thesisStudentId: ctx.boardOwner.id,
      cardId: card.id,
      actorRole: 'student',
      actorName: ctx.actorName,
      action: 'checklist_added',
      cardTitle: card.title,
      detail: `Menambahkan sub-tugas "${title}" pada "${card.title}"`,
    });

    return item;
  }

  async updateMyChecklistItem(
    email: string,
    cardId: string,
    itemId: string,
    dto: UpdateKanbanChecklistItemDto,
    ownerId?: string,
  ) {
    const ctx = await this.resolveStudentBoardContext(email, ownerId);
    const card = await this.assertCardOwnership(cardId, ctx.boardOwner.id);
    const existing = card.checklists.find((c) => c.id === itemId);
    if (!existing) {
      throw new NotFoundException('Sub-tugas tidak ditemukan.');
    }

    const data: { title?: string; done?: boolean } = {};
    if (dto.title !== undefined) {
      const trimmed = dto.title.trim();
      if (!trimmed) throw new BadRequestException('Judul sub-tugas wajib diisi.');
      data.title = trimmed;
    }
    if (dto.done !== undefined) {
      data.done = dto.done;
    }

    const updated = await this.prisma.thesisKanbanChecklistItem.update({
      where: { id: existing.id },
      data,
    });

    if (dto.done !== undefined && dto.done !== existing.done) {
      await this.logActivity({
        thesisStudentId: ctx.boardOwner.id,
        cardId: card.id,
        actorRole: 'student',
        actorName: ctx.actorName,
        action: 'checklist_toggled',
        cardTitle: card.title,
        detail: dto.done
          ? `Menyelesaikan sub-tugas "${updated.title}" pada "${card.title}"`
          : `Membuka kembali sub-tugas "${updated.title}" pada "${card.title}"`,
      });
    }

    return updated;
  }

  async deleteMyChecklistItem(
    email: string,
    cardId: string,
    itemId: string,
    ownerId?: string,
  ) {
    const ctx = await this.resolveStudentBoardContext(email, ownerId);
    const card = await this.assertCardOwnership(cardId, ctx.boardOwner.id);
    const existing = card.checklists.find((c) => c.id === itemId);
    if (!existing) {
      throw new NotFoundException('Sub-tugas tidak ditemukan.');
    }

    await this.prisma.thesisKanbanChecklistItem.delete({
      where: { id: existing.id },
    });
    return { deleted: true, id: existing.id };
  }

  // ---- Card Attachments (Links & Existing Riwayat Documents ONLY — NO disk upload) ----

  async addMyAttachment(
    email: string,
    cardId: string,
    dto: CreateKanbanAttachmentDto,
    ownerId?: string,
  ) {
    const ctx = await this.resolveStudentBoardContext(email, ownerId);
    const card = await this.assertCardOwnership(cardId, ctx.boardOwner.id);

    if (card.attachments.length >= MAX_ATTACHMENTS_PER_CARD) {
      throw new BadRequestException(
        `Maksimal ${MAX_ATTACHMENTS_PER_CARD} lampiran per kartu.`,
      );
    }

    const allowedStudentIds = Array.from(
      new Set([ctx.caller.id, ctx.boardOwner.id]),
    );

    let title = '';
    let url = '';
    let category = 'Tautan Eksternal';
    let sourceId: string | null = null;

    if (dto.sourceType === 'link') {
      const cleanUrl = sanitizeReferenceLink(dto.url);
      if (!cleanUrl) {
        throw new BadRequestException('URL tautan wajib diisi.');
      }
      url = cleanUrl;
      title =
        dto.title?.trim().slice(0, 160) ||
        new URL(cleanUrl).hostname.replace(/^www\./, '');
      category = 'Tautan Dokumen';
    } else if (dto.sourceType === 'thesis_document') {
      if (!dto.sourceId) {
        throw new BadRequestException('Pilih dokumen dari riwayat terlebih dahulu.');
      }
      const doc = await this.prisma.thesisDocument.findFirst({
        where: {
          id: dto.sourceId,
          thesisStudentId: { in: allowedStudentIds },
        },
      });
      if (!doc) {
        throw new NotFoundException(
          'Dokumen riwayat tidak ditemukan atau bukan milik Anda.',
        );
      }
      sourceId = doc.id;
      title = dto.title?.trim() || doc.title?.trim() || doc.category;
      url = doc.driveLink;
      category = doc.category;
    } else if (dto.sourceType === 'thesis_progress') {
      if (!dto.sourceId) {
        throw new BadRequestException('Pilih dokumen riwayat bimbingan terlebih dahulu.');
      }
      const entry = await this.prisma.thesisProgress.findFirst({
        where: {
          id: dto.sourceId,
          thesisStudentId: { in: allowedStudentIds },
        },
      });
      if (!entry || (!entry.driveLink && !entry.fileName)) {
        throw new NotFoundException(
          'Berkas riwayat bimbingan tidak ditemukan atau tidak memiliki dokumen.',
        );
      }
      sourceId = entry.id;
      const dateStr = entry.date.toISOString().slice(0, 10);
      title =
        dto.title?.trim() ||
        entry.fileName ||
        `Dokumen Riwayat Bimbingan (${dateStr})`;
      url = entry.driveLink || `internal:progress-file:${entry.id}`;
      category = entry.driveLink
        ? 'Riwayat Bimbingan'
        : 'Berkas Riwayat Bimbingan';
    }

    const attachment = await this.prisma.thesisKanbanAttachment.create({
      data: {
        cardId: card.id,
        sourceType: dto.sourceType,
        sourceId,
        title: title.slice(0, 160),
        url,
        category,
        addedByRole: 'student',
        addedByName: ctx.actorName,
      },
    });

    await this.logActivity({
      thesisStudentId: ctx.boardOwner.id,
      cardId: card.id,
      actorRole: 'student',
      actorName: ctx.actorName,
      action: 'attachment_added',
      cardTitle: card.title,
      detail: `Melampirkan "${attachment.title}" (${category}) pada "${card.title}"`,
    });

    return attachment;
  }

  async removeMyAttachment(
    email: string,
    cardId: string,
    attachmentId: string,
    ownerId?: string,
  ) {
    const ctx = await this.resolveStudentBoardContext(email, ownerId);
    const card = await this.assertCardOwnership(cardId, ctx.boardOwner.id);
    const existing = card.attachments.find((a) => a.id === attachmentId);
    if (!existing) {
      throw new NotFoundException('Lampiran tidak ditemukan.');
    }

    await this.prisma.thesisKanbanAttachment.delete({
      where: { id: existing.id },
    });

    await this.logActivity({
      thesisStudentId: ctx.boardOwner.id,
      cardId: card.id,
      actorRole: 'student',
      actorName: ctx.actorName,
      action: 'attachment_removed',
      cardTitle: card.title,
      detail: `Menghapus lampiran "${existing.title}" dari "${card.title}"`,
    });

    return { deleted: true, id: existing.id };
  }

  async addAdminAttachment(
    studentId: string,
    cardId: string,
    dto: CreateKanbanAttachmentDto,
    adminName: string,
  ) {
    const student = await this.resolveStudentById(studentId);
    const card = await this.assertCardOwnership(cardId, student.id);
    if (card.attachments.length >= MAX_ATTACHMENTS_PER_CARD) {
      throw new BadRequestException(
        `Maksimal ${MAX_ATTACHMENTS_PER_CARD} lampiran per kartu.`,
      );
    }

    if (dto.sourceType !== 'link') {
      throw new BadRequestException(
        'Dosen hanya dapat melampirkan tautan referensi (http/https).',
      );
    }
    const cleanUrl = sanitizeReferenceLink(dto.url);
    if (!cleanUrl) {
      throw new BadRequestException('URL tautan wajib diisi.');
    }
    const title =
      dto.title?.trim().slice(0, 160) ||
      new URL(cleanUrl).hostname.replace(/^www\./, '');

    const attachment = await this.prisma.thesisKanbanAttachment.create({
      data: {
        cardId: card.id,
        sourceType: 'link',
        sourceId: null,
        title,
        url: cleanUrl,
        category: 'Referensi Dosen',
        addedByRole: 'admin',
        addedByName: adminName || 'Dosen Pembimbing',
      },
    });

    await this.logActivity({
      thesisStudentId: student.id,
      cardId: card.id,
      actorRole: 'admin',
      actorName: adminName || 'Dosen Pembimbing',
      action: 'attachment_added',
      cardTitle: card.title,
      detail: `Melampirkan referensi "${attachment.title}" pada "${card.title}"`,
    });

    return attachment;
  }

  // ---- Capstone Team Invitation & Management ----

  async searchCapstoneCandidates(email: string, query?: string) {
    const caller = await this.resolveStudentByEmail(email);
    if (!isCapstoneScheme(caller.scheme)) {
      throw new ForbiddenException(
        'Fitur undang tim hanya tersedia untuk mahasiswa skema Capstone.',
      );
    }

    const existingMembers = await this.prisma.thesisKanbanTeamMember.findMany({
      where: { boardOwnerId: caller.id },
      select: { email: true, memberStudentId: true },
    });
    const excludedEmails = new Set(
      existingMembers.map((m) => m.email.toLowerCase()),
    );
    if (caller.email) excludedEmails.add(caller.email.toLowerCase());
    const excludedIds = new Set(
      existingMembers
        .map((m) => m.memberStudentId)
        .filter((id): id is string => Boolean(id)),
    );
    excludedIds.add(caller.id);

    const students = await this.prisma.thesisStudent.findMany({
      where: {
        id: { not: caller.id },
        status: { not: 'Selesai' },
      },
      orderBy: [{ name: 'asc' }],
      select: {
        id: true,
        nim: true,
        name: true,
        email: true,
        scheme: true,
      },
      take: 80,
    });

    const q = (query ?? '').trim().toLowerCase();
    return students
      .filter((s) => {
        if (excludedIds.has(s.id)) return false;
        if (s.email && excludedEmails.has(s.email.toLowerCase())) return false;
        if (!q) return isCapstoneScheme(s.scheme);
        const hay = `${s.name ?? ''} ${s.nim} ${s.email ?? ''}`.toLowerCase();
        return hay.includes(q);
      })
      .slice(0, 15)
      .map((s) => ({
        id: s.id,
        nim: s.nim,
        name: s.name || s.nim,
        email: s.email,
        scheme: s.scheme || 'Reguler',
      }));
  }

  async inviteCapstoneMember(email: string, dto: InviteCapstoneMemberDto) {
    const owner = await this.resolveStudentByEmail(email);
    if (!isCapstoneScheme(owner.scheme)) {
      throw new ForbiddenException(
        'Fitur undang tim hanya tersedia untuk mahasiswa skema Capstone.',
      );
    }

    const currentCount = await this.prisma.thesisKanbanTeamMember.count({
      where: { boardOwnerId: owner.id },
    });
    if (currentCount >= MAX_TEAM_MEMBERS_PER_BOARD) {
      throw new BadRequestException(
        `Maksimal ${MAX_TEAM_MEMBERS_PER_BOARD} anggota tim per papan Capstone.`,
      );
    }

    let targetEmail = dto.email?.trim().toLowerCase() ?? '';
    let targetName = dto.name?.trim() ?? '';
    let targetNim: string | null = null;
    let targetStudentId: string | null = null;

    if (dto.studentId) {
      const targetStudent = await this.prisma.thesisStudent.findUnique({
        where: { id: dto.studentId },
      });
      if (!targetStudent) {
        throw new NotFoundException('Mahasiswa rekan tim tidak ditemukan.');
      }
      if (targetStudent.id === owner.id) {
        throw new BadRequestException('Anda sudah menjadi pemilik papan ini.');
      }
      if (!targetStudent.email) {
        throw new BadRequestException(
          'Mahasiswa tersebut belum memiliki alamat email akun untuk kolaborasi papan.',
        );
      }
      targetStudentId = targetStudent.id;
      targetEmail = targetStudent.email.trim().toLowerCase();
      targetName = targetStudent.name || targetStudent.nim;
      targetNim = targetStudent.nim;
    } else if (targetEmail) {
      if (owner.email && targetEmail === owner.email.trim().toLowerCase()) {
        throw new BadRequestException('Tidak dapat mengundang email Anda sendiri.');
      }
      const matched = await this.prisma.thesisStudent.findFirst({
        where: { email: targetEmail },
      });
      if (matched) {
        targetStudentId = matched.id;
        targetName = targetName || matched.name || matched.nim;
        targetNim = matched.nim;
      } else {
        targetName = targetName || targetEmail.split('@')[0];
      }
    } else {
      throw new BadRequestException(
        'Pilih rekan mahasiswa Capstone atau masukkan email anggota tim.',
      );
    }

    const existing = await this.prisma.thesisKanbanTeamMember.findUnique({
      where: {
        boardOwnerId_email: {
          boardOwnerId: owner.id,
          email: targetEmail,
        },
      },
    });
    if (existing) {
      throw new BadRequestException('Anggota tim tersebut sudah bergabung di papan ini.');
    }

    const created = await this.prisma.thesisKanbanTeamMember.create({
      data: {
        boardOwnerId: owner.id,
        memberStudentId: targetStudentId,
        email: targetEmail,
        name: targetName.slice(0, 120),
        nim: targetNim,
        role: 'member',
        invitedByName: owner.name || owner.nim,
      },
    });

    await this.logActivity({
      thesisStudentId: owner.id,
      cardId: null,
      actorRole: 'student',
      actorName: owner.name || owner.nim,
      action: 'member_invited',
      cardTitle: 'Tim Capstone',
      detail: `Mengundang ${created.name} (${created.email}) ke papan tugas Capstone`,
    });

    return created;
  }

  async removeCapstoneMember(email: string, memberId: string) {
    const owner = await this.resolveStudentByEmail(email);
    const member = await this.prisma.thesisKanbanTeamMember.findFirst({
      where: { id: memberId, boardOwnerId: owner.id },
    });
    if (!member) {
      throw new NotFoundException('Anggota tim tidak ditemukan.');
    }

    await this.prisma.thesisKanbanTeamMember.delete({
      where: { id: member.id },
    });

    await this.logActivity({
      thesisStudentId: owner.id,
      cardId: null,
      actorRole: 'student',
      actorName: owner.name || owner.nim,
      action: 'member_removed',
      cardTitle: 'Tim Capstone',
      detail: `Menghapus ${member.name} dari papan tugas Capstone`,
    });

    return { deleted: true, id: member.id };
  }

  // ---- Comments ----

  async addCommentForStudent(
    student: { id: string; name: string | null; nim: string },
    cardId: string,
    dto: CreateKanbanCommentDto,
    actor: { role: 'student' | 'admin'; name: string },
  ) {
    const card = await this.assertCardOwnership(cardId, student.id);
    const body = dto.body.trim();
    if (!body) {
      throw new BadRequestException('Isi catatan tidak boleh kosong.');
    }

    const comment = await this.prisma.thesisKanbanComment.create({
      data: {
        cardId: card.id,
        authorRole: actor.role,
        authorName: actor.name,
        body,
      },
    });

    await this.logActivity({
      thesisStudentId: student.id,
      cardId: card.id,
      actorRole: actor.role,
      actorName: actor.name,
      action: 'comment_added',
      cardTitle: card.title,
      detail: `Menambahkan komentar pada "${card.title}": ${body.slice(0, 90)}${body.length > 90 ? '…' : ''}`,
    });

    return comment;
  }

  async addMyComment(
    email: string,
    cardId: string,
    dto: CreateKanbanCommentDto,
    ownerId?: string,
  ) {
    const ctx = await this.resolveStudentBoardContext(email, ownerId);
    return this.addCommentForStudent(ctx.boardOwner, cardId, dto, {
      role: 'student',
      name: ctx.actorName,
    });
  }

  async addAdminComment(
    studentId: string,
    cardId: string,
    dto: CreateKanbanCommentDto,
    adminName: string,
  ) {
    const student = await this.resolveStudentById(studentId);
    return this.addCommentForStudent(student, cardId, dto, {
      role: 'admin',
      name: adminName || 'Dosen Pembimbing',
    });
  }

  // ---- Admin Overview ----

  async getAdminOverview() {
    const [students, recentActivities] = await Promise.all([
      this.prisma.thesisStudent.findMany({
        orderBy: [{ status: 'asc' }, { order: 'asc' }, { name: 'asc' }],
        select: {
          id: true,
          nim: true,
          name: true,
          email: true,
          thesisTitle: true,
          scheme: true,
          status: true,
          _count: {
            select: { kanbanTeamOwned: true },
          },
          kanbanCards: {
            select: {
              id: true,
              column: true,
              dueDate: true,
              updatedAt: true,
            },
          },
          kanbanActivities: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            select: {
              action: true,
              cardTitle: true,
              detail: true,
              actorRole: true,
              createdAt: true,
            },
          },
        },
      }),
      this.prisma.thesisKanbanActivity.findMany({
        orderBy: { createdAt: 'desc' },
        take: 80,
        include: {
          thesisStudent: {
            select: { id: true, nim: true, name: true },
          },
        },
      }),
    ]);

    const todayStart = new Date();
    todayStart.setUTCHours(0, 0, 0, 0);

    let totalCards = 0;
    let totalInProgress = 0;
    let totalReview = 0;
    let totalRevision = 0;
    let totalDone = 0;
    let totalOverdue = 0;

    const studentSummaries = students.map((student) => {
      const stats = this.computeStats(student.kanbanCards);
      totalCards += stats.total;
      totalInProgress += stats.byColumn.in_progress;
      totalReview += stats.byColumn.review;
      totalRevision += stats.byColumn.revision;
      totalDone += stats.byColumn.done;
      totalOverdue += stats.overdueCount;
      const latest = student.kanbanActivities[0] ?? null;

      return {
        studentId: student.id,
        nim: student.nim,
        name: student.name || student.nim,
        email: student.email,
        thesisTitle: student.thesisTitle,
        scheme: student.scheme || 'Reguler',
        status: student.status,
        teamMemberCount: student._count.kanbanTeamOwned + 1,
        ...stats,
        lastActivityAt: latest?.createdAt ?? null,
        lastActivityDetail: latest?.detail ?? null,
        lastActivityActorRole: latest?.actorRole ?? null,
      };
    });

    const todayActivities = recentActivities.filter(
      (a) => a.createdAt.getTime() >= todayStart.getTime(),
    ).length;

    return {
      totals: {
        students: students.length,
        activeStudents: students.filter((s) => s.status !== 'Selesai').length,
        totalCards,
        inProgress: totalInProgress,
        review: totalReview,
        revision: totalRevision,
        done: totalDone,
        overdue: totalOverdue,
        todayActivities,
      },
      students: studentSummaries,
      recentActivities: recentActivities.map((act) => ({
        id: act.id,
        thesisStudentId: act.thesisStudentId,
        studentName: act.thesisStudent.name || act.thesisStudent.nim,
        studentNim: act.thesisStudent.nim,
        cardId: act.cardId,
        actorRole: act.actorRole,
        actorName: act.actorName,
        action: act.action,
        cardTitle: act.cardTitle,
        fromColumn: act.fromColumn,
        toColumn: act.toColumn,
        detail: act.detail,
        createdAt: act.createdAt,
      })),
    };
  }
}
