import { Controller, Get, Post, Body, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiCookieAuth, ApiHeader } from '@nestjs/swagger';
import { BillingService } from './billing.service';
import { Public } from '../../common/decorators/public.decorator';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { TenantCtx, TenantContext } from '../../common/decorators/tenant-context.decorator';
import { BillingExempt } from '../../common/decorators/billing-exempt.decorator';

@ApiTags('Billing')
// Tenant com carência vencida ainda precisa ver a assinatura e abrir o portal
// para pagar (ADR-024).
@BillingExempt()
@Controller('billing')
export class BillingController {
  constructor(private readonly billingService: BillingService) {}

  @Public()
  @Get('config')
  @ApiOperation({ summary: 'Configuração pública do Stripe (pricing table)' })
  getPublicConfig() {
    return this.billingService.getPublicConfig();
  }

  @Get('subscription')
  @ApiOperation({ summary: 'Dados da assinatura do tenant' })
  @ApiCookieAuth()
  @ApiHeader({ name: 'x-tenant-id', required: true })
  @UseGuards(TenantGuard, RolesGuard)
  @Roles('ADMIN')
  async getSubscription(@TenantCtx() ctx: TenantContext) {
    return this.billingService.getSubscription(ctx.tenantId);
  }

  @Post('portal')
  @ApiOperation({ summary: 'Criar sessão do Stripe Customer Portal' })
  @ApiCookieAuth()
  @ApiHeader({ name: 'x-tenant-id', required: true })
  @UseGuards(TenantGuard, RolesGuard)
  @Roles('ADMIN')
  async createPortalSession(@TenantCtx() ctx: TenantContext, @Body('returnUrl') returnUrl: string) {
    return this.billingService.createCustomerPortalSession(ctx.tenantId, returnUrl);
  }
}
