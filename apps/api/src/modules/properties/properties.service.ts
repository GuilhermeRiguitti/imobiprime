import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { RevalidateService } from '../revalidate/revalidate.service';
import { PlanLimitsService } from '../billing/plan-limits.service';
import type {
  CreatePropertyInput,
  UpdatePropertyInput,
  PropertyFilters,
  PaginationQuery,
  PaginatedResponse,
} from '../../contracts';
import { Prisma } from '@prisma/client';
import { toJson } from '../../common/json';

type PropertyWithMedia = Prisma.PropertyGetPayload<{ include: { media: true } }>;

@Injectable()
export class PropertiesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly revalidate: RevalidateService,
    private readonly planLimits: PlanLimitsService,
  ) {}

  async findAll(
    tenantId: string,
    filters: PropertyFilters,
    pagination: PaginationQuery,
  ): Promise<PaginatedResponse<PropertyWithMedia>> {
    const where: Prisma.PropertyWhereInput = {
      tenantId,
      deletedAt: null,
      ...(filters.type && { type: filters.type }),
      ...(filters.purpose && { purpose: filters.purpose }),
      ...(filters.status && { status: filters.status }),
      ...(filters.city && { address: { path: ['city'], string_contains: filters.city } }),
      ...((filters.minPrice || filters.maxPrice) && {
        price: {
          ...(filters.minPrice && { gte: filters.minPrice }),
          ...(filters.maxPrice && { lte: filters.maxPrice }),
        },
      }),
      ...(filters.minBedrooms !== undefined && { bedrooms: { gte: filters.minBedrooms } }),
    };

    const [total, data] = await Promise.all([
      this.prisma.property.count({ where }),
      this.prisma.property.findMany({
        where,
        include: { media: { orderBy: { position: 'asc' } } },
        orderBy: { createdAt: 'desc' },
        skip: (pagination.page - 1) * pagination.limit,
        take: pagination.limit,
      }),
    ]);

    return {
      data,
      meta: {
        total,
        page: pagination.page,
        limit: pagination.limit,
        totalPages: Math.ceil(total / pagination.limit),
      },
    };
  }

  async findOne(tenantId: string, id: string) {
    const property = await this.prisma.property.findUnique({
      where: { id },
      include: { media: { orderBy: { position: 'asc' } }, listings: true },
    });
    if (!property || property.tenantId !== tenantId || property.deletedAt) {
      throw new NotFoundException('Imóvel não encontrado');
    }
    return property;
  }

  async create(tenantId: string, dto: CreatePropertyInput, actorId: string) {
    await this.planLimits.assertCanCreateProperty(tenantId);

    const property = await this.prisma.property.create({
      data: {
        tenantId,
        title: dto.title,
        description: dto.description,
        type: dto.type,
        purpose: dto.purpose,
        price: dto.price,
        bedrooms: dto.bedrooms,
        bathrooms: dto.bathrooms,
        areaM2: dto.areaM2,
        address: toJson(dto.address),
      },
      include: { media: true },
    });

    await this.prisma.auditLog.create({
      data: { tenantId, actorId, action: 'property.created', target: property.id },
    });

    this.revalidate.trigger('property.created');

    return property;
  }

  async update(tenantId: string, id: string, dto: UpdatePropertyInput, actorId: string) {
    await this.findOne(tenantId, id);

    const property = await this.prisma.property.update({
      where: { id },
      data: {
        ...dto,
        address: dto.address === undefined ? undefined : toJson(dto.address),
      },
      include: { media: { orderBy: { position: 'asc' } } },
    });

    await this.prisma.auditLog.create({
      data: { tenantId, actorId, action: 'property.updated', target: id },
    });

    this.revalidate.trigger('property.updated');

    return property;
  }

  async remove(tenantId: string, id: string, actorId: string) {
    await this.findOne(tenantId, id);

    await this.prisma.property.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    await this.prisma.auditLog.create({
      data: { tenantId, actorId, action: 'property.deleted', target: id },
    });

    this.revalidate.trigger('property.deleted');
  }
}
