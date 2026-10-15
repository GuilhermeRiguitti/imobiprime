import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiAcceptedResponse,
  ApiCookieAuth,
  ApiHeader,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { PrivacyService } from './privacy.service';
import { Public } from '../../common/decorators/public.decorator';
import { ClientIp } from '../../common/client-ip';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { TenantCtx, TenantContext } from '../../common/decorators/tenant-context.decorator';
import { CurrentUser, CurrentUserPayload } from '../../common/decorators/current-user.decorator';
import {
  CorrectLeadInput,
  CreatePrivacyRequestInput,
  PrivacyRequestAcceptedResponse,
  PrivacyRequestFiltersQuery,
  PrivacyRequestVerifiedResponse,
  ResolvePrivacyRequestInput,
  VerifyPrivacyRequestInput,
} from '../../contracts';

/**
 * Pedidos do titular (LGPD Art. 18) — ADR-025.
 * Entrada pública pelo site do tenant; atendimento pelo ADMIN no painel
 * (matriz do doc 10: "Leads — remover (LGPD)" é só ADMIN).
 */
@ApiTags('Privacy')
@Controller()
export class PrivacyController {
  constructor(private readonly privacy: PrivacyService) {}

  @Public()
  @Post('public/privacy-requests')
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({
    summary: 'Titular abre um pedido (acesso, correção, eliminação…) — envia e-mail de confirmação',
  })
  @ApiAcceptedResponse({ type: PrivacyRequestAcceptedResponse })
  // Dispara e-mail a partir de formulário público: limite apertado.
  @Throttle({ short: { ttl: 60_000, limit: 3 }, long: { ttl: 3_600_000, limit: 20 } })
  create(
    @Body() dto: CreatePrivacyRequestInput,
    @ClientIp() ip: string,
    @Headers('user-agent') userAgent: string,
  ) {
    return this.privacy.create(dto, ip, userAgent);
  }

  @Public()
  @Post('public/privacy-requests/verify')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Titular confirma a posse do e-mail (link recebido)' })
  @ApiOkResponse({ type: PrivacyRequestVerifiedResponse })
  @Throttle({ short: { ttl: 60_000, limit: 10 } })
  verify(@Body() dto: VerifyPrivacyRequestInput) {
    return this.privacy.verify(dto.token);
  }

  @Get('privacy-requests')
  @ApiCookieAuth()
  @ApiHeader({ name: 'x-tenant-id', required: true })
  @UseGuards(TenantGuard, RolesGuard)
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Pedidos de titulares confirmados (controlador)' })
  findAll(@TenantCtx() ctx: TenantContext, @Query() filters: PrivacyRequestFiltersQuery) {
    return this.privacy.findAll(ctx.tenantId, filters);
  }

  @Get('privacy-requests/:id')
  @ApiCookieAuth()
  @ApiHeader({ name: 'x-tenant-id', required: true })
  @UseGuards(TenantGuard, RolesGuard)
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Pedido + dados do titular guardados pelo tenant' })
  findOne(@TenantCtx() ctx: TenantContext, @Param('id') id: string) {
    return this.privacy.findOne(ctx.tenantId, id);
  }

  @Get('privacy-requests/:id/export')
  @ApiCookieAuth()
  @ApiHeader({ name: 'x-tenant-id', required: true })
  @UseGuards(TenantGuard, RolesGuard)
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Exporta os dados do titular (acesso/portabilidade)' })
  export(
    @TenantCtx() ctx: TenantContext,
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
  ) {
    return this.privacy.export(ctx.tenantId, id, user.userId);
  }

  @Post('privacy-requests/:id/anonymize')
  @HttpCode(HttpStatus.OK)
  @ApiCookieAuth()
  @ApiHeader({ name: 'x-tenant-id', required: true })
  @UseGuards(TenantGuard, RolesGuard)
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Anonimiza os dados do titular e encerra o pedido (eliminação/revogação)',
  })
  anonymize(
    @TenantCtx() ctx: TenantContext,
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
  ) {
    return this.privacy.anonymize(ctx.tenantId, id, user.userId);
  }

  @Patch('privacy-requests/:id/leads/:leadId')
  @ApiCookieAuth()
  @ApiHeader({ name: 'x-tenant-id', required: true })
  @UseGuards(TenantGuard, RolesGuard)
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Corrige nome/e-mail/telefone de um lead do titular (correção)' })
  correctLead(
    @TenantCtx() ctx: TenantContext,
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
    @Param('leadId') leadId: string,
    @Body() dto: CorrectLeadInput,
  ) {
    return this.privacy.correctLead(ctx.tenantId, id, leadId, dto, user.userId);
  }

  @Patch('privacy-requests/:id')
  @ApiCookieAuth()
  @ApiHeader({ name: 'x-tenant-id', required: true })
  @UseGuards(TenantGuard, RolesGuard)
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Encerra o pedido: atendido (COMPLETED) ou recusado com motivo (REJECTED)',
  })
  resolve(
    @TenantCtx() ctx: TenantContext,
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
    @Body() dto: ResolvePrivacyRequestInput,
  ) {
    return this.privacy.resolve(ctx.tenantId, id, dto, user.userId);
  }
}
