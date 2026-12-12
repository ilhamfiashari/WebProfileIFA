import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';

@Injectable()
export class CategoriesService {
  constructor(private prisma: PrismaService) {}

  findAll() {
    return this.prisma.category.findMany({
      orderBy: { name: 'asc' },
      include: {
        _count: { select: { posts: true } },
      },
    });
  }

  async findOneAny(id: string) {
    const item = await this.prisma.category.findUnique({ where: { id } });
    if (!item) throw new NotFoundException(`Category "${id}" not found`);
    return item;
  }

  async create(dto: CreateCategoryDto) {
    if (dto.parentId) await this.findOneAny(dto.parentId);
    return this.prisma.category.create({ data: dto });
  }

  async update(id: string, dto: UpdateCategoryDto) {
    await this.findOneAny(id);
    if (dto.parentId) {
      if (dto.parentId === id) {
        throw new BadRequestException('A category cannot be its own parent');
      }
      await this.findOneAny(dto.parentId);
      if (await this.isDescendant(id, dto.parentId)) {
        throw new BadRequestException(
          "Cannot set a category's own descendant as its parent",
        );
      }
    }
    return this.prisma.category.update({ where: { id }, data: dto });
  }

  async remove(id: string) {
    await this.findOneAny(id);
    return this.prisma.category.delete({ where: { id } });
  }

  /** True if `candidateId` is anywhere in `categoryId`'s subtree — used to
   * reject a parent change that would create a cycle. */
  private async isDescendant(
    categoryId: string,
    candidateId: string,
  ): Promise<boolean> {
    const children = await this.prisma.category.findMany({
      where: { parentId: categoryId },
      select: { id: true },
    });
    for (const child of children) {
      if (child.id === candidateId) return true;
      if (await this.isDescendant(child.id, candidateId)) return true;
    }
    return false;
  }
}
