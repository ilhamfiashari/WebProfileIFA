import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateSkillDto } from './dto/create-skill.dto';
import { UpdateSkillDto } from './dto/update-skill.dto';

@Injectable()
export class SkillsService {
  constructor(private prisma: PrismaService) {}

  findPublished() {
    return this.prisma.skill.findMany({
      where: { published: true },
      orderBy: [{ rating: 'desc' }, { order: 'asc' }],
    });
  }

  findAll() {
    return this.prisma.skill.findMany({ orderBy: { order: 'asc' } });
  }

  async findOneAny(id: string) {
    const item = await this.prisma.skill.findUnique({ where: { id } });
    if (!item) throw new NotFoundException(`Skill "${id}" not found`);
    return item;
  }

  create(dto: CreateSkillDto) {
    return this.prisma.skill.create({ data: dto });
  }

  async update(id: string, dto: UpdateSkillDto) {
    await this.findOneAny(id);
    return this.prisma.skill.update({ where: { id }, data: dto });
  }

  async remove(id: string) {
    await this.findOneAny(id);
    return this.prisma.skill.delete({ where: { id } });
  }
}
