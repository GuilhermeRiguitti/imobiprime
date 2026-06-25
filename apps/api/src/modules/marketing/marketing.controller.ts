import {
  Controller,
  Get,
  Patch,
  Put,
  Delete,
  Body,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiCookieAuth, ApiHeader } from '@nestjs/swagger';
import { MarketingService } from './marketing.service';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { TenantCtx, TenantContext } from '../../common/decorators/tenant-context.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import {
  UpdateMarketingConfigInputSchema,
  UpsertPageSeoInputSchema,
  type UpdateMarketingConfigInput,
  type UpsertPageSeoInput,
} from '../../contracts';

@ApiTags('Marketing')
@ApiCookieAuth()
@ApiHeader({ name: 'x-tenant-id', required: true })
@UseGuards(TenantGuard, RolesGuard)
@Controller('marketing')
export class MarketingController {
  constructor(private readonly marketingService: MarketingService) {}

  @Get()
  @ApiOperation({ summary: 'Configuração de marketing do tenant' })
  @Roles('ADMIN', 'MODERADOR', 'MARKETING')
  async getConfig(@TenantCtx() ctx: TenantContext) {
    return this.marketingService.getConfig(ctx.tenantId);
  }

  @Patch()
  @ApiOperation({ summary: 'Atualizar IDs de tracking (GA4, GTM, Pixel)' })
  @Roles('ADMIN', 'MARKETING')
  async updateConfig(
    @TenantCtx() ctx: TenantContext,
    @Body(new ZodValidationPipe(UpdateMarketingConfigInputSchema)) dto: UpdateMarketingConfigInput,
  ) {
    return this.marketingService.updateConfig(ctx.tenantId, dto);
  }

  @Put('seo')
  @ApiOperation({ summary: 'Criar/atualizar SEO de uma página' })
  @Roles('ADMIN', 'MARKETING')
  async upsertPageSeo(
    @TenantCtx() ctx: TenantContext,
    @Body(new ZodValidationPipe(UpsertPageSeoInputSchema)) dto: UpsertPageSeoInput,
  ) {
    return this.marketingService.upsertPageSeo(ctx.tenantId, dto);
  }

  @Delete('seo')
  @ApiOperation({ summary: 'Remover SEO de uma página' })
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles('ADMIN', 'MARKETING')
  async deletePageSeo(@TenantCtx() ctx: TenantContext, @Query('path') path: string) {
    await this.marketingService.deletePageSeo(ctx.tenantId, path);
  }

  @Get('sitemap')
  @ApiOperation({ summary: 'Dados para geração de sitemap.xml' })
  @Roles('ADMIN', 'MODERADOR', 'MARKETING')
  async getSitemap(@TenantCtx() ctx: TenantContext) {
    return this.marketingService.getSitemap(ctx.tenantId);
  }
}
