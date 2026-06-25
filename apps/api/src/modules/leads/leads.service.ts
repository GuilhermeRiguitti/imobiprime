import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { EmailService } from '../email/email.service';
import type {
  CreateLeadInput,
  UpdateLeadStatusInput,
  PaginationQuery,
  PaginatedResponse,
} from '../../contracts';
import { Prisma } from '@prisma/client';

type Lead = Prisma.LeadGetPayload<{ include: { property: { select: { title: true } } } }>;

@Injectable()
export class LeadsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailService,
  ) {}

  async create(tenantId: string, dto: CreateLeadInput, ip?: string, userAgent?: string) {
    const lead = await this.prisma.lead.create({
      data: {
        tenantId,
        name: dto.name,
        email: dto.email,
        phone: dto.phone,
        message: dto.message,
        propertyId: dto.propertyId,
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

    // Notificar quem gerencia leads (ADMIN/MODERADOR/MARKETING) — pegar e-mails
    const owners = await this.prisma.membership.findMany({
      where: { tenantId, role: { in: ['ADMIN', 'MODERADOR', 'MARKETING'] } },
      include: { user: { select: { email: true } } },
    });

    for (const m of owners) {
      await this.email.sendLeadNotification(
        m.user.email,
        dto.name,
        lead.property?.title,
      );
    }

    return lead;
  }

  async findAll(tenantId: string, pagination: PaginationQuery): Promise<PaginatedResponse<Lead>> {
    const where: Prisma.LeadWhereInput = { tenantId, deletedAt: null };

    const [total, data] = await Promise.all([
      this.prisma.lead.count({ where }),
      this.prisma.lead.findMany({
        where,
        include: { property: { select: { title: true } } },
        orderBy: { createdAt: 'desc' },
        skip: (pagination.page - 1) * pagination.limit,
        take: pagination.limit,
      }),
    ]);

    return {
      data,
      meta: { total, page: pagination.page, limit: pagination.limit, totalPages: Math.ceil(total / pagination.limit) },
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
