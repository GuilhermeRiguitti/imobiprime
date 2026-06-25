import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import type { UpdateBrandingInput } from '../../contracts';
import { Prisma } from '@prisma/client';

@Injectable()
export class BrandingService {
  constructor(private readonly prisma: PrismaService) {}

  async findOne(tenantId: string) {
    return this.prisma.branding.upsert({
      where: { tenantId },
      create: { tenantId },
      update: {},
    });
  }

  async update(tenantId: string, dto: UpdateBrandingInput, actorId: string) {
    const branding = await this.prisma.branding.upsert({
      where: { tenantId },
      create: {
        tenantId,
        ...dto,
        banners: dto.banners as Prisma.InputJsonValue | undefined,
      },
      update: {
        ...dto,
        banners: dto.banners as Prisma.InputJsonValue | undefined,
      },
    });

    await this.prisma.auditLog.create({
      data: { tenantId, actorId, action: 'branding.updated' },
    });

    return branding;
  }
}
