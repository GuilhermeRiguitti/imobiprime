import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { billingAccess, isSiteOnline } from '../../common/billing-access';
import { PrismaService } from '../../prisma/prisma.service';
import { EmailService } from '../email/email.service';
import type {
  CreateLeadInput,
  UpdateLeadStatusInput,
  LeadFilters,
  PaginatedResponse,
} from '../../contracts';
import { Prisma } from '@prisma/client';

type Lead = Prisma.LeadGetPayload<{ include: { property: { select: { title: true } } } }>;

// Teto de notificações por lead: evita amplificação de e-mail via POST público.
const MAX_LEAD_NOTIFICATIONS = 5;

@Injectable()
export class LeadsService {
  private readonly logger = new Logger(LeadsService.name);

  private readonly graceDays: number;

  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailService,
    config: ConfigService,
  ) {
    this.graceDays = config.get<number>('billing.graceDays', 7);
  }

  async create(
    tenantId: string | undefined,
    dto: CreateLeadInput,
    ip?: string,
    userAgent?: string,
  ) {
    // Rota pública: o tenantId vem de header não-autenticado — validar antes de usar.
    if (!tenantId) throw new BadRequestException('Tenant não informado');
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { id: true, status: true, pastDueSince: true },
    });
    // Só aceita lead enquanto o site do tenant está no ar (ADR-024): com a
    // carência vencida o site sai do ar e não pode continuar recebendo dados.
    if (!tenant || !isSiteOnline(billingAccess(tenant, this.graceDays).access)) {
      throw new NotFoundException('Tenant não encontrado');
    }

    // Honeypot: bots preenchem o campo oculto — responde sucesso sem persistir.
    if (dto.website) {
      this.logger.warn(`Honeypot acionado (tenant ${tenantId}, ip ${ip ?? '?'}) — lead descartado`);
      return { id: 'ok', status: 'NEW' };
    }

    // propertyId forjado não pode vincular lead a imóvel de outro tenant.
    let propertyId: string | undefined = dto.propertyId;
    if (propertyId) {
      const property = await this.prisma.property.findUnique({
        where: { id: propertyId },
        select: { tenantId: true, deletedAt: true },
      });
      if (!property || property.tenantId !== tenantId || property.deletedAt) {
        propertyId = undefined;
      }
    }

    const lead = await this.prisma.lead.create({
      data: {
        tenantId,
        name: dto.name,
        email: dto.email,
        phone: dto.phone,
        message: dto.message,
        propertyId,
        source: dto.source,
        utm: dto.utm as Prisma.InputJsonValue | undefined,
        consent: dto.consent,
      },
      include: { property: { select: { title: true } } },
    });

    if (dto.consent && dto.email) {
      await this.prisma.consentRecord.create({
        data: {
          tenantId,
          subject: dto.email,
          purpose: 'lead_contact',
          granted: true,
          ip,
          userAgent,
        },
      });
    }

    // Notifica quem gerencia leads (ADMIN/MODERADOR/MARKETING). Falha de e-mail
    // não pode falhar a captação — o lead já está persistido.
    try {
      const owners = await this.prisma.membership.findMany({
        where: { tenantId, role: { in: ['ADMIN', 'MODERADOR', 'MARKETING'] } },
        include: { user: { select: { email: true } } },
        orderBy: { createdAt: 'asc' },
        take: MAX_LEAD_NOTIFICATIONS,
      });
      const emails = [...new Set(owners.map((m) => m.user.email))];
      await Promise.all(
        emails.map((to) => this.email.sendLeadNotification(to, dto.name, lead.property?.title)),
      );
    } catch (err) {
      this.logger.error(`Falha ao notificar lead ${lead.id}`, (err as Error).stack);
    }

    return lead;
  }

  async findAll(tenantId: string, filters: LeadFilters): Promise<PaginatedResponse<Lead>> {
    const where: Prisma.LeadWhereInput = {
      tenantId,
      deletedAt: null,
      ...(filters.status && { status: filters.status }),
      ...(filters.propertyId && { propertyId: filters.propertyId }),
      ...(filters.source && { source: filters.source }),
      ...(filters.q && {
        OR: [
          { name: { contains: filters.q, mode: 'insensitive' } },
          { email: { contains: filters.q, mode: 'insensitive' } },
          { phone: { contains: filters.q } },
        ],
      }),
    };

    const [total, data] = await Promise.all([
      this.prisma.lead.count({ where }),
      this.prisma.lead.findMany({
        where,
        include: { property: { select: { title: true } } },
        orderBy: { createdAt: 'desc' },
        skip: (filters.page - 1) * filters.limit,
        take: filters.limit,
      }),
    ]);

    return {
      data,
      meta: {
        total,
        page: filters.page,
        limit: filters.limit,
        totalPages: Math.ceil(total / filters.limit),
      },
    };
  }

  async findOne(tenantId: string, id: string) {
    const lead = await this.prisma.lead.findUnique({
      where: { id },
      include: { property: { select: { id: true, title: true } } },
    });
    if (!lead || lead.tenantId !== tenantId || lead.deletedAt) {
      throw new NotFoundException('Lead não encontrado');
    }
    return lead;
  }

  async updateStatus(tenantId: string, id: string, dto: UpdateLeadStatusInput) {
    await this.findOne(tenantId, id);
    return this.prisma.lead.update({
      where: { id },
      data: { status: dto.status },
    });
  }

  async remove(tenantId: string, id: string) {
    await this.findOne(tenantId, id);
    await this.prisma.lead.update({ where: { id }, data: { deletedAt: new Date() } });
  }
}
