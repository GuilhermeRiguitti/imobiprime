import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/**
 * Dispara a revalidação ISR do apps/site quando conteúdo público muda
 * (branding, imóveis, mídia, marketing). Fire-and-forget: falha aqui nunca
 * pode falhar a mutação que a originou. Sem SITE_URL/REVALIDATE_SECRET, é no-op
 * (o site ainda revalida sozinho pelo TTL de 60s).
 */
@Injectable()
export class RevalidateService {
  private readonly logger = new Logger(RevalidateService.name);
  private readonly siteUrl: string;
  private readonly secret: string;

  constructor(config: ConfigService) {
    this.siteUrl = config.get<string>('site.url', '').replace(/\/$/, '');
    this.secret = config.get<string>('site.revalidateSecret', '');
  }

  trigger(reason: string): void {
    if (!this.siteUrl || !this.secret) return;

    void fetch(`${this.siteUrl}/api/revalidate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-revalidate-secret': this.secret },
      body: JSON.stringify({ reason }),
    })
      .then((res) => {
        if (!res.ok) this.logger.warn(`Revalidação do site falhou (HTTP ${res.status})`);
      })
      .catch((err: Error) => {
        this.logger.warn(`Revalidação do site indisponível: ${err.message}`);
      });
  }
}
