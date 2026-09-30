import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, randomBytes } from 'crypto';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { EmailService } from '../email/email.service';
import { PublicService } from '../public/public.service';
import type {
  CorrectLeadInput,
  CreatePrivacyRequestInput,
  PrivacyRequestFiltersQuery,
  PrivacyRequestType,
  ResolvePrivacyRequestInput,
} from '../../contracts';

const DAY_MS = 24 * 60 * 60 * 1000;
/** Validade do link de confirmação enviado ao titular. */
const VERIFY_TTL_MS = 3 * DAY_MS;
/** Prazo de resposta ao titular a partir da confirmação (docs/09 §5). */
const RESPONSE_SLA_DAYS = 15;
/** Teto de pedidos abertos por e-mail+tenant: evita spam de e-mail de confirmação. */
const MAX_PENDING_PER_EMAIL = 3;
/** Nome que substitui o do titular na anonimização (Lead.name é obrigatório). */
export const ANONYMIZED_NAME = 'Titular anonimizado';

export const PRIVACY_TYPE_LABELS: Record<PrivacyRequestType, string> = {
  ACCESS: 'acesso aos dados',
  CORRECTION: 'correção de dados',
  DELETION: 'eliminação de dados',
  PORTABILITY: 'portabilidade dos dados',
  CONSENT_REVOCATION: 'revogação de consentimento',
};

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');
/** Pseudônimo estável do e-mail: mantém a prova de consentimento ligável sem guardar o e-mail. */
const pseudonymize = (email: string) =>
  `anon:${createHash('sha256').update(email.trim().toLowerCase()).digest('hex')}`;

/**
 * Direitos do titular (LGPD Art. 18) sobre dados de LEAD — ADR-025.
 *
 * Papéis (docs/09 §1): a imobiliária (tenant) é a CONTROLADORA dos leads; a
 * ImobiMaster é OPERADORA. Por isso o fluxo só registra, confirma a identidade
 * por e-mail e entrega o pedido ao ADMIN do tenant, que decide e executa pelo
 * painel. Nada aqui atua sobre dados sem uma ação do controlador.
 *
 * Por que confirmar o e-mail: o pedido chega por formulário público. Sem a
 * confirmação, qualquer pessoa pediria a eliminação (ou o acesso) dos dados de
 * outra só sabendo o e-mail dela.
 */
@Injectable()
export class PrivacyService {
  private readonly logger = new Logger(PrivacyService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailService,
    private readonly publicService: PublicService,
    private readonly config: ConfigService,
  ) {}

  // ─── Público (site do tenant) ─────────────────────────────────────────────

  /**
   * Registra o pedido e envia o link de confirmação ao e-mail informado.
   * A resposta é SEMPRE genérica: não revela se o e-mail tem dados no tenant.
   */
  async create(dto: CreatePrivacyRequestInput, ip?: string, userAgent?: string) {
    // Honeypot: responde igual, não persiste.
    if (dto.website) return { ok: true };

    const tenant = await this.publicService.resolveTenant(dto.host);
    const email = dto.email.trim().toLowerCase();

    const pending = await this.prisma.privacyRequest.count({
      where: { tenantId: tenant.id, email, status: 'PENDING_VERIFICATION' },
    });
    if (pending >= MAX_PENDING_PER_EMAIL) return { ok: true };

    const token = randomBytes(32).toString('hex');
    const request = await this.prisma.privacyRequest.create({
      data: {
        tenantId: tenant.id,
        email,
        name: dto.name?.trim() || null,
        type: dto.type,
        details: dto.details?.trim() || null,
        verifyTokenHash: hashToken(token),
        verifyExpiresAt: new Date(Date.now() + VERIFY_TTL_MS),
        ip,
        userAgent,
      },
    });

    const confirmUrl = `${this.siteBaseUrl(tenant.canonicalHost)}/privacidade/confirmar?token=${token}`;
    await this.email.sendPrivacyVerificationEmail(
      email,
      tenant.name,
      PRIVACY_TYPE_LABELS[dto.type],
      confirmUrl,
    );
    this.logger.log(`Pedido LGPD ${request.id} criado (tenant ${tenant.id}, ${dto.type})`);
    return { ok: true };
  }

  /** Confirma a posse do e-mail: o pedido vira OPEN e o controlador é avisado. */
  async verify(token: string) {
    const request = await this.prisma.privacyRequest.findUnique({
      where: { verifyTokenHash: hashToken(token) },
      include: { tenant: { select: { name: true } } },
    });
    if (
      !request ||
      request.status !== 'PENDING_VERIFICATION' ||
      !request.verifyExpiresAt ||
      request.verifyExpiresAt < new Date()
    ) {
      throw new BadRequestException('Link inválido ou expirado. Faça uma nova solicitação.');
    }

    const verifiedAt = new Date();
    const dueAt = new Date(verifiedAt.getTime() + RESPONSE_SLA_DAYS * DAY_MS);
    // Uso único: o hash sai junto com a mudança de status.
    await this.prisma.privacyRequest.update({
      where: { id: request.id },
      data: { status: 'OPEN', verifiedAt, dueAt, verifyTokenHash: null, verifyExpiresAt: null },
    });
    await this.prisma.auditLog.create({
      data: { tenantId: request.tenantId, action: 'privacy.request_verified', target: request.id },
    });

    await this.notifyController(request.tenantId, request.tenant.name, request.type, dueAt);
    return { ok: true, tenantName: request.tenant.name };
  }

  // ─── Painel do tenant (controlador) ───────────────────────────────────────

  /** Pedidos confirmados; os não confirmados são ruído (ou abuso) e não aparecem. */
  async findAll(tenantId: string, filters: PrivacyRequestFiltersQuery) {
    const where: Prisma.PrivacyRequestWhereInput = {
      tenantId,
      status: filters.status ?? { not: 'PENDING_VERIFICATION' },
    };
    return this.prisma.privacyRequest.findMany({
      where,
      orderBy: [{ status: 'asc' }, { dueAt: 'asc' }],
      select: this.publicFields,
    });
  }

  /** Pedido + os dados do titular que o tenant guarda (para decidir e responder). */
  async findOne(tenantId: string, id: string) {
    const request = await this.findOwned(tenantId, id);
    return { request: this.strip(request), data: await this.subjectData(tenantId, request.email) };
  }

  /** Acesso/portabilidade: dados do titular em JSON, para enviar a ele. */
  async export(tenantId: string, id: string, actorId: string) {
    const request = await this.findOwned(tenantId, id);
    await this.prisma.auditLog.create({
      data: { tenantId, actorId, action: 'privacy.data_exported', target: request.id },
    });
    return {
      generatedAt: new Date().toISOString(),
      subject: request.email,
      ...(await this.subjectData(tenantId, request.email)),
    };
  }

  /**
   * Eliminação/revogação: anonimiza os leads do titular e pseudonimiza os
   * registros de consentimento, e encerra o pedido.
   *
   * Anonimizar em vez de apagar: o Art. 16 permite reter dado anonimizado, e
   * assim o funil e as métricas do tenant não mudam retroativamente. O
   * ConsentRecord fica com o e-mail trocado por um hash — a prova de que houve
   * consentimento continua válida (base legal), sem identificar o titular.
   */
  async anonymize(tenantId: string, id: string, actorId: string) {
    const request = await this.findOwned(tenantId, id);
    if (request.status !== 'OPEN') {
      throw new UnprocessableEntityException('Só pedidos em aberto podem ser executados');
    }

    const email = request.email;
    const [leads, consents] = await this.prisma.$transaction([
      this.prisma.lead.updateMany({
        where: { tenantId, email: { equals: email, mode: 'insensitive' } },
        data: {
          name: ANONYMIZED_NAME,
          email: null,
          phone: null,
          message: null,
          utm: Prisma.DbNull,
          consent: false,
        },
      }),
      this.prisma.consentRecord.updateMany({
        where: { tenantId, subject: { equals: email, mode: 'insensitive' } },
        data: { subject: pseudonymize(email), ip: null, userAgent: null },
      }),
      this.prisma.privacyRequest.update({
        where: { id },
        data: {
          status: 'COMPLETED',
          resolvedAt: new Date(),
          resolvedById: actorId,
          resolutionNote: 'Dados anonimizados pelo controlador.',
        },
      }),
      this.prisma.auditLog.create({
        data: { tenantId, actorId, action: 'privacy.data_anonymized', target: id },
      }),
    ]);

    // O e-mail do próprio pedido também é dado pessoal: os pedidos desse
    // titular já encerrados perdem o e-mail (fica o pseudônimo).
    await this.prisma.privacyRequest.updateMany({
      where: { tenantId, email, status: { in: ['COMPLETED', 'REJECTED'] } },
      data: { email: pseudonymize(email), name: null, details: null, ip: null, userAgent: null },
    });

    return { anonymizedLeads: leads.count, pseudonymizedConsents: consents.count };
  }

  /**
   * Correção (Art. 18, III): edita nome/e-mail/telefone de um lead DESTE
   * titular. O vínculo lead ↔ pedido é o e-mail — impede usar um pedido para
   * editar lead de outra pessoa.
   */
  async correctLead(
    tenantId: string,
    id: string,
    leadId: string,
    dto: CorrectLeadInput,
    actorId: string,
  ) {
    const request = await this.findOwned(tenantId, id);
    if (request.status !== 'OPEN') {
      throw new UnprocessableEntityException('Só pedidos em aberto podem ser executados');
    }
    const lead = await this.prisma.lead.findFirst({
      where: { id: leadId, tenantId, email: { equals: request.email, mode: 'insensitive' } },
      select: { id: true },
    });
    if (!lead) throw new NotFoundException('Lead não pertence a este titular');

    const data = {
      ...(dto.name !== undefined && { name: dto.name.trim() }),
      ...(dto.email !== undefined && { email: dto.email.trim().toLowerCase() }),
      ...(dto.phone !== undefined && { phone: dto.phone.trim() || null }),
    };
    if (Object.keys(data).length === 0) throw new BadRequestException('Nada para corrigir');

    const updated = await this.prisma.lead.update({
      where: { id: leadId },
      data,
      select: { id: true, name: true, email: true, phone: true },
    });
    await this.prisma.auditLog.create({
      data: {
        tenantId,
        actorId,
        action: 'privacy.lead_corrected',
        target: id,
        // Só os NOMES dos campos: o audit log não pode virar cópia do dado pessoal.
        metadata: { leadId, fields: Object.keys(data) },
      },
    });
    return updated;
  }

  /** Encerra manualmente (acesso respondido, correção feita, ou recusa). */
  async resolve(tenantId: string, id: string, dto: ResolvePrivacyRequestInput, actorId: string) {
    const request = await this.findOwned(tenantId, id);
    if (request.status !== 'OPEN') {
      throw new UnprocessableEntityException('Este pedido já foi encerrado');
    }
    const note = dto.note?.trim();
    if (dto.status === 'REJECTED' && !note) {
      throw new BadRequestException('Informe o motivo da recusa (a LGPD exige recusa motivada)');
    }

    const updated = await this.prisma.privacyRequest.update({
      where: { id },
      data: {
        status: dto.status,
        resolvedAt: new Date(),
        resolvedById: actorId,
        resolutionNote: note ?? null,
      },
      select: this.publicFields,
    });
    await this.prisma.auditLog.create({
      data: {
        tenantId,
        actorId,
        action:
          dto.status === 'REJECTED' ? 'privacy.request_rejected' : 'privacy.request_completed',
        target: id,
      },
    });
    return updated;
  }

  // ─── Helpers ──────────────────────────────────────────────────────────────

  /** Nunca expõe o hash do token nem o IP/UA do solicitante. */
  private readonly publicFields = {
    id: true,
    email: true,
    name: true,
    type: true,
    details: true,
    status: true,
    verifiedAt: true,
    dueAt: true,
    resolvedAt: true,
    resolutionNote: true,
    createdAt: true,
  } satisfies Prisma.PrivacyRequestSelect;

  private strip<T extends Record<string, unknown>>(request: T) {
    const {
      verifyTokenHash: _h,
      verifyExpiresAt: _e,
      ip: _ip,
      userAgent: _ua,
      ...rest
    } = request as T & Record<string, unknown>;
    return rest;
  }

  private async findOwned(tenantId: string, id: string) {
    const request = await this.prisma.privacyRequest.findUnique({ where: { id } });
    // PENDING_VERIFICATION é invisível ao painel: identidade ainda não provada.
    if (!request || request.tenantId !== tenantId || request.status === 'PENDING_VERIFICATION') {
      throw new NotFoundException('Solicitação não encontrada');
    }
    return request;
  }

  /** Tudo que o tenant guarda do titular, casado pelo e-mail. */
  private async subjectData(tenantId: string, email: string) {
    const [leads, consents] = await Promise.all([
      this.prisma.lead.findMany({
        where: { tenantId, email: { equals: email, mode: 'insensitive' } },
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          message: true,
          source: true,
          status: true,
          consent: true,
          createdAt: true,
          deletedAt: true,
          property: { select: { title: true } },
        },
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.consentRecord.findMany({
        where: { tenantId, subject: { equals: email, mode: 'insensitive' } },
        select: { purpose: true, granted: true, createdAt: true },
        orderBy: { createdAt: 'asc' },
      }),
    ]);
    return { leads, consents };
  }

  private async notifyController(tenantId: string, tenantName: string, type: string, dueAt: Date) {
    try {
      const admins = await this.prisma.membership.findMany({
        where: { tenantId, role: 'ADMIN' },
        include: { user: { select: { email: true } } },
        take: 5,
      });
      const appUrl = this.config.get<string>('app.url', 'http://localhost:3002');
      const label = PRIVACY_TYPE_LABELS[type as PrivacyRequestType] ?? type;
      await Promise.all(
        admins.map((m) =>
          this.email.sendPrivacyRequestNotice(
            m.user.email,
            tenantName,
            label,
            dueAt,
            `${appUrl}/dashboard/privacy`,
          ),
        ),
      );
    } catch (err) {
      // O pedido já está OPEN e visível no painel; e-mail é aviso, não gate.
      this.logger.error(`Falha ao avisar o controlador (tenant ${tenantId})`, (err as Error).stack);
    }
  }

  /**
   * Base do link de confirmação. Em produção, o host canônico do tenant; fora
   * dela, SITE_URL (localhost não resolve o subdomínio do tenant).
   */
  private siteBaseUrl(canonicalHost: string) {
    const isProd = this.config.get<string>('nodeEnv') === 'production';
    const siteUrl = this.config.get<string>('site.url', '').replace(/\/$/, '');
    return !isProd && siteUrl ? siteUrl : `https://${canonicalHost}`;
  }
}
