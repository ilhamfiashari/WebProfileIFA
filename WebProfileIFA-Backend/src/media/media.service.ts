import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { existsSync, statSync, unlinkSync } from 'fs';
import { extname } from 'path';
import { courseMaterialFileDiskPath } from '../course-materials/course-material-storage';
import { plagiarismCheckFilePath } from '../plagiarism-checks/plagiarism-check-storage';
import { PrismaService } from '../prisma/prisma.service';
import { thesisProgressFilePath } from '../thesis-students/thesis-progress-storage';
import {
  imageFilePath,
  isSafeImageFilename,
  listImageUploads,
} from '../uploads/image-storage';
import { UpdateMediaDto } from './dto/update-media.dto';

export type MediaKind = 'image' | 'document' | 'drive';

/** A place a file is used; the screen words it in the viewer's language. */
export type MediaUsage = { type: string; label: string };

export type MediaItem = {
  id: string;
  kind: MediaKind;
  name: string;
  /** File extension without the dot, or "drive" for links. */
  ext: string;
  size: number | null;
  /** Where to preview / download / open it. */
  url: string;
  createdAt: string;
  owner: string | null;
  usedIn: MediaUsage[];
  altText: string | null;
  description: string | null;
};

export type MediaQuery = {
  type?: string;
  q?: string;
  ext?: string;
  period?: string;
  sort?: string;
  page?: number;
  pageSize?: number;
};

const DAY_MS = 24 * 60 * 60 * 1000;
const PERIOD_DAYS: Record<string, number> = {
  today: 1,
  '7d': 7,
  '30d': 30,
  '365d': 365,
};
const DEFAULT_LIMIT_MB = 5120;

function fileSize(path: string): number | null {
  try {
    return existsSync(path) ? statSync(path).size : null;
  } catch {
    return null;
  }
}

@Injectable()
export class MediaService {
  constructor(private readonly prisma: PrismaService) {}

  /** Which pages/records refer to each uploaded image, by filename. */
  private async imageUsage(): Promise<Map<string, MediaUsage[]>> {
    const marker = '/uploads/image/';
    const [posts, projects, courses, certifications, experiences] =
      await Promise.all([
        this.prisma.post.findMany({
          where: {
            OR: [
              { image: { contains: marker } },
              { content: { contains: marker } },
            ],
          },
          select: { title: true, image: true, content: true },
        }),
        this.prisma.project.findMany({
          where: {
            OR: [
              { image: { contains: marker } },
              { content: { contains: marker } },
            ],
          },
          select: { title: true, image: true, content: true },
        }),
        this.prisma.course.findMany({
          where: { image: { contains: marker } },
          select: { name: true, image: true },
        }),
        this.prisma.certification.findMany({
          where: { image: { contains: marker } },
          select: { name: true, image: true },
        }),
        this.prisma.experience.findMany({
          where: { logo: { contains: marker } },
          select: { position: true, logo: true },
        }),
      ]);

    const usage = new Map<string, MediaUsage[]>();
    const add = (
      text: string | null | undefined,
      type: string,
      label: string,
    ) => {
      if (!text) return;
      for (const match of text.matchAll(
        /\/uploads\/image\/([a-z0-9-]+\.(?:png|jpe?g))/gi,
      )) {
        const list = usage.get(match[1]) ?? [];
        if (!list.some((item) => item.type === type && item.label === label)) {
          list.push({ type, label });
        }
        usage.set(match[1], list);
      }
    };
    for (const post of posts) {
      add(post.image, 'post', post.title);
      add(post.content, 'post', post.title);
    }
    for (const project of projects) {
      add(project.image, 'project', project.title);
      add(project.content, 'project', project.title);
    }
    for (const course of courses) add(course.image, 'course', course.name);
    for (const item of certifications)
      add(item.image, 'certification', item.name);
    for (const item of experiences) add(item.logo, 'experience', item.position);
    return usage;
  }

  private async everything(): Promise<MediaItem[]> {
    const [images, meta, usage, progress, checks, documents, materials] =
      await Promise.all([
        Promise.resolve(listImageUploads()),
        this.prisma.mediaMeta.findMany(),
        this.imageUsage(),
        this.prisma.thesisProgress.findMany({
          where: {
            OR: [{ fileName: { not: null } }, { driveLink: { not: null } }],
          },
          select: {
            id: true,
            date: true,
            fileName: true,
            driveLink: true,
            createdAt: true,
            thesisStudent: { select: { name: true, nim: true } },
          },
        }),
        this.prisma.plagiarismCheckRequest.findMany({
          select: {
            id: true,
            bapDocumentName: true,
            driveFolderLink: true,
            createdAt: true,
            thesisStudent: { select: { name: true, nim: true } },
          },
        }),
        this.prisma.thesisDocument.findMany({
          select: {
            id: true,
            category: true,
            title: true,
            driveLink: true,
            createdAt: true,
            thesisStudent: { select: { name: true, nim: true } },
          },
        }),
        this.prisma.courseMaterialFile.findMany({
          select: {
            id: true,
            materialId: true,
            originalName: true,
            createdAt: true,
            material: {
              select: {
                meetingNumber: true,
                title: true,
                course: { select: { name: true } },
              },
            },
          },
        }),
      ]);

    const metaByName = new Map(meta.map((row) => [row.filename, row]));
    const who = (student: { name: string | null; nim: string }) =>
      student.name || student.nim;
    const items: MediaItem[] = [];

    for (const image of images) {
      const row = metaByName.get(image.filename);
      items.push({
        id: `img:${image.filename}`,
        kind: 'image',
        name: image.filename,
        ext: extname(image.filename).slice(1).toLowerCase(),
        size: fileSize(imageFilePath(image.filename)),
        url: image.url,
        createdAt: image.uploadedAt,
        owner: null,
        usedIn: usage.get(image.filename) ?? [],
        altText: row?.altText ?? null,
        description: row?.description ?? null,
      });
    }

    for (const entry of progress) {
      const owner = who(entry.thesisStudent);
      const day = entry.date.toISOString().slice(0, 10);
      if (entry.fileName) {
        const ext = extname(entry.fileName).slice(1).toLowerCase();
        items.push({
          id: `prog:${entry.id}`,
          kind: 'document',
          name: entry.fileName,
          ext,
          size: fileSize(thesisProgressFilePath(entry.id, `.${ext}`)),
          url: `/api/admin/thesis-students/progress/${entry.id}/file`,
          createdAt: entry.createdAt.toISOString(),
          owner,
          usedIn: [{ type: 'progress', label: day }],
          altText: null,
          description: null,
        });
      }
      if (entry.driveLink) {
        items.push({
          id: `drive-prog:${entry.id}`,
          kind: 'drive',
          name: `Riwayat bimbingan ${day}`,
          ext: 'drive',
          size: null,
          url: entry.driveLink,
          createdAt: entry.createdAt.toISOString(),
          owner,
          usedIn: [{ type: 'progress', label: day }],
          altText: null,
          description: null,
        });
      }
    }

    for (const check of checks) {
      const owner = who(check.thesisStudent);
      items.push({
        id: `bap:${check.id}`,
        kind: 'document',
        name: check.bapDocumentName,
        ext: 'pdf',
        size: fileSize(plagiarismCheckFilePath(check.id)),
        url: `/api/admin/plagiarism-checks/${check.id}/file`,
        createdAt: check.createdAt.toISOString(),
        owner,
        usedIn: [{ type: 'plagiarism', label: '' }],
        altText: null,
        description: null,
      });
      items.push({
        id: `drive-plag:${check.id}`,
        kind: 'drive',
        name: 'Folder Turnitin',
        ext: 'drive',
        size: null,
        url: check.driveFolderLink,
        createdAt: check.createdAt.toISOString(),
        owner,
        usedIn: [{ type: 'plagiarism', label: '' }],
        altText: null,
        description: null,
      });
    }

    for (const document of documents) {
      items.push({
        id: `drive-doc:${document.id}`,
        kind: 'drive',
        name: document.title || document.category,
        ext: 'drive',
        size: null,
        url: document.driveLink,
        createdAt: document.createdAt.toISOString(),
        owner: who(document.thesisStudent),
        usedIn: [{ type: 'document', label: document.category }],
        altText: null,
        description: null,
      });
    }

    for (const file of materials) {
      items.push({
        id: `mat:${file.id}`,
        kind: 'document',
        name:
          file.originalName ||
          `${file.material.course.name} · ${file.material.title}`,
        ext: 'pdf',
        size: fileSize(courseMaterialFileDiskPath(file.id)),
        url: `/courses/materials/file/${file.materialId}/${file.id}`,
        createdAt: file.createdAt.toISOString(),
        owner: null,
        usedIn: [
          { type: 'material', label: String(file.material.meetingNumber) },
        ],
        altText: null,
        description: null,
      });
    }
    return items;
  }

  /** Bytes on disk for every kind of upload, against the configured limit. */
  private storage() {
    const sizes = [
      ...listImageUploads().map(
        (image) => fileSize(imageFilePath(image.filename)) ?? 0,
      ),
    ];
    return sizes.reduce((sum, size) => sum + size, 0);
  }

  async list(query: MediaQuery) {
    const all = await this.everything();
    const term = query.q?.trim().toLowerCase();
    const days = query.period ? PERIOD_DAYS[query.period] : undefined;
    const since = days ? Date.now() - days * DAY_MS : null;

    const counts = { all: all.length, image: 0, document: 0, drive: 0 };
    for (const item of all) counts[item.kind] += 1;

    const filtered = all.filter(
      (item) =>
        (!query.type || item.kind === query.type) &&
        (!query.ext || item.ext === query.ext) &&
        (since === null || new Date(item.createdAt).getTime() >= since) &&
        (!term ||
          [
            item.name,
            item.owner,
            item.altText,
            ...item.usedIn.map((use) => use.label),
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase()
            .includes(term)),
    );

    const sorters: Record<string, (a: MediaItem, b: MediaItem) => number> = {
      newest: (a, b) => b.createdAt.localeCompare(a.createdAt),
      oldest: (a, b) => a.createdAt.localeCompare(b.createdAt),
      name: (a, b) => a.name.localeCompare(b.name, 'id'),
      size: (a, b) => (b.size ?? -1) - (a.size ?? -1),
    };
    filtered.sort(sorters[query.sort ?? 'newest'] ?? sorters.newest);

    const pageSize = Math.min(Math.max(query.pageSize ?? 12, 1), 60);
    const page = Math.max(query.page ?? 1, 1);
    // Bytes on disk for every uploaded file (links take no space).
    const usedBytes = all.reduce((sum, item) => sum + (item.size ?? 0), 0);
    const limitMb =
      Number(process.env.MEDIA_STORAGE_LIMIT_MB) || DEFAULT_LIMIT_MB;

    return {
      items: filtered.slice((page - 1) * pageSize, page * pageSize),
      total: filtered.length,
      page,
      pageSize,
      counts,
      exts: [...new Set(all.map((item) => item.ext))].sort(),
      storage: { usedBytes, limitBytes: limitMb * 1024 * 1024 },
    };
  }

  private assertImageName(filename: string) {
    if (!isSafeImageFilename(filename)) {
      throw new NotFoundException('Image not found.');
    }
    if (!existsSync(imageFilePath(filename))) {
      throw new NotFoundException('Image not found.');
    }
  }

  async updateImage(filename: string, dto: UpdateMediaDto) {
    this.assertImageName(filename);
    const altText = dto.altText?.trim() || null;
    const description = dto.description?.trim() || null;
    await this.prisma.mediaMeta.upsert({
      where: { filename },
      create: { filename, altText, description },
      update: { altText, description },
    });
    return { filename, altText, description };
  }

  /** Deletes the file for good — but never one a page still shows. */
  async deleteImage(filename: string) {
    this.assertImageName(filename);
    const usage = (await this.imageUsage()).get(filename) ?? [];
    if (usage.length > 0) {
      throw new ConflictException(
        `This image is still used in: ${usage.map((use) => `${use.type} "${use.label}"`).join(', ')}. Remove it there first.`,
      );
    }
    try {
      unlinkSync(imageFilePath(filename));
    } catch {
      throw new BadRequestException('The file could not be deleted.');
    }
    await this.prisma.mediaMeta.deleteMany({ where: { filename } });
    return { deleted: true };
  }
}
