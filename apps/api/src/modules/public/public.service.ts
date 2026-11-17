import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { billingAccess, isSiteOnline } from '../../common/billing-access';

type ResolvedTenant = { id: string; slug: string; name: string; canonicalHost: string };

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
 * (útil em dev). SÓ expõe dados públicos de tenants com o site no ar: ACTIVE,
 * ou PAST_DUE dentro da carência de billing (ADR-024).
 */
@Injectable()
export class PublicService {
  private readonly platformDomain: string;
  private readonly graceDays: number;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService,
  ) {
    this.platformDomain = config.get<string>('platformDomain', 'imobimaster.com.br');
    this.graceDays = config.get<number>('billing.graceDays', 7);
  }

  /** Site no ar: ACTIVE ou PAST_DUE dentro da carência (ADR-024). */
  private isOnline(tenant: { status: string; pastDueSince: Date | null }): boolean {
    return isSiteOnline(billingAccess(tenant, this.graceDays).access);
  }

  /**
   * Resolve o tenant de um host do site, só se o site estiver no ar. Público
   * porque outros módulos que atendem o site (privacy) precisam da mesma regra.
   */
  async resolveTenant(host: string): Promise<ResolvedTenant> {
    if (!host) throw new NotFoundException('Host não informado');

    // Só o principal ACTIVE interessa para o canonical: um principal que caiu
    // (DNS removido, SSL expirado) não pode virar destino de redirect.
    const tenantSelect = {
      id: true,
      slug: true,
      name: true,
      status: true,
      pastDueSince: true,
      domains: {
        where: { isPrimary: true, status: 'ACTIVE' as const },
        select: { hostname: true },
        take: 1,
      },
    };

    const domain = await this.prisma.domain.findUnique({
      where: { hostname: host },
      select: { status: true, tenant: { select: tenantSelect } },
    });

    let tenant =
      domain && domain.status === 'ACTIVE' && this.isOnline(domain.tenant) ? domain.tenant : null;

    if (!tenant) {
      const bySlug = await this.prisma.tenant.findUnique({
        where: { slug: host },
        select: tenantSelect,
      });
      if (bySlug && this.isOnline(bySlug)) tenant = bySlug;
    }

    if (!tenant) {
      throw new NotFoundException('Imobiliária não encontrada ou indisponível');
    }
    return {
      id: tenant.id,
      slug: tenant.slug,
      name: tenant.name,
      canonicalHost: tenant.domains[0]?.hostname ?? `${tenant.slug}.${this.platformDomain}`,
    };
  }

  /** Só o hostname canônico — o middleware do site consulta isto a cada request. */
  async getCanonicalHost(host: string) {
    const { canonicalHost } = await this.resolveTenant(host);
    return { canonicalHost };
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
      // Dois OR (localização e texto livre) precisam do AND, senão um
      // sobrescreveria o outro no objeto.
      AND: [
        // `address` é Json — o campo "Cidade ou bairro" da busca casa com
        // qualquer um dos dois paths.
        ...(filters.city
          ? [
              {
                OR: [
                  { address: { path: ['city'], string_contains: filters.city } },
                  { address: { path: ['neighborhood'], string_contains: filters.city } },
                ],
              },
            ]
          : []),
        ...(filters.q
          ? [
              {
                OR: [
                  { title: { contains: filters.q, mode: 'insensitive' as const } },
                  { description: { contains: filters.q, mode: 'insensitive' as const } },
                ],
              },
            ]
          : []),
      ],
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
