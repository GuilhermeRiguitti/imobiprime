import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiCookieAuth, ApiHeader } from '@nestjs/swagger';
import { MetricsService } from './metrics.service';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { TenantCtx, TenantContext } from '../../common/decorators/tenant-context.decorator';

@ApiTags('Metrics')
@ApiCookieAuth()
@ApiHeader({ name: 'x-tenant-id', required: true })
@UseGuards(TenantGuard)
@Controller('metrics')
export class MetricsController {
  constructor(private readonly metricsService: MetricsService) {}

  @Get('overview')
  @ApiOperation({ summary: 'Métricas do tenant (leads, funil, origem, top imóveis)' })
  async overview(@TenantCtx() ctx: TenantContext) {
    return this.metricsService.overview(ctx.tenantId);
  }
}
