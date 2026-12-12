import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCertificationDto } from './dto/create-certification.dto';
import { UpdateCertificationDto } from './dto/update-certification.dto';

@Injectable()
export class CertificationsService {
  constructor(private prisma: PrismaService) {}

  findPublished() {
    return this.prisma.certification.findMany({
      where: { published: true },
      orderBy: { order: 'asc' },
    });
  }

  findAll() {
    return this.prisma.certification.findMany({ orderBy: { order: 'asc' } });
  }

  async findOneAny(id: string) {
    const item = await this.prisma.certification.findUnique({ where: { id } });
    if (!item) throw new NotFoundException(`Certification "${id}" not found`);
    return item;
  }

  create(dto: CreateCertificationDto) {
    return this.prisma.certification.create({ data: dto });
  }

  async update(id: string, dto: UpdateCertificationDto) {
    await this.findOneAny(id);
    return this.prisma.certification.update({ where: { id }, data: dto });
  }

  async remove(id: string) {
    await this.findOneAny(id);
    return this.prisma.certification.delete({ where: { id } });
  }
}
