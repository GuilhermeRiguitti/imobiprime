import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
  Ip,
  Headers,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiCookieAuth, ApiHeader } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { LeadsService } from './leads.service';
import { Public } from '../../common/decorators/public.decorator';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { TenantCtx, TenantContext } from '../../common/decorators/tenant-context.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import {
  CreateLeadInputSchema,
  UpdateLeadStatusInputSchema,
  LeadFiltersSchema,
  type CreateLeadInput,
  type UpdateLeadStatusInput,
  type LeadFilters,
} from '../../contracts';

@ApiTags('Leads')
@Controller('leads')
export class LeadsController {
  constructor(private readonly leadsService: LeadsService) {}

  @Public()
  @Post()
  @ApiOperation({ summary: 'Criar lead via site público (sem autenticação)' })
  @ApiHeader({ name: 'x-tenant-id', required: true })
  // Rota pública que dispara e-mail — limite bem mais apertado que o global.
  @Throttle({ short: { ttl: 60_000, limit: 5 }, long: { ttl: 3_600_000, limit: 30 } })
  async create(
    @Headers('x-tenant-id') tenantId: string,
    @Body(new ZodValidationPipe(CreateLeadInputSchema)) dto: CreateLeadInput,
    @Ip() ip: string,
    @Headers('user-agent') userAgent: string,
  ) {
    return this.leadsService.create(tenantId, dto, ip, userAgent);
  }

  @Get()
  @ApiOperation({ summary: 'Listar leads do tenant (filtros: status, imóvel, origem, busca)' })
  @ApiCookieAuth()
  @ApiHeader({ name: 'x-tenant-id', required: true })
  @UseGuards(TenantGuard, RolesGuard)
  @Roles('ADMIN', 'MODERADOR', 'EDITOR', 'MARKETING')
  async findAll(
    @TenantCtx() ctx: TenantContext,
    @Query(new ZodValidationPipe(LeadFiltersSchema)) filters: LeadFilters,
  ) {
    return this.leadsService.findAll(ctx.tenantId, filters);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Buscar lead por ID' })
  @ApiCookieAuth()
  @ApiHeader({ name: 'x-tenant-id', required: true })
  @UseGuards(TenantGuard, RolesGuard)
  @Roles('ADMIN', 'MODERADOR', 'EDITOR', 'MARKETING')
  async findOne(@Param('id') id: string, @TenantCtx() ctx: TenantContext) {
    return this.leadsService.findOne(ctx.tenantId, id);
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Atualizar status do lead' })
  @ApiCookieAuth()
  @ApiHeader({ name: 'x-tenant-id', required: true })
  @UseGuards(TenantGuard, RolesGuard)
  @Roles('ADMIN', 'MODERADOR', 'MARKETING')
  async updateStatus(
    @Param('id') id: string,
    @TenantCtx() ctx: TenantContext,
    @Body(new ZodValidationPipe(UpdateLeadStatusInputSchema)) dto: UpdateLeadStatusInput,
  ) {
    return this.leadsService.updateStatus(ctx.tenantId, id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Remover lead (soft delete, LGPD)' })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiCookieAuth()
  @ApiHeader({ name: 'x-tenant-id', required: true })
  @UseGuards(TenantGuard, RolesGuard)
  @Roles('ADMIN')
  async remove(@Param('id') id: string, @TenantCtx() ctx: TenantContext) {
    await this.leadsService.remove(ctx.tenantId, id);
  }
}
