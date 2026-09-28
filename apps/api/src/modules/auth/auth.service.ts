import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  BadRequestException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as argon2 from 'argon2';
import { PrismaService } from '../../prisma/prisma.service';
import { EmailService } from '../email/email.service';
import { TokensService } from '../tokens/tokens.service';
import type {
  LoginInput,
  RegisterInput,
  ChangePasswordInput,
  AcceptInviteInput,
  ResetPasswordInput,
} from '../../contracts';
import { billingAccess } from '../../common/billing-access';

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string | null;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailService,
    private readonly tokens: TokensService,
    private readonly config: ConfigService,
  ) {}

  /** Cria o usuário e retorna o identity para o controller abrir a sessão. */
  async register(dto: RegisterInput): Promise<AuthenticatedUser> {
    const existing = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (existing) throw new ConflictException('E-mail já cadastrado');

    const passwordHash = await argon2.hash(dto.password, { type: argon2.argon2id });
    const user = await this.prisma.user.create({
      data: { email: dto.email, passwordHash, name: dto.name },
      select: { id: true, email: true, name: true },
    });

    return user;
  }

  /** Valida credenciais e retorna o identity. NÃO emite token — o controller abre a sessão. */
  async validateUser(dto: LoginInput): Promise<AuthenticatedUser> {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email, deletedAt: null },
    });

    if (!user || !user.passwordHash) {
      throw new UnauthorizedException('Credenciais inválidas');
    }

    const valid = await argon2.verify(user.passwordHash, dto.password);
    if (!valid) throw new UnauthorizedException('Credenciais inválidas');

    await this.prisma.auditLog.create({
      data: { actorId: user.id, action: 'auth.login', target: user.email },
    });

    return { id: user.id, email: user.email, name: user.name };
  }

  /** Exibe o contexto do convite na tela de aceite (e-mail + imobiliária). */
  async getInviteInfo(token: string) {
    const record = await this.tokens.validate(token, 'invite');
    const tenant = record.tenantId
      ? await this.prisma.tenant.findUnique({
          where: { id: record.tenantId },
          select: { name: true },
        })
      : null;
    return { email: record.user.email, tenantName: tenant?.name ?? null };
  }

  /** Convidado define nome + senha e ganha acesso (membership já existe). */
  async acceptInvite(dto: AcceptInviteInput): Promise<AuthenticatedUser> {
    const record = await this.tokens.validate(dto.token, 'invite');

    if (record.user && (await this.userHasPassword(record.user.id))) {
      throw new ConflictException('Esta conta já está ativa — faça login');
    }

    const passwordHash = await argon2.hash(dto.password, { type: argon2.argon2id });
    const user = await this.prisma.user.update({
      where: { id: record.userId },
      data: { name: dto.name, passwordHash },
      select: { id: true, email: true, name: true },
    });

    await this.tokens.consume(dto.token, 'invite');

    await this.prisma.auditLog.create({
      data: {
        tenantId: record.tenantId,
        actorId: user.id,
        action: 'auth.invite_accepted',
        target: user.email,
      },
    });

    return user;
  }

  /**
   * Dispara o e-mail de reset. Resposta SEMPRE neutra (não revela se o e-mail
   * existe — evita user enumeration).
   */
  async forgotPassword(email: string) {
    const user = await this.prisma.user.findUnique({
      where: { email, deletedAt: null },
      select: { id: true, email: true },
    });
    if (!user) {
      this.logger.log(`forgot-password para e-mail desconhecido (ignorado)`);
      return;
    }

    const { token } = await this.tokens.create('password_reset', user.id);
    const appUrl = this.config.get<string>('app.url', 'http://localhost:3002');
    await this.email.sendPasswordResetEmail(user.email, `${appUrl}/reset-password?token=${token}`);
  }

  async resetPassword(dto: ResetPasswordInput): Promise<AuthenticatedUser> {
    const record = await this.tokens.validate(dto.token, 'password_reset');

    const passwordHash = await argon2.hash(dto.password, { type: argon2.argon2id });
    const user = await this.prisma.user.update({
      where: { id: record.userId },
      data: { passwordHash },
      select: { id: true, email: true, name: true },
    });

    await this.tokens.consume(dto.token, 'password_reset');

    await this.prisma.auditLog.create({
      data: { actorId: user.id, action: 'auth.password_reset', target: user.email },
    });

    return user;
  }

  private async userHasPassword(userId: string): Promise<boolean> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { passwordHash: true },
    });
    return !!user?.passwordHash;
  }

  async changePassword(userId: string, dto: ChangePasswordInput) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || !user.passwordHash) throw new BadRequestException('Usuário inválido');

    const valid = await argon2.verify(user.passwordHash, dto.currentPassword);
    if (!valid) throw new UnauthorizedException('Senha atual incorreta');

    const passwordHash = await argon2.hash(dto.newPassword, { type: argon2.argon2id });
    await this.prisma.user.update({ where: { id: userId }, data: { passwordHash } });

    await this.prisma.auditLog.create({
      data: { actorId: userId, action: 'auth.password_changed' },
    });
  }

  /**
   * Bootstrap da sessão para o frontend: identidade + imobiliárias do usuário +
   * tenant ativo (com role). Uma chamada só após login/refresh de página.
   */
  async getProfile(userId: string, activeTenantId?: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, name: true, isPlatformAdmin: true },
    });
    const memberships = await this.listUserTenants(userId);
    const activeTenant =
      activeTenantId != null
        ? (memberships.find((m) => m.tenantId === activeTenantId) ?? null)
        : null;

    return { user, memberships, activeTenant };
  }

  /** Imobiliárias às quais o usuário tem acesso — alimenta o picker pós-login. */
  async listUserTenants(userId: string) {
    const memberships = await this.prisma.membership.findMany({
      where: { userId },
      select: {
        role: true,
        tenant: {
          select: { id: true, slug: true, name: true, status: true, pastDueSince: true },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    const graceDays = this.config.get<number>('billing.graceDays', 7);
    return memberships.map((m) => ({
      tenantId: m.tenant.id,
      slug: m.tenant.slug,
      name: m.tenant.name,
      status: m.tenant.status,
      role: m.role,
      // Admin usa para o aviso de pagamento pendente e para mandar direto à
      // assinatura quando `locked` (ADR-024).
      billing: billingAccess(m.tenant, graceDays),
    }));
  }

  /** Valida que o usuário é membro do tenant (gate antes de gravar a seleção na sessão). */
  async assertMembership(userId: string, tenantId: string) {
    const membership = await this.prisma.membership.findUnique({
      where: { userId_tenantId: { userId, tenantId } },
      include: { tenant: { select: { id: true, slug: true, name: true, status: true } } },
    });

    if (!membership) throw new ForbiddenException('Você não é membro desta imobiliária');
    // `locked` (carência vencida) pode selecionar: é assim que chega à
    // assinatura para pagar. Só `blocked` (cancelado/suspenso) é barrado.
    const graceDays = this.config.get<number>('billing.graceDays', 7);
    if (
      billingAccess({ ...membership.tenant, pastDueSince: null }, graceDays).access === 'blocked'
    ) {
      throw new ForbiddenException('Imobiliária inativa ou suspensa');
    }

    return {
      tenantId: membership.tenant.id,
      slug: membership.tenant.slug,
      name: membership.tenant.name,
      role: membership.role,
    };
  }
}
