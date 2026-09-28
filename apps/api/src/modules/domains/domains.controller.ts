import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiCookieAuth, ApiHeader } from '@nestjs/swagger';
import { DomainsService } from './domains.service';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { TenantCtx, TenantContext } from '../../common/decorators/tenant-context.decorator';
import { CurrentUser, CurrentUserPayload } from '../../common/decorators/current-user.decorator';
import { AddDomainInput } from '../../contracts';

@ApiTags('Domains')
@ApiCookieAuth()
@ApiHeader({ name: 'x-tenant-id', required: true })
@UseGuards(TenantGuard, RolesGuard)
@Roles('ADMIN')
@Controller('domains')
export class DomainsController {
  constructor(private readonly domainsService: DomainsService) {}

  @Get()
  @ApiOperation({ summary: 'Listar domínios do tenant' })
  async findAll(@TenantCtx() ctx: TenantContext) {
    return this.domainsService.findAll(ctx.tenantId);
  }

  @Post()
  @ApiOperation({ summary: 'Adicionar domínio personalizado' })
  async add(
    @TenantCtx() ctx: TenantContext,
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: AddDomainInput,
  ) {
    return this.domainsService.add(ctx.tenantId, dto, user.userId);
  }

  @Patch(':id/verify')
  @ApiOperation({ summary: 'Iniciar verificação de DNS do domínio' })
  async verify(@Param('id') id: string, @TenantCtx() ctx: TenantContext) {
    return this.domainsService.verify(ctx.tenantId, id);
  }

  @Patch(':id/primary')
  @ApiOperation({
    summary: 'Tornar o domínio principal (canonical + redirect 301 dos demais hostnames)',
  })
  async setPrimary(
    @Param('id') id: string,
    @TenantCtx() ctx: TenantContext,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.domainsService.setPrimary(ctx.tenantId, id, user.userId);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Remover domínio' })
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles('ADMIN')
  async remove(
    @Param('id') id: string,
    @TenantCtx() ctx: TenantContext,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    await this.domainsService.remove(ctx.tenantId, id, user.userId);
  }
}
