import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsIn, IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';
import {
  PRIVACY_REQUEST_STATUSES,
  PRIVACY_REQUEST_TYPES,
  asEnum,
  type PrivacyRequestStatus,
  type PrivacyRequestType,
} from '../enums';
import { IsOptionalNotNull } from '../common';

/** `POST /public/privacy-requests` — enviado pelo site do tenant (titular). */
export class CreatePrivacyRequestInput {
  @ApiProperty({ description: 'Hostname do site do tenant, ou o slug em dev' })
  @IsString()
  @IsNotEmpty()
  host!: string;

  @ApiProperty({ format: 'email' })
  @IsEmail({}, { message: 'E-mail inválido' })
  @MaxLength(254)
  email!: string;

  @ApiPropertyOptional({ maxLength: 120 })
  @IsOptionalNotNull()
  @IsString()
  @MaxLength(120)
  name?: string;

  @ApiProperty({ enum: asEnum(PRIVACY_REQUEST_TYPES) })
  @IsIn(asEnum(PRIVACY_REQUEST_TYPES), { message: 'Tipo de solicitação inválido' })
  type!: PrivacyRequestType;

  @ApiPropertyOptional({ maxLength: 2000 })
  @IsOptionalNotNull()
  @IsString()
  @MaxLength(2000)
  details?: string;

  /** Honeypot anti-spam (mesmo do form de lead). */
  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptionalNotNull()
  @IsString()
  @MaxLength(200)
  website?: string;
}

/** `POST /public/privacy-requests/verify` — token do link enviado ao titular. */
export class VerifyPrivacyRequestInput {
  @ApiProperty()
  @IsString()
  @MinLength(32)
  @MaxLength(128)
  token!: string;
}

export class PrivacyRequestFiltersQuery {
  @ApiPropertyOptional({ enum: asEnum(PRIVACY_REQUEST_STATUSES) })
  @IsOptionalNotNull()
  @IsIn(asEnum(PRIVACY_REQUEST_STATUSES))
  status?: PrivacyRequestStatus;
}

/** `PATCH /privacy-requests/:id` — encerra o pedido atendido/recusado manualmente. */
export class ResolvePrivacyRequestInput {
  @ApiProperty({ enum: ['COMPLETED', 'REJECTED'] })
  @IsIn(['COMPLETED', 'REJECTED'])
  status!: 'COMPLETED' | 'REJECTED';

  @ApiPropertyOptional({
    maxLength: 2000,
    description: 'Obrigatória ao recusar (a LGPD exige motivar a recusa).',
  })
  @IsOptionalNotNull()
  @IsString()
  @MaxLength(2000)
  note?: string;
}

/** `PATCH /privacy-requests/:id/leads/:leadId` — correção (Art. 18, III). */
export class CorrectLeadInput {
  @ApiPropertyOptional({ maxLength: 120 })
  @IsOptionalNotNull()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name?: string;

  @ApiPropertyOptional({ format: 'email' })
  @IsOptionalNotNull()
  @IsEmail({}, { message: 'E-mail inválido' })
  email?: string;

  @ApiPropertyOptional({ maxLength: 30 })
  @IsOptionalNotNull()
  @IsString()
  @MaxLength(30)
  phone?: string;
}
