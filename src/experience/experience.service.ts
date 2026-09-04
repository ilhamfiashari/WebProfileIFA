import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateExperienceDto } from './dto/create-experience.dto';
import { UpdateExperienceDto } from './dto/update-experience.dto';

@Injectable()
export class ExperienceService {
  constructor(private prisma: PrismaService) {}

  findPublished() {
    return this.prisma.experience.findMany({
      where: { published: true },
      orderBy: [{ order: 'asc' }, { startDate: 'desc' }],
    });
  }

  findAll() {
    return this.prisma.experience.findMany({
      orderBy: [{ order: 'asc' }, { startDate: 'desc' }],
    });
  }

  async findPublishedById(id: string) {
    const item = await this.prisma.experience.findUnique({ where: { id } });
    if (!item || !item.published) {
      throw new NotFoundException(`Experience "${id}" not found`);
    }
    return item;
  }

  async findOneAny(id: string) {
    const item = await this.prisma.experience.findUnique({ where: { id } });
    if (!item) throw new NotFoundException(`Experience "${id}" not found`);
    return item;
  }

  create(dto: CreateExperienceDto) {
    return this.prisma.experience.create({
      data: {
        ...dto,
        startDate: new Date(dto.startDate),
        endDate: dto.endDate ? new Date(dto.endDate) : null,
      },
    });
  }

  async update(id: string, dto: UpdateExperienceDto) {
    await this.findOneAny(id);
    return this.prisma.experience.update({
      where: { id },
      data: {
        ...dto,
        startDate: dto.startDate ? new Date(dto.startDate) : undefined,
        endDate:
          dto.endDate === undefined
            ? undefined
            : dto.endDate
              ? new Date(dto.endDate)
              : null,
      },
    });
  }

  async remove(id: string) {
    await this.findOneAny(id);
    return this.prisma.experience.delete({ where: { id } });
  }
}
