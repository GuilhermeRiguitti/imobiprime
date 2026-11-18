import {
  Injectable,
  BadRequestException,
  ConflictException,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import * as argon2 from 'argon2';
import * as crypto from 'crypto';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';
import { EmailService } from '../email/email.service';
import type { CompleteOnboardingInput } from '../../contracts';

/**
 * Nome provisório do tenant entre o checkout e o onboarding. Não use o e-mail
 * do cliente: Tenant.name fica fora da anonimização/retenção (ADR-025/026).
 */
export const PENDING_TENANT_NAME = 'Imobiliária (onboarding pendente)';

export interface OnboardingResult {
  tenant: { id: string; slug: string; name: string; status: string };
  user: { id: string; email: string; name: string };
}

@Injectable()
export class OnboardingService {
  private readonly logger = new Logger(OnboardingService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailService,
    private readonly config: ConfigService,
  ) {}

  async validateToken(token: string) {
    const record = await this.findValidToken(token);
    return {
      valid: true,
      email: record.email,
      expiresAt: record.expiresAt,
    };
  }

  /** Conclui o onboarding e retorna o identity para o controller abrir a sessão. */
  async completeOnboarding(dto: CompleteOnboardingInput): Promise<OnboardingResult> {
    const record = await this.findValidToken(dto.token);

    const slugExists = await this.prisma.tenant.findUnique({ where: { slug: dto.slug } });
    if (slugExists) throw new ConflictException('Slug já utilizado. Escolha outro.');

    const existingUser = await this.prisma.user.findUnique({ where: { email: record.email } });
    if (existingUser?.passwordHash) {
      throw new ConflictException('Este e-mail já possui uma conta ativa');
    }

    const passwordHash = await argon2.hash(dto.password, { type: argon2.argon2id });
    const platformDomain = this.config.get<string>('platformDomain', 'imobiprime.com.br');
    const subdomain = `${dto.slug}.${platformDomain}`;

    const result = await this.prisma.$transaction(async (tx) => {
      const tenant = await tx.tenant.update({
        where: { id: record.tenantId },
        data: { slug: dto.slug, name: dto.tenantName, status: 'ACTIVE' },
      });

      const user = existingUser
        ? await tx.user.update({
            where: { id: existingUser.id },
            data: { name: dto.name, passwordHash },
          })
        : await tx.user.create({
            data: { email: record.email, name: dto.name, passwordHash },
          });

      await tx.membership.upsert({
        where: { userId_tenantId: { userId: user.id, tenantId: tenant.id } },
        create: { userId: user.id, tenantId: tenant.id, role: 'ADMIN' },
        update: { role: 'ADMIN' },
      });

      await tx.branding.upsert({
        where: { tenantId: tenant.id },
        create: { tenantId: tenant.id, primaryColor: dto.primaryColor ?? '#2563eb' },
        update: {},
      });

      await tx.domain.upsert({
        where: { hostname: subdomain },
        create: { tenantId: tenant.id, hostname: subdomain, isPrimary: true, status: 'ACTIVE' },
        update: {},
      });

      await tx.onboardingToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      });

      await tx.auditLog.create({
        data: {
          tenantId: tenant.id,
          actorId: user.id,
          action: 'tenant.onboarding_completed',
          metadata: { slug: dto.slug, name: dto.tenantName },
        },
      });

      return { tenant, user };
    });

    this.logger.log(
      `Onboarding concluído: tenant ${result.tenant.id} (${dto.slug}) por ${record.email}`,
    );

    const loginUrl = this.config.get<string>('app.url', 'http://localhost:3002');
    await this.email.sendWelcomeEmail(record.email, dto.name, loginUrl);

    return {
      tenant: {
        id: result.tenant.id,
        slug: result.tenant.slug,
        name: result.tenant.name,
        status: result.tenant.status,
      },
      user: { id: result.user.id, email: record.email, name: dto.name },
    };
  }

  /**
   * DEV-ONLY: simula o webhook `checkout.session.completed` da Stripe.
   * Cria um tenant PENDING + OnboardingToken e devolve a URL de onboarding —
   * permite testar o fluxo ponta-a-ponta sem gateway de pagamento.
   * Bloqueado em produção.
   */
  async mockCheckout(email: string) {
    if (this.config.get<string>('nodeEnv') === 'production') {
      throw new NotFoundException('Endpoint indisponível em produção');
    }

    const slug = `tenant-${crypto.randomBytes(4).toString('hex')}`;
    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + 72);

    const tenant = await this.prisma.tenant.create({
      data: {
        slug,
        name: PENDING_TENANT_NAME,
        status: 'PENDING',
        onboardingTokens: { create: { token, email, expiresAt } },
      },
    });

    const base = this.config.get<string>(
      'app.onboardingUrl',
      'http://localhost:3002/onboarding',
    );

    this.logger.log(`[MOCK] Onboarding iniciado para ${email} (tenant ${tenant.id})`);

    return {
      tenantId: tenant.id,
      token,
      onboardingUrl: `${base}?token=${token}`,
      expiresAt,
    };
  }

  private async findValidToken(token: string) {
    const record = await this.prisma.onboardingToken.findUnique({ where: { token } });

    if (!record) throw new BadRequestException('Token inválido');
    if (record.usedAt) throw new BadRequestException('Token já utilizado');
    if (record.expiresAt < new Date()) throw new BadRequestException('Token expirado');

    return record;
  }
}
