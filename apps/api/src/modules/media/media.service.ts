import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';
import { RevalidateService } from '../revalidate/revalidate.service';
import type { AddMediaInput, CreateUploadUrlInput, ReorderMediaInput } from '../../contracts';

@Injectable()
export class MediaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly revalidate: RevalidateService,
  ) {}

  /** Garante que o imóvel existe e pertence ao tenant (anti-IDOR). */
  private async assertProperty(tenantId: string, propertyId: string) {
    const property = await this.prisma.property.findUnique({
      where: { id: propertyId },
      select: { id: true, tenantId: true, deletedAt: true },
    });
    if (!property || property.tenantId !== tenantId || property.deletedAt) {
      throw new NotFoundException('Imóvel não encontrado');
    }
  }

  async createUploadUrl(tenantId: string, propertyId: string, dto: CreateUploadUrlInput) {
    await this.assertProperty(tenantId, propertyId);
    const key = this.storage.buildKey(tenantId, propertyId, dto.filename);
    return this.storage.createPresignedUpload(key, dto.contentType, dto.size);
  }

  async addMedia(tenantId: string, propertyId: string, dto: AddMediaInput, actorId: string) {
    await this.assertProperty(tenantId, propertyId);

    const count = await this.prisma.propertyMedia.count({ where: { propertyId } });
    const media = await this.prisma.propertyMedia.create({
      data: { propertyId, url: dto.url, alt: dto.alt, position: count },
    });

    await this.prisma.auditLog.create({
      data: { tenantId, actorId, action: 'property.media_added', target: propertyId },
    });

    this.revalidate.trigger('property.media_added');

    return media;
  }

  async reorder(tenantId: string, propertyId: string, dto: ReorderMediaInput) {
    await this.assertProperty(tenantId, propertyId);

    const existing = await this.prisma.propertyMedia.findMany({
      where: { propertyId },
      select: { id: true },
    });
    const existingIds = new Set(existing.map((m) => m.id));
    if (dto.ids.length !== existing.length || dto.ids.some((id) => !existingIds.has(id))) {
      throw new BadRequestException('Lista de ordenação não corresponde às mídias do imóvel');
    }

    await this.prisma.$transaction(
      dto.ids.map((id, index) =>
        this.prisma.propertyMedia.update({ where: { id }, data: { position: index } }),
      ),
    );

    return this.prisma.propertyMedia.findMany({
      where: { propertyId },
      orderBy: { position: 'asc' },
    });
  }

  async remove(tenantId: string, propertyId: string, mediaId: string) {
    await this.assertProperty(tenantId, propertyId);

    const media = await this.prisma.propertyMedia.findUnique({ where: { id: mediaId } });
    if (!media || media.propertyId !== propertyId) {
      throw new NotFoundException('Mídia não encontrada');
    }

    await this.storage.deleteByUrl(media.url);
    await this.prisma.propertyMedia.delete({ where: { id: mediaId } });

    this.revalidate.trigger('property.media_removed');
  }
}
