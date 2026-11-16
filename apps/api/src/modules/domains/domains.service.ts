import {
  Injectable,
  NotFoundException,
  ConflictException,
  ForbiddenException,
  UnprocessableEntityException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Domain } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { RevalidateService } from '../revalidate/revalidate.service';
import { VercelDomainsService } from './vercel-domains.service';
import type { AddDomainInput } from '../../contracts';

/**
 * Domínios do tenant (doc 06). Há dois tipos na mesma tabela:
 * - o subdomínio da plataforma (`{slug}.{PLATFORM_DOMAIN}`), criado no
 *   onboarding e gerenciado pela plataforma — sempre existe, é coberto pelo
 *   wildcard do projeto do site e não pode ser removido;
 * - domínios próprios do cliente, cadastrados no projeto do site na Vercel
 *   (ADR-030).
 */
@Injectable()
export class DomainsService {
  private readonly logger = new Logger(DomainsService.name);
  private readonly platformDomain: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly vercel: VercelDomainsService,
    private readonly revalidate: RevalidateService,
    config: ConfigService,
  ) {
    this.platformDomain = config.get<string>('platformDomain', 'imobimaster.com.br').toLowerCase();
  }

  /** Hostname da própria plataforma (raiz ou qualquer subdomínio dela). */
  private isPlatformHost(hostname: string): boolean {
    const h = hostname.toLowerCase();
    return h === this.platformDomain || h.endsWith(`.${this.platformDomain}`);
  }

  /**
   * Formato de resposta. Domínio próprio que ainda não está ACTIVE leva os
   * registros DNS que o cliente precisa criar — o painel mostra por domínio.
   */
  private async present(domain: Domain) {
    const isPlatform = this.isPlatformHost(domain.hostname);
    const dnsRecords =
      !isPlatform && domain.status !== 'ACTIVE'
        ? await this.vercel.getDnsRecords(domain.hostname)
        : [];
    return { ...domain, isPlatform, dnsRecords };
  }

  private async findOwned(tenantId: string, id: string) {
    const domain = await this.prisma.domain.findUnique({ where: { id } });
    if (!domain || domain.tenantId !== tenantId)
      throw new NotFoundException('Domínio não encontrado');
    return domain;
  }

  async findAll(tenantId: string) {
    const domains = await this.prisma.domain.findMany({
      where: { tenantId },
      orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
    });
    return Promise.all(domains.map((d) => this.present(d)));
  }

  async add(tenantId: string, dto: AddDomainInput, actorId: string) {
    // O site resolve o tenant pelo Host em minúsculas; gravar "Foo.com" deixaria
    // o domínio inalcançável e driblaria a unicidade.
    const hostname = dto.hostname.trim().toLowerCase();

    // Subdomínios da plataforma são atribuídos pelo onboarding (slug). Aceitar
    // aqui deixaria um tenant reservar o subdomínio de um slug que outro tenant
    // ainda vai escolher — e o upsert do onboarding manteria a linha com o
    // primeiro, sequestrando o site do segundo.
    if (this.isPlatformHost(hostname)) {
      throw new UnprocessableEntityException(
        `Endereços em ${this.platformDomain} são gerenciados pela plataforma. Cadastre um domínio próprio.`,
      );
    }

    const existing = await this.prisma.domain.findUnique({ where: { hostname } });
    if (existing) throw new ConflictException('Domínio já cadastrado');

    let domain = await this.prisma.domain.create({
      data: { tenantId, hostname, status: 'PENDING' },
    });

    // Cadastra no projeto do site na Vercel (no-op sem credenciais).
    // Falha externa não bloqueia o cadastro — "Verificar" tenta de novo.
    if (this.vercel.isConfigured) {
      try {
        await this.vercel.addDomain(hostname);
        domain = await this.prisma.domain.update({
          where: { id: domain.id },
          data: { status: 'VERIFYING' },
        });
      } catch (err) {
        this.logger.error(`Vercel: ${(err as Error).message}`);
        domain = await this.prisma.domain.update({
          where: { id: domain.id },
          data: { status: 'ERROR' },
        });
      }
    }

    await this.prisma.auditLog.create({
      data: { tenantId, actorId, action: 'domain.added', target: hostname },
    });

    return this.present(domain);
  }

  async verify(tenantId: string, id: string) {
    const domain = await this.findOwned(tenantId, id);

    // O subdomínio da plataforma é servido pelo wildcard, não é domínio
    // cadastrado: consultar a Vercel por ele devolveria "não encontrado" e o
    // derrubaria para ERROR.
    if (this.isPlatformHost(domain.hostname)) return this.present(domain);

    if (!this.vercel.isConfigured) {
      // Modo mock: sinaliza que a verificação está pendente de configuração real.
      const updated = await this.prisma.domain.update({
        where: { id },
        data: { status: 'VERIFYING' },
      });
      return this.present(updated);
    }

    // Registro pode não existir ainda (ex.: cadastrado antes da integração).
    if (domain.status === 'PENDING' || domain.status === 'ERROR') {
      try {
        await this.vercel.addDomain(domain.hostname);
      } catch (err) {
        this.logger.warn(`Vercel re-registro: ${(err as Error).message}`);
      }
    }

    const status = await this.vercel.getStatus(domain.hostname);
    const updated = await this.prisma.domain.update({ where: { id }, data: { status } });

    // Principal que deixou de estar ACTIVE sai do canonical (a API cai para o
    // subdomínio); o site precisa saber disso já, não daqui a 60s.
    if (domain.isPrimary && status !== domain.status) {
      this.revalidate.trigger('domain.primary_status_changed');
    }
    return this.present(updated);
  }

  /**
   * Define o domínio principal (canônico) do tenant — doc 06 §5/§6.
   *
   * Escolher um domínio próprio como principal É o opt-in do redirect: o site
   * passa a mandar 301 dos outros hostnames para ele e o rel=canonical aponta
   * para lá. Por isso só aceita domínio ACTIVE — apontar o canonical para um
   * hostname sem DNS/SSL derrubaria o site inteiro do cliente.
   */
  async setPrimary(tenantId: string, id: string, actorId: string) {
    const domain = await this.findOwned(tenantId, id);
    if (domain.status !== 'ACTIVE') {
      throw new UnprocessableEntityException(
        'Só um domínio ativo (DNS verificado e SSL emitido) pode ser o principal',
      );
    }
    if (domain.isPrimary) return this.present(domain);

    // Atômico: nunca pode existir um instante com dois principais (ou nenhum).
    const [, updated] = await this.prisma.$transaction([
      this.prisma.domain.updateMany({
        where: { tenantId, isPrimary: true },
        data: { isPrimary: false },
      }),
      this.prisma.domain.update({ where: { id }, data: { isPrimary: true } }),
      this.prisma.auditLog.create({
        data: { tenantId, actorId, action: 'domain.primary_changed', target: domain.hostname },
      }),
    ]);

    this.revalidate.trigger('domain.primary_changed');
    return this.present(updated);
  }

  async remove(tenantId: string, id: string, actorId: string) {
    const domain = await this.findOwned(tenantId, id);
    if (domain.isPrimary)
      throw new ForbiddenException('Não é possível remover o domínio principal');
    if (this.isPlatformHost(domain.hostname)) {
      throw new ForbiddenException('O endereço da plataforma não pode ser removido');
    }

    await this.vercel.removeDomain(domain.hostname);

    await this.prisma.domain.delete({ where: { id } });
    await this.prisma.auditLog.create({
      data: { tenantId, actorId, action: 'domain.removed', target: domain.hostname },
    });
  }
}
