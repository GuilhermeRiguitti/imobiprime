import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiOkResponse, ApiNotFoundResponse } from '@nestjs/swagger';
import { PublicService } from './public.service';
import { Public } from '../../common/decorators/public.decorator';
import {
  HostQuery,
  PublicCanonicalHostResponse,
  PublicPropertyFiltersQuery,
  PublicPropertyListResponse,
  PublicPropertyResponse,
  PublicSiteResponse,
  PublicSitemapResponse,
} from '../../contracts';

/**
 * Endpoints públicos consumidos pelo apps/site (vitrine). Sem autenticação;
 * o tenant é resolvido pelo parâmetro `host` (hostname do site ou slug em dev).
 *
 * As anotações de resposta aqui não são decoração: são elas que viram
 * `components.schemas` no OpenAPI e, daí, os tipos gerados no site pelo
 * `pnpm generate:api` (ADR-022). Mudou o formato de retorno? Muda aqui junto.
 */
@ApiTags('Public')
@Public()
@Controller('public')
export class PublicController {
  constructor(private readonly publicService: PublicService) {}

  @Get('site')
  @ApiOperation({ summary: 'Config pública do site (tenant + branding + tracking)' })
  @ApiOkResponse({ type: PublicSiteResponse })
  @ApiNotFoundResponse({ description: 'Imobiliária não encontrada ou indisponível' })
  getSite(@Query() query: HostQuery) {
    return this.publicService.getSite(query.host);
  }

  @Get('canonical-host')
  @ApiOperation({
    summary: 'Hostname canônico do tenant (base do redirect 301 no middleware do site)',
  })
  @ApiOkResponse({ type: PublicCanonicalHostResponse })
  @ApiNotFoundResponse({ description: 'Imobiliária não encontrada ou indisponível' })
  getCanonicalHost(@Query() query: HostQuery) {
    return this.publicService.getCanonicalHost(query.host);
  }

  @Get('properties')
  @ApiOperation({ summary: 'Imóveis ativos do tenant (vitrine, com filtros)' })
  @ApiOkResponse({ type: PublicPropertyListResponse })
  listProperties(@Query() query: PublicPropertyFiltersQuery) {
    const { host, ...filters } = query;
    return this.publicService.listProperties(host, filters);
  }

  @Get('sitemap')
  @ApiOperation({ summary: 'Dados para sitemap.xml dinâmico do site' })
  @ApiOkResponse({ type: PublicSitemapResponse })
  getSitemap(@Query() query: HostQuery) {
    return this.publicService.getSitemap(query.host);
  }

  @Get('properties/:id')
  @ApiOperation({ summary: 'Detalhe de um imóvel ativo' })
  @ApiOkResponse({ type: PublicPropertyResponse })
  @ApiNotFoundResponse({ description: 'Imóvel não encontrado' })
  getProperty(@Query() query: HostQuery, @Param('id') id: string) {
    return this.publicService.getProperty(query.host, id);
  }
}
