import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import * as argon2 from 'argon2';
import { PrismaService } from '../../prisma/prisma.service';
import type { LoginInput, RegisterInput, ChangePasswordInput } from '../../contracts';

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string | null;
}

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService) {}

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
      select: { id: true, email: true, name: true },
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
        tenant: { select: { id: true, slug: true, name: true, status: true } },
      },
      orderBy: { createdAt: 'asc' },
    });

    return memberships.map((m) => ({
      tenantId: m.tenant.id,
      slug: m.tenant.slug,
      name: m.tenant.name,
      status: m.tenant.status,
      role: m.role,
    }));
  }

  /** Valida que o usuário é membro do tenant (gate antes de gravar a seleção na sessão). */
  async assertMembership(userId: string, tenantId: string) {
    const membership = await this.prisma.membership.findUnique({
      where: { userId_tenantId: { userId, tenantId } },
      include: { tenant: { select: { id: true, slug: true, name: true, status: true } } },
    });

    if (!membership) throw new ForbiddenException('Você não é membro desta imobiliária');
    if (['CANCELED', 'SUSPENDED'].includes(membership.tenant.status)) {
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
