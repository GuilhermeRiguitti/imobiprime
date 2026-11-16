import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export type ProjectDomainStatus = 'ACTIVE' | 'VERIFYING' | 'ERROR';

/** Registro DNS que o cliente cria no provedor dele para apontar o domínio. */
export interface DnsRecord {
  type: 'A' | 'CNAME' | 'TXT';
  /** Nome relativo à zona do cliente (`@` = raiz). */
  name: string;
  value: string;
}

interface VercelProjectDomain {
  name: string;
  apexName: string;
  verified: boolean;
  verification?: { type: string; domain: string; value: string; reason: string }[];
}

interface VercelDomainConfig {
  misconfigured: boolean;
  recommendedCNAME?: { rank: number; value: string }[];
  recommendedIPv4?: { rank: number; value: string[] }[];
}

/**
 * Domínios próprios dos clientes no projeto do site na Vercel (doc 06 §4,
 * ADR-030). Cada domínio é cadastrado no projeto pela REST API; a Vercel emite
 * o SSL sozinha quando o DNS do cliente aponta para ela.
 *
 * Env-gated (ADR-017): sem VERCEL_API_TOKEN + VERCEL_SITE_PROJECT_ID opera em
 * modo MOCK — o cadastro funciona, as instruções de DNS são genéricas e a
 * verificação fica em VERIFYING.
 */
@Injectable()
export class VercelDomainsService {
  private readonly logger = new Logger(VercelDomainsService.name);
  private readonly apiToken: string;
  private readonly projectId: string;
  private readonly teamId: string;

  constructor(config: ConfigService) {
    this.apiToken = config.get<string>('vercel.apiToken', '');
    this.projectId = config.get<string>('vercel.siteProjectId', '');
    this.teamId = config.get<string>('vercel.teamId', '');

    if (!this.isConfigured) {
      this.logger.warn(
        'Domínios na Vercel não configurados (VERCEL_API_TOKEN/VERCEL_SITE_PROJECT_ID) — domínios próprios em modo MOCK.',
      );
    }
  }

  get isConfigured(): boolean {
    return !!this.apiToken && !!this.projectId;
  }

  private url(path: string, query: Record<string, string> = {}): string {
    const params = new URLSearchParams(query);
    if (this.teamId) params.set('teamId', this.teamId);
    const qs = params.toString();
    return `https://api.vercel.com${path}${qs ? `?${qs}` : ''}`;
  }

  private headers(): Record<string, string> {
    return { Authorization: `Bearer ${this.apiToken}`, 'Content-Type': 'application/json' };
  }

  private projectDomainPath(hostname: string): string {
    return `/v9/projects/${encodeURIComponent(this.projectId)}/domains/${encodeURIComponent(hostname)}`;
  }

  private async errorMessage(res: Response): Promise<string> {
    try {
      const body = (await res.json()) as { error?: { message?: string } };
      return body.error?.message ?? `HTTP ${res.status}`;
    } catch {
      return `HTTP ${res.status}`;
    }
  }

  private async getProjectDomain(hostname: string): Promise<VercelProjectDomain | null> {
    const res = await fetch(this.url(this.projectDomainPath(hostname)), {
      headers: this.headers(),
    });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`Vercel get domain falhou: ${await this.errorMessage(res)}`);
    return (await res.json()) as VercelProjectDomain;
  }

  private async getConfig(hostname: string): Promise<VercelDomainConfig> {
    const res = await fetch(
      this.url(`/v6/domains/${encodeURIComponent(hostname)}/config`, {
        projectIdOrName: this.projectId,
      }),
      { headers: this.headers() },
    );
    if (!res.ok) throw new Error(`Vercel domain config falhou: ${await this.errorMessage(res)}`);
    return (await res.json()) as VercelDomainConfig;
  }

  /**
   * Cadastra o domínio no projeto do site. Idempotente: se ele já está neste
   * projeto, segue; se pertence a outro projeto/conta, falha (o cliente
   * precisa liberar lá ou provar a posse pelo TXT).
   */
  async addDomain(hostname: string): Promise<void> {
    if (!this.isConfigured) return;

    const res = await fetch(
      this.url(`/v10/projects/${encodeURIComponent(this.projectId)}/domains`),
      { method: 'POST', headers: this.headers(), body: JSON.stringify({ name: hostname }) },
    );
    if (res.ok) return;

    const message = await this.errorMessage(res);
    // 400 também é "já existe neste projeto" — confirma antes de tratar como erro.
    if (res.status === 400 && (await this.getProjectDomain(hostname))) return;
    throw new Error(`Vercel add domain falhou: ${message}`);
  }

  /**
   * ACTIVE = posse verificada E DNS apontando para a Vercel com certificado
   * emitível (`misconfigured: false`). Sem isso, o domínio ainda não serve.
   */
  async getStatus(hostname: string): Promise<ProjectDomainStatus> {
    if (!this.isConfigured) return 'VERIFYING';

    try {
      let domain = await this.getProjectDomain(hostname);
      if (!domain) return 'ERROR';

      if (!domain.verified) {
        const res = await fetch(this.url(`${this.projectDomainPath(hostname)}/verify`), {
          method: 'POST',
          headers: this.headers(),
        });
        if (res.ok) domain = { ...domain, ...((await res.json()) as Partial<VercelProjectDomain>) };
        if (!domain.verified) return 'VERIFYING';
      }

      const config = await this.getConfig(hostname);
      return config.misconfigured ? 'VERIFYING' : 'ACTIVE';
    } catch (err) {
      this.logger.warn(`Status de ${hostname}: ${(err as Error).message}`);
      return 'ERROR';
    }
  }

  /**
   * Registros que o cliente cria no DNS dele: o apontamento (A na raiz,
   * CNAME em subdomínio, com os valores recomendados pela Vercel) e, se o
   * domínio já foi usado em outra conta da Vercel, o TXT de posse.
   */
  async getDnsRecords(hostname: string): Promise<DnsRecord[]> {
    if (!this.isConfigured) return this.genericRecords(hostname);

    try {
      const [domain, config] = await Promise.all([
        this.getProjectDomain(hostname),
        this.getConfig(hostname),
      ]);
      const apex = domain?.apexName ?? hostname;
      const records: DnsRecord[] = [];

      if (hostname === apex) {
        const ip = [...(config.recommendedIPv4 ?? [])].sort((a, b) => a.rank - b.rank)[0]
          ?.value?.[0];
        if (ip) records.push({ type: 'A', name: '@', value: ip });
      } else {
        const cname = [...(config.recommendedCNAME ?? [])].sort((a, b) => a.rank - b.rank)[0]
          ?.value;
        if (cname) {
          records.push({ type: 'CNAME', name: relativeName(hostname, apex), value: cname });
        }
      }

      for (const v of domain?.verification ?? []) {
        if (v.type === 'TXT') {
          records.push({ type: 'TXT', name: relativeName(v.domain, apex), value: v.value });
        }
      }
      return records.length ? records : this.genericRecords(hostname);
    } catch (err) {
      this.logger.warn(`Registros DNS de ${hostname}: ${(err as Error).message}`);
      return this.genericRecords(hostname);
    }
  }

  /** Remove o domínio do projeto (best-effort: o cadastro local sai de qualquer jeito). */
  async removeDomain(hostname: string): Promise<void> {
    if (!this.isConfigured) return;

    try {
      const res = await fetch(this.url(this.projectDomainPath(hostname)), {
        method: 'DELETE',
        headers: this.headers(),
      });
      if (!res.ok && res.status !== 404) {
        this.logger.warn(`Falha ao remover ${hostname}: ${await this.errorMessage(res)}`);
      }
    } catch (err) {
      this.logger.warn(`Falha ao remover ${hostname}: ${(err as Error).message}`);
    }
  }

  /**
   * Modo mock / falha da API: instrução padrão da Vercel. Sem saber a zona do
   * cliente, trata-se como raiz o hostname de dois rótulos (+ sufixo `.com.br`).
   */
  private genericRecords(hostname: string): DnsRecord[] {
    const labels = hostname.split('.');
    const apexLabels = /\.(com|net|org|art|blog|eco|imb)\.br$/.test(hostname) ? 3 : 2;
    if (labels.length <= apexLabels) {
      return [{ type: 'A', name: '@', value: '76.76.21.21' }];
    }
    return [
      {
        type: 'CNAME',
        name: labels.slice(0, labels.length - apexLabels).join('.'),
        value: 'cname.vercel-dns.com',
      },
    ];
  }
}

function relativeName(fqdn: string, apex: string): string {
  if (fqdn === apex) return '@';
  return fqdn.endsWith(`.${apex}`) ? fqdn.slice(0, -(apex.length + 1)) : fqdn;
}
