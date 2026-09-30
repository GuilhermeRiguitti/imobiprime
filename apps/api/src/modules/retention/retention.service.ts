import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '../../prisma/prisma.service';
import {
  ANONYMIZED_LEAD_DATA,
  ANONYMIZED_NAME,
  PSEUDONYM_PREFIX,
  pseudonymize,
} from '../privacy/anonymize';

const DAY_MS = 24 * 60 * 60 * 1000;
/** Pedido LGPD não confirmado some depois disto (só guarda o e-mail de quem não confirmou). */
const UNVERIFIED_REQUEST_TTL_DAYS = 7;

export interface RetentionReport {
  tenants: number;
  anonymizedLeads: number;
  pseudonymizedConsents: number;
  purgedLeads: number;
  purgedPrivacyRequests: number;
}

/** Subtrai meses de calendário (não 30 dias fixos): "24 meses" bate com o que o cliente leu. */
function monthsAgo(now: Date, months: number): Date {
  const d = new Date(now);
  d.setMonth(d.getMonth() - months);
  return d;
}

/**
 * Retenção e expurgo de dados pessoais (LGPD Art. 15/16, docs/09 §6) — ADR-026.
 *
 * Roda uma vez por dia e é idempotente (pode rodar de novo, ou em duas
 * réplicas, sem efeito extra). Por tenant:
 * 1. Lead sem interação (updatedAt) há mais que a retenção → anonimizado,
 *    pela MESMA regra do pedido do titular (privacy/anonymize.ts).
 * 2. Consentimento desses titulares → pseudonimizado, só se não sobrou lead
 *    ativo com o mesmo e-mail (quem voltou a falar com a imobiliária mantém a
 *    prova de consentimento ligada a ele).
 * 3. Lead removido no painel (soft delete) há mais de N dias → apagado de vez.
 * 4. Pedido LGPD nunca confirmado → apagado após 7 dias.
 */
@Injectable()
export class RetentionService {
  private readonly logger = new Logger(RetentionService.name);
  private readonly defaultMonths: number;
  private readonly purgeDeletedAfterDays: number;
  private readonly enabled: boolean;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService,
  ) {
    this.defaultMonths = config.get<number>('retention.leadMonths', 24);
    this.purgeDeletedAfterDays = config.get<number>('retention.purgeDeletedAfterDays', 30);
    this.enabled = config.get<boolean>('retention.enabled', true);
  }

  @Cron('0 3 * * *', { name: 'retention', timeZone: 'America/Sao_Paulo' })
  async scheduled() {
    if (!this.enabled) return;
    try {
      const report = await this.run();
      this.logger.log(`Retenção concluída: ${JSON.stringify(report)}`);
    } catch (err) {
      // Falha num dia não pode derrubar a API; o próximo dia tenta de novo.
      this.logger.error('Rotina de retenção falhou', (err as Error).stack);
    }
  }

  async run(now: Date = new Date()): Promise<RetentionReport> {
    const report: RetentionReport = {
      tenants: 0,
      anonymizedLeads: 0,
      pseudonymizedConsents: 0,
      purgedLeads: 0,
      purgedPrivacyRequests: 0,
    };

    const tenants = await this.prisma.tenant.findMany({
      select: { id: true, leadRetentionMonths: true },
    });

    for (const tenant of tenants) {
      const months = tenant.leadRetentionMonths ?? this.defaultMonths;
      const counts = await this.runForTenant(tenant.id, months, now);
      report.tenants++;
      report.anonymizedLeads += counts.anonymizedLeads;
      report.pseudonymizedConsents += counts.pseudonymizedConsents;
      report.purgedLeads += counts.purgedLeads;
      report.purgedPrivacyRequests += counts.purgedPrivacyRequests;

      if (Object.values(counts).some((n) => n > 0)) {
        await this.prisma.auditLog.create({
          data: {
            tenantId: tenant.id,
            action: 'retention.applied',
            metadata: { retentionMonths: months, ...counts },
          },
        });
      }
    }
    return report;
  }

  private async runForTenant(tenantId: string, months: number, now: Date) {
    const cutoff = monthsAgo(now, months);

    // 1. Leads inativos → anonimizados. Os e-mails são lidos ANTES, para o passo 2.
    const stale = {
      tenantId,
      updatedAt: { lt: cutoff },
      deletedAt: null,
      name: { not: ANONYMIZED_NAME },
    };
    const staleEmails = await this.prisma.lead.findMany({
      where: { ...stale, email: { not: null } },
      select: { email: true },
      distinct: ['email'],
    });
    const anonymized = await this.prisma.lead.updateMany({
      where: stale,
      data: ANONYMIZED_LEAD_DATA,
    });

    // 2. Consentimentos de quem não tem mais nenhum lead identificável.
    let pseudonymizedConsents = 0;
    for (const { email } of staleEmails) {
      if (!email) continue;
      const stillActive = await this.prisma.lead.count({
        where: { tenantId, email: { equals: email, mode: 'insensitive' } },
      });
      if (stillActive > 0) continue;
      const res = await this.prisma.consentRecord.updateMany({
        where: {
          tenantId,
          subject: { equals: email, mode: 'insensitive', not: { startsWith: PSEUDONYM_PREFIX } },
        },
        data: { subject: pseudonymize(email), ip: null, userAgent: null },
      });
      pseudonymizedConsents += res.count;
    }

    // 3. Expurgo definitivo do que foi removido no painel.
    const purged = await this.prisma.lead.deleteMany({
      where: {
        tenantId,
        deletedAt: { lt: new Date(now.getTime() - this.purgeDeletedAfterDays * DAY_MS) },
      },
    });

    // 4. Pedidos LGPD nunca confirmados.
    const purgedRequests = await this.prisma.privacyRequest.deleteMany({
      where: {
        tenantId,
        status: 'PENDING_VERIFICATION',
        createdAt: { lt: new Date(now.getTime() - UNVERIFIED_REQUEST_TTL_DAYS * DAY_MS) },
      },
    });

    return {
      anonymizedLeads: anonymized.count,
      pseudonymizedConsents,
      purgedLeads: purged.count,
      purgedPrivacyRequests: purgedRequests.count,
    };
  }
}
