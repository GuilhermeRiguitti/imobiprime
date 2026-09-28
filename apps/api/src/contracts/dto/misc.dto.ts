import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, IsUrl, Matches } from 'class-validator';

export class AddDomainInput {
  @ApiProperty({ example: 'imoveis.suaimobiliaria.com.br' })
  @IsString()
  @IsNotEmpty()
  @Matches(/^[a-zA-Z0-9][a-zA-Z0-9\-\.]+[a-zA-Z0-9]$/, { message: 'Hostname inválido' })
  hostname!: string;
}

export class UpdateMarketingConfigInput {
  @ApiPropertyOptional({ nullable: true, example: 'G-XXXXXXXXXX' })
  @IsOptional()
  @IsString()
  ga4Id?: string | null;

  @ApiPropertyOptional({ nullable: true, example: 'GTM-XXXXXXX' })
  @IsOptional()
  @IsString()
  gtmId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  metaPixelId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  customHead?: string | null;
}

export class UpsertPageSeoInput {
  @ApiProperty({ example: '/imoveis' })
  @IsString()
  @Matches(/^\//, { message: 'Path deve começar com /' })
  path!: string;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  title?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  description?: string | null;

  @ApiPropertyOptional({ format: 'uri', nullable: true })
  @IsOptional()
  @IsUrl()
  ogImage?: string | null;

  @ApiPropertyOptional({ nullable: true, example: 'index,follow' })
  @IsOptional()
  @IsString()
  robots?: string | null;
}
