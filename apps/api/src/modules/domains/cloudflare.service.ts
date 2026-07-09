import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export type CustomHostnameStatus = 'ACTIVE' | 'VERIFYING' | 'ERROR';

interface CloudflareCustomHostname {
  id: string;
  hostname: string;
  status: string; // active | pending | ...
  ssl?: { status?: string };
}

interface CloudflareListResponse {
  success: boolean;
  result: CloudflareCustomHostname[];
  errors?: { message: string }[];
}

interface CloudflareItemResponse {
  success: boolean;
  result: CloudflareCustomHostname;
  errors?: { message: string }[];
}

/**
 * Cloudflare for SaaS (Custom Hostnames — doc 06 §4). Env-gated: sem
 * CLOUDFLARE_API_TOKEN + CLOUDFLARE_ZONE_ID opera em modo MOCK (o fluxo do
 * admin funciona; a verificação fica em VERIFYING até configurar de verdade).
 */
@Injectable()
export class CloudflareService {
  private readonly logger = new Logger(CloudflareService.name);
  private readonly apiToken: string;
  private readonly zoneId: string;

  constructor(config: ConfigService) {
    this.apiToken = config.get<string>('cloudflare.apiToken', '');
    this.zoneId = config.get<string>('cloudflare.zoneId', '');

    if (!this.isConfigured) {
      this.logger.warn(
        'Cloudflare for SaaS não configurado (CLOUDFLARE_API_TOKEN/ZONE_ID) — domínios custom em modo MOCK.',
      );
    }
  }

  get isConfigured(): boolean {
    return !!this.apiToken && !!this.zoneId;
  }

  private get baseUrl(): string {
    return `https://api.cloudflare.com/client/v4/zones/${this.zoneId}/custom_hostnames`;
  }

  private headers(): Record<string, string> {
    return {
      Authorization: `Bearer ${this.apiToken}`,
      'Content-Type': 'application/json',
    };
  }

  /** Registra o hostname na Cloudflare (SSL DV via validação HTTP). */
  async createCustomHostname(hostname: string): Promise<void> {
    if (!this.isConfigured) return;

    const res = await fetch(this.baseUrl, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify({ hostname, ssl: { method: 'http', type: 'dv' } }),
    });
    const body = (await res.json()) as CloudflareItemResponse;
    if (!res.ok || !body.success) {
      const msg = body.errors?.map((e) => e.message).join('; ') || `HTTP ${res.status}`;
      throw new Error(`Cloudflare create custom hostname falhou: ${msg}`);
    }
  }

  /** Consulta o status do hostname (CNAME apontado + SSL emitido = ACTIVE). */
  async getStatus(hostname: string): Promise<CustomHostnameStatus> {
    if (!this.isConfigured) return 'VERIFYING';

    const res = await fetch(
      `${this.baseUrl}?hostname=${encodeURIComponent(hostname)}`,
      { headers: this.headers() },
    );
    const body = (await res.json()) as CloudflareListResponse;
    if (!res.ok || !body.success) return 'ERROR';

    const record = body.result?.[0];
    if (!record) return 'ERROR';
    if (record.status === 'active' && record.ssl?.status === 'active') return 'ACTIVE';
    if (record.status === 'active') return 'VERIFYING'; // SSL ainda emitindo
    return 'VERIFYING';
  }

  /** Remove o hostname da Cloudflare (best-effort). */
  async deleteCustomHostname(hostname: string): Promise<void> {
    if (!this.isConfigured) return;

    try {
      const res = await fetch(
        `${this.baseUrl}?hostname=${encodeURIComponent(hostname)}`,
        { headers: this.headers() },
      );
      const body = (await res.json()) as CloudflareListResponse;
      const id = body.result?.[0]?.id;
      if (!id) return;

      await fetch(`${this.baseUrl}/${id}`, { method: 'DELETE', headers: this.headers() });
    } catch (err) {
      this.logger.warn(`Falha ao remover custom hostname ${hostname}: ${(err as Error).message}`);
    }
  }
}
