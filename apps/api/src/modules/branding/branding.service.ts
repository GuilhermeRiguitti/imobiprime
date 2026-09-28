import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';
import { RevalidateService } from '../revalidate/revalidate.service';
import type { CreateUploadUrlInput, UpdateBrandingInput } from '../../contracts';
import { Prisma } from '@prisma/client';
import { toJson } from '../../common/json';

@Injectable()
export class BrandingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly revalidate: RevalidateService,
  ) {}

  /** Presigned URL para assets da marca (logo, favicon, OG, banners). */
  async createUploadUrl(tenantId: string, dto: CreateUploadUrlInput) {
    const key = this.storage.buildTenantKey(tenantId, 'branding', dto.filename);
    return this.storage.createPresignedUpload(key, dto.contentType, dto.size);
  }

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
      ...(banners !== undefined ? { banners: toJson(banners) } : {}),
      ...(socialLinks !== undefined
        ? { socialLinks: toJson(socialLinks) }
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

    this.revalidate.trigger('branding.updated');

    return branding;
  }
}
