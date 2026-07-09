import {
  Controller,
  Post,
  Get,
  Body,
  Query,
  Req,
  Res,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiCookieAuth } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { SessionService } from '../../common/session/session.service';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { Public } from '../../common/decorators/public.decorator';
import { CurrentUser, CurrentUserPayload } from '../../common/decorators/current-user.decorator';
import {
  LoginInputSchema,
  RegisterInputSchema,
  ChangePasswordInputSchema,
  SelectTenantInputSchema,
  AcceptInviteInputSchema,
  ForgotPasswordInputSchema,
  ResetPasswordInputSchema,
  type LoginInput,
  type RegisterInput,
  type ChangePasswordInput,
  type SelectTenantInput,
  type AcceptInviteInput,
  type ForgotPasswordInput,
  type ResetPasswordInput,
} from '../../contracts';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly sessions: SessionService,
  ) {}

  @Public()
  @Post('register')
  @ApiOperation({ summary: 'Criar conta e abrir sessão' })
  @Throttle({ short: { ttl: 60_000, limit: 5 } })
  async register(
    @Body(new ZodValidationPipe(RegisterInputSchema)) dto: RegisterInput,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const user = await this.authService.register(dto);
    const session = await this.sessions.get(req, res);
    session.userId = user.id;
    await session.save();
    return { user };
  }

  @Public()
  @Post('login')
  @ApiOperation({ summary: 'Autenticar e abrir sessão (cookie httpOnly)' })
  @HttpCode(HttpStatus.OK)
  @Throttle({ short: { ttl: 60_000, limit: 5 } })
  async login(
    @Body(new ZodValidationPipe(LoginInputSchema)) dto: LoginInput,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const user = await this.authService.validateUser(dto);
    const session = await this.sessions.get(req, res);
    session.userId = user.id;
    await session.save();
    return { user };
  }

  @Public()
  @Post('logout')
  @ApiOperation({ summary: 'Encerrar sessão (idempotente)' })
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const session = await this.sessions.get(req, res);
    session.destroy();
  }

  @Public()
  @Get('invite')
  @ApiOperation({ summary: 'Contexto do convite (e-mail + imobiliária) para a tela de aceite' })
  @Throttle({ short: { ttl: 60_000, limit: 10 } })
  async inviteInfo(@Query('token') token: string) {
    return this.authService.getInviteInfo(token ?? '');
  }

  @Public()
  @Post('accept-invite')
  @ApiOperation({ summary: 'Aceitar convite: define nome/senha e abre sessão' })
  @HttpCode(HttpStatus.OK)
  @Throttle({ short: { ttl: 60_000, limit: 5 } })
  async acceptInvite(
    @Body(new ZodValidationPipe(AcceptInviteInputSchema)) dto: AcceptInviteInput,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const user = await this.authService.acceptInvite(dto);
    const session = await this.sessions.get(req, res);
    session.userId = user.id;
    await session.save();
    return { user };
  }

  @Public()
  @Post('forgot-password')
  @ApiOperation({ summary: 'Solicitar reset de senha (resposta sempre neutra)' })
  @HttpCode(HttpStatus.NO_CONTENT)
  @Throttle({ short: { ttl: 60_000, limit: 3 }, long: { ttl: 3_600_000, limit: 10 } })
  async forgotPassword(
    @Body(new ZodValidationPipe(ForgotPasswordInputSchema)) dto: ForgotPasswordInput,
  ) {
    await this.authService.forgotPassword(dto.email);
  }

  @Public()
  @Post('reset-password')
  @ApiOperation({ summary: 'Redefinir senha via token de uso único' })
  @HttpCode(HttpStatus.OK)
  @Throttle({ short: { ttl: 60_000, limit: 5 } })
  async resetPassword(
    @Body(new ZodValidationPipe(ResetPasswordInputSchema)) dto: ResetPasswordInput,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const user = await this.authService.resetPassword(dto);
    const session = await this.sessions.get(req, res);
    session.userId = user.id;
    await session.save();
    return { user };
  }

  @Get('me')
  @ApiOperation({ summary: 'Bootstrap da sessão: identidade + imobiliárias + tenant ativo' })
  @ApiCookieAuth()
  async me(
    @Req() req: Request & { user: CurrentUserPayload; activeTenantId?: string },
  ) {
    return this.authService.getProfile(req.user.userId, req.activeTenantId);
  }

  @Get('memberships')
  @ApiOperation({ summary: 'Imobiliárias do usuário (alimenta o picker pós-login)' })
  @ApiCookieAuth()
  async memberships(@CurrentUser() user: CurrentUserPayload) {
    return this.authService.listUserTenants(user.userId);
  }

  @Post('select-tenant')
  @ApiOperation({ summary: 'Selecionar imobiliária ativa (grava na sessão)' })
  @HttpCode(HttpStatus.OK)
  @ApiCookieAuth()
  async selectTenant(
    @CurrentUser() user: CurrentUserPayload,
    @Body(new ZodValidationPipe(SelectTenantInputSchema)) dto: SelectTenantInput,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const tenant = await this.authService.assertMembership(user.userId, dto.tenantId);
    const session = await this.sessions.get(req, res);
    session.activeTenantId = tenant.tenantId;
    await session.save();
    return { activeTenant: tenant };
  }

  @Post('change-password')
  @ApiOperation({ summary: 'Alterar senha' })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiCookieAuth()
  async changePassword(
    @CurrentUser() user: CurrentUserPayload,
    @Body(new ZodValidationPipe(ChangePasswordInputSchema)) dto: ChangePasswordInput,
  ) {
    await this.authService.changePassword(user.userId, dto);
  }
}
