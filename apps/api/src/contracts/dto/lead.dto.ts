import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsEmail, IsIn, IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { LEAD_STATUSES, asEnum, type LeadStatus } from '../enums';
import { IsOptionalNotNull, IsStringRecord, PaginationQuery } from '../common';

export class CreateLeadInput {
  @ApiProperty({ maxLength: 120 })
  @IsString()
  @IsNotEmpty({ message: 'Nome obrigatório' })
  @MaxLength(120)
  name!: string;

  @ApiPropertyOptional({ format: 'email' })
  @IsOptionalNotNull()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional({ maxLength: 30 })
  @IsOptionalNotNull()
  @IsString()
  @MaxLength(30)
  phone?: string;

  @ApiPropertyOptional({ maxLength: 2000 })
  @IsOptionalNotNull()
  @IsString()
  @MaxLength(2000)
  message?: string;

  @ApiPropertyOptional()
  @IsOptionalNotNull()
  @IsString()
  propertyId?: string;

  @ApiPropertyOptional({ maxLength: 60 })
  @IsOptionalNotNull()
  @IsString()
  @MaxLength(60)
  source?: string;

  @ApiPropertyOptional({ type: 'object', additionalProperties: { type: 'string' } })
  @IsOptionalNotNull()
  @IsStringRecord()
  utm?: Record<string, string>;

  @ApiProperty()
  @IsBoolean()
  consent!: boolean;

  /** Honeypot anti-spam: campo invisível no form; humano nunca preenche. */
  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptionalNotNull()
  @IsString()
  @MaxLength(200)
  website?: string;
}

export class UpdateLeadStatusInput {
  @ApiProperty({ enum: asEnum(LEAD_STATUSES) })
  @IsIn(asEnum(LEAD_STATUSES))
  status!: LeadStatus;
}

export class LeadFilters extends PaginationQuery {
  @ApiPropertyOptional({ enum: asEnum(LEAD_STATUSES) })
  @IsOptionalNotNull()
  @IsIn(asEnum(LEAD_STATUSES))
  status?: LeadStatus;

  @ApiPropertyOptional()
  @IsOptionalNotNull()
  @IsString()
  propertyId?: string;

  @ApiPropertyOptional({ maxLength: 60 })
  @IsOptionalNotNull()
  @IsString()
  @MaxLength(60)
  source?: string;

  /** Busca livre por nome, e-mail ou telefone. */
  @ApiPropertyOptional({ maxLength: 120 })
  @IsOptionalNotNull()
  @IsString()
  @MaxLength(120)
  q?: string;
}
