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
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiCookieAuth, ApiHeader } from '@nestjs/swagger';
import { PropertiesService } from './properties.service';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { TenantCtx, TenantContext } from '../../common/decorators/tenant-context.decorator';
import { CurrentUser, CurrentUserPayload } from '../../common/decorators/current-user.decorator';
import {
  CreatePropertyInput,
  UpdatePropertyInput,
  PropertyFilters,
  PaginationQuery,
} from '../../contracts';

@ApiTags('Properties')
@ApiCookieAuth()
@ApiHeader({ name: 'x-tenant-id', required: true })
@UseGuards(TenantGuard)
@Controller('properties')
export class PropertiesController {
  constructor(private readonly propertiesService: PropertiesService) {}

  @Get()
  @ApiOperation({ summary: 'Listar imóveis do tenant' })
  async findAll(
    @TenantCtx() ctx: TenantContext,
    // Dois DTOs sobre a mesma query string: cada um valida e fica com os seus
    // campos (o whitelist do ValidationPipe descarta o resto em cada um).
    @Query() filters: PropertyFilters,
    @Query() pagination: PaginationQuery,
  ) {
    return this.propertiesService.findAll(ctx.tenantId, filters, pagination);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Buscar imóvel por ID' })
  async findOne(@Param('id') id: string, @TenantCtx() ctx: TenantContext) {
    return this.propertiesService.findOne(ctx.tenantId, id);
  }

  @Post()
  @ApiOperation({ summary: 'Criar imóvel (ADMIN/MODERADOR/EDITOR)' })
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'MODERADOR', 'EDITOR')
  async create(
    @TenantCtx() ctx: TenantContext,
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: CreatePropertyInput,
  ) {
    return this.propertiesService.create(ctx.tenantId, dto, user.userId);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Atualizar imóvel' })
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'MODERADOR', 'EDITOR')
  async update(
    @Param('id') id: string,
    @TenantCtx() ctx: TenantContext,
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: UpdatePropertyInput,
  ) {
    return this.propertiesService.update(ctx.tenantId, id, dto, user.userId);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Remover imóvel (soft delete)' })
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'MODERADOR')
  async remove(
    @Param('id') id: string,
    @TenantCtx() ctx: TenantContext,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    await this.propertiesService.remove(ctx.tenantId, id, user.userId);
  }
}
