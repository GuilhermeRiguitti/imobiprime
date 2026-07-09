import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiCookieAuth } from '@nestjs/swagger';
import { PlatformService } from './platform.service';
import { PlatformAdminGuard } from '../../common/guards/platform-admin.guard';

@ApiTags('Platform')
@ApiCookieAuth()
@UseGuards(PlatformAdminGuard)
@Controller('platform')
export class PlatformController {
  constructor(private readonly platformService: PlatformService) {}

  @Get('tenants')
  @ApiOperation({ summary: 'Todos os tenants da plataforma (super-admin)' })
  async listTenants() {
    return this.platformService.listTenants();
  }

  @Get('metrics')
  @ApiOperation({ summary: 'Métricas da plataforma: tenants, assinaturas, MRR estimado' })
  async metrics() {
    return this.platformService.metrics();
  }
}
