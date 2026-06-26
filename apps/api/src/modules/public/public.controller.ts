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
  @ApiOperation({ summary: 'Imóveis ativos do tenant (vitrine)' })
  listProperties(
    @Query('host') host: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('purpose') purpose?: string,
    @Query('type') type?: string,
  ) {
    return this.publicService.listProperties(host, {
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
      purpose,
      type,
    });
  }

  @Get('properties/:id')
  @ApiOperation({ summary: 'Detalhe de um imóvel ativo' })
  getProperty(@Query('host') host: string, @Param('id') id: string) {
    return this.publicService.getProperty(host, id);
  }
}
