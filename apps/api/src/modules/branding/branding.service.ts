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
    // Campos Json precisam de cast; só inclui no payload se vierem no dto.
    const { banners, socialLinks, ...rest } = dto;
    const data: Prisma.BrandingUncheckedUpdateInput = {
      ...rest,
      ...(banners !== undefined ? { banners: banners as Prisma.InputJsonValue } : {}),
      ...(socialLinks !== undefined
        ? { socialLinks: socialLinks as Prisma.InputJsonValue }
        : {}),
    };

    const branding = await this.prisma.branding.upsert({
      where: { tenantId },
      create: { tenantId, ...data } as Prisma.BrandingUncheckedCreateInput,
      update: data,
    });

    await this.prisma.auditLog.create({
      data: { tenantId, actorId, action: 'branding.updated' },
    });

    return branding;
  }
}
