import { Controller, Get, Patch, Body, UseGuards, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiCookieAuth, ApiHeader } from '@nestjs/swagger';
import { TenantsService } from './tenants.service';
import { Public } from '../../common/decorators/public.decorator';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { TenantCtx, TenantContext } from '../../common/decorators/tenant-context.decorator';
import { CurrentUser, CurrentUserPayload } from '../../common/decorators/current-user.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { UpdateTenantInputSchema, type UpdateTenantInput } from '../../contracts';

@ApiTags('Tenants')
@Controller('tenants')
export class TenantsController {
  constructor(private readonly tenantsService: TenantsService) {}

  @Public()
  @Get('public-config')
  @ApiOperation({ summary: 'Configuração pública do tenant por hostname (usado pelo site)' })
  async getPublicConfig(@Query('hostname') hostname: string) {
    return this.tenantsService.getPublicConfig(hostname);
  }

  @Get('current')
  @ApiOperation({ summary: 'Dados do tenant atual' })
  @ApiCookieAuth()
  @ApiHeader({ name: 'x-tenant-id', required: true })
  @UseGuards(TenantGuard)
  async findCurrent(@TenantCtx() ctx: TenantContext) {
    return this.tenantsService.findOne(ctx.tenantId);
  }

  @Patch('current')
  @ApiOperation({ summary: 'Atualizar dados do tenant (OWNER/ADMIN)' })
  @ApiCookieAuth()
  @ApiHeader({ name: 'x-tenant-id', required: true })
  @UseGuards(TenantGuard, RolesGuard)
  @Roles('OWNER', 'ADMIN')
  async update(
    @TenantCtx() ctx: TenantContext,
    @CurrentUser() user: CurrentUserPayload,
    @Body(new ZodValidationPipe(UpdateTenantInputSchema)) dto: UpdateTenantInput,
  ) {
    return this.tenantsService.update(ctx.tenantId, dto, user.userId);
  }
}
