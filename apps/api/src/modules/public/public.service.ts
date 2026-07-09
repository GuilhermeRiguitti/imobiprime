import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { Prisma } from '@prisma/client';

type ResolvedTenant = { id: string; slug: string; name: string };

export interface PublicPropertyFilters {
  page?: number;
  limit?: number;
  purpose?: string;
  type?: string;
  city?: string;
  minPrice?: number;
  maxPrice?: number;
  minBedrooms?: number;
  q?: string;
}

/**
 * Camada pública (consumida pelo apps/site). Resolve o tenant por hostname
 * (subdomínio ou domínio custom, via tabela Domain ACTIVE) com fallback por slug
 * (útil em dev). SÓ expõe dados públicos de tenants ACTIVE.
 */
@Injectable()
export class PublicService {
  constructor(private readonly prisma: PrismaService) {}

  private async resolveTenant(host: string): Promise<ResolvedTenant> {
    if (!host) throw new NotFoundException('Host não informado');

    const domain = await this.prisma.domain.findUnique({
      where: { hostname: host },
      select: {
        status: true,
        tenant: { select: { id: true, slug: true, name: true, status: true } },
      },
    });

    let tenant =
      domain && domain.status === 'ACTIVE' && domain.tenant.status === 'ACTIVE'
        ? domain.tenant
        : null;

    if (!tenant) {
      const bySlug = await this.prisma.tenant.findUnique({
        where: { slug: host },
        select: { id: true, slug: true, name: true, status: true },
      });
      if (bySlug && bySlug.status === 'ACTIVE') tenant = bySlug;
    }

    if (!tenant) {
      throw new NotFoundException('Imobiliária não encontrada ou indisponível');
    }
    return { id: tenant.id, slug: tenant.slug, name: tenant.name };
  }

  async getSite(host: string) {
    const tenant = await this.resolveTenant(host);
    const [branding, marketing] = await Promise.all([
      this.prisma.branding.findUnique({ where: { tenantId: tenant.id } }),
      this.prisma.marketingConfig.findUnique({
        where: { tenantId: tenant.id },
        select: {
          ga4Id: true,
          gtmId: true,
          metaPixelId: true,
          customHead: true,
          pages: {
            select: { path: true, title: true, description: true, ogImage: true, robots: true },
            orderBy: { path: 'asc' },
          },
        },
      }),
    ]);
    return { tenant, branding, marketing };
  }

  /** Dados para o sitemap.xml dinâmico do site (imóveis ativos do tenant). */
  async getSitemap(host: string) {
    const tenant = await this.resolveTenant(host);
    const properties = await this.prisma.property.findMany({
      where: { tenantId: tenant.id, status: 'ACTIVE', deletedAt: null },
      select: { id: true, updatedAt: true },
      orderBy: { updatedAt: 'desc' },
      take: 5000,
    });
    return { tenant, properties };
  }

  async listProperties(host: string, filters: PublicPropertyFilters) {
    const tenant = await this.resolveTenant(host);
    const page = filters.page && filters.page > 0 ? filters.page : 1;
    const limit = Math.min(filters.limit && filters.limit > 0 ? filters.limit : 12, 48);

    const where: Prisma.PropertyWhereInput = {
      tenantId: tenant.id,
      status: 'ACTIVE',
      deletedAt: null,
      ...(filters.purpose ? { purpose: filters.purpose } : {}),
      ...(filters.type ? { type: filters.type } : {}),
      ...(filters.minBedrooms != null ? { bedrooms: { gte: filters.minBedrooms } } : {}),
      ...(filters.minPrice != null || filters.maxPrice != null
        ? {
            price: {
              ...(filters.minPrice != null ? { gte: filters.minPrice } : {}),
              ...(filters.maxPrice != null ? { lte: filters.maxPrice } : {}),
            },
          }
        : {}),
      // `address` é Json — filtra cidade pelo path do objeto.
      ...(filters.city
        ? { address: { path: ['city'], string_contains: filters.city } }
        : {}),
      ...(filters.q
        ? {
            OR: [
              { title: { contains: filters.q, mode: 'insensitive' } },
              { description: { contains: filters.q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [total, data] = await Promise.all([
      this.prisma.property.count({ where }),
      this.prisma.property.findMany({
        where,
        include: { media: { orderBy: { position: 'asc' } } },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    return {
      tenant,
      data,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async getProperty(host: string, id: string) {
    const tenant = await this.resolveTenant(host);
    const property = await this.prisma.property.findUnique({
      where: { id },
      include: { media: { orderBy: { position: 'asc' } } },
    });

    if (
      !property ||
      property.tenantId !== tenant.id ||
      property.status !== 'ACTIVE' ||
      property.deletedAt
    ) {
      throw new NotFoundException('Imóvel não encontrado');
    }

    return { tenant, property };
  }
}
