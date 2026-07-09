import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { PublicService } from './public.service';
import { Public } from '../../common/decorators/public.decorator';

/**
 * Endpoints públicos consumidos pelo apps/site (vitrine). Sem autenticação;
 * o tenant é resolvido pelo parâmetro `host` (hostname do site ou slug em dev).
 */
@ApiTags('Public')
@Public()
@Controller('public')
export class PublicController {
  constructor(private readonly publicService: PublicService) {}

  @Get('site')
  @ApiOperation({ summary: 'Config pública do site (tenant + branding + tracking)' })
  getSite(@Query('host') host: string) {
    return this.publicService.getSite(host);
  }

  @Get('properties')
  @ApiOperation({ summary: 'Imóveis ativos do tenant (vitrine, com filtros)' })
  listProperties(
    @Query('host') host: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('purpose') purpose?: string,
    @Query('type') type?: string,
    @Query('city') city?: string,
    @Query('minPrice') minPrice?: string,
    @Query('maxPrice') maxPrice?: string,
    @Query('minBedrooms') minBedrooms?: string,
    @Query('q') q?: string,
  ) {
    const num = (v?: string) => {
      const n = v ? Number(v) : NaN;
      return Number.isFinite(n) ? n : undefined;
    };
    return this.publicService.listProperties(host, {
      page: num(page),
      limit: num(limit),
      purpose,
      type,
      city: city?.slice(0, 80),
      minPrice: num(minPrice),
      maxPrice: num(maxPrice),
      minBedrooms: num(minBedrooms),
      q: q?.slice(0, 120),
    });
  }

  @Get('sitemap')
  @ApiOperation({ summary: 'Dados para sitemap.xml dinâmico do site' })
  getSitemap(@Query('host') host: string) {
    return this.publicService.getSitemap(host);
  }

  @Get('properties/:id')
  @ApiOperation({ summary: 'Detalhe de um imóvel ativo' })
  getProperty(@Query('host') host: string, @Param('id') id: string) {
    return this.publicService.getProperty(host, id);
  }
}
