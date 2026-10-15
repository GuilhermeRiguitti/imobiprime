import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
  MinLength,
} from 'class-validator';
import { ROLES, asEnum, type Role } from '../enums';
import { HEX_COLOR_REGEX, IsOptionalNotNull, IsTenantSlug } from '../common';

export class LoginInput {
  @ApiProperty({ format: 'email' })
  @IsEmail({}, { message: 'E-mail inválido' })
  email!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty({ message: 'Senha obrigatória' })
  password!: string;
}

export class RegisterInput {
  @ApiProperty({ format: 'email' })
  @IsEmail({}, { message: 'E-mail inválido' })
  email!: string;

  @ApiProperty({ minLength: 8 })
  @IsString()
  @MinLength(8, { message: 'Senha deve ter ao menos 8 caracteres' })
  password!: string;

  @ApiPropertyOptional()
  @IsOptionalNotNull()
  @IsString()
  @IsNotEmpty()
  name?: string;
}

export class ChangePasswordInput {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  currentPassword!: string;

  @ApiProperty({ minLength: 8 })
  @IsString()
  @MinLength(8, { message: 'Nova senha deve ter ao menos 8 caracteres' })
  newPassword!: string;
}

export class SelectTenantInput {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  tenantId!: string;
}

export class AcceptInviteInput {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  token!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty({ message: 'Nome obrigatório' })
  name!: string;

  @ApiProperty({ minLength: 8 })
  @IsString()
  @MinLength(8, { message: 'Senha deve ter ao menos 8 caracteres' })
  password!: string;
}

export class ForgotPasswordInput {
  @ApiProperty({ format: 'email' })
  @IsEmail({}, { message: 'E-mail inválido' })
  email!: string;
}

export class ResetPasswordInput {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  token!: string;

  @ApiProperty({ minLength: 8 })
  @IsString()
  @MinLength(8, { message: 'Senha deve ter ao menos 8 caracteres' })
  password!: string;
}

/** Dev-only: simula o `checkout.session.completed` da Stripe. */
export class MockCheckoutInput {
  @ApiProperty({ format: 'email' })
  @IsEmail({}, { message: 'E-mail inválido' })
  email!: string;
}

export class ValidateOnboardingToken {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  token!: string;
}

export class CompleteOnboardingInput {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  token!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty({ message: 'Nome obrigatório' })
  name!: string;

  @ApiProperty({ minLength: 8 })
  @IsString()
  @MinLength(8, { message: 'Senha deve ter ao menos 8 caracteres' })
  password!: string;

  @ApiProperty({ minLength: 3, maxLength: 63, example: 'imob-joao' })
  @IsTenantSlug()
  slug!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty({ message: 'Nome da imobiliária obrigatório' })
  tenantName!: string;

  @ApiPropertyOptional({ example: '#2563eb' })
  @IsOptionalNotNull()
  @Matches(HEX_COLOR_REGEX, { message: 'Cor inválida' })
  primaryColor?: string;
}

export class UpdateUserInput {
  @ApiPropertyOptional()
  @IsOptionalNotNull()
  @IsString()
  @IsNotEmpty()
  name?: string;

  @ApiPropertyOptional({ format: 'email' })
  @IsOptionalNotNull()
  @IsEmail()
  email?: string;
}

export class UpdateTenantInput {
  @ApiPropertyOptional()
  @IsOptionalNotNull()
  @IsString()
  @IsNotEmpty()
  name?: string;

  /**
   * Meses sem interação até anonimizar um lead (LGPD, ADR-026). `null` volta
   * ao padrão da plataforma. Piso de 6 meses: menos que isso apagaria leads
   * ainda em negociação.
   */
  @ApiPropertyOptional({ nullable: true, type: Number, minimum: 6, maximum: 120 })
  @IsOptional()
  @IsInt()
  @Min(6)
  @Max(120)
  leadRetentionMonths?: number | null;
}

export class InviteMemberInput {
  @ApiProperty({ format: 'email' })
  @IsEmail({}, { message: 'E-mail inválido' })
  email!: string;

  @ApiProperty({ enum: asEnum(ROLES) })
  @IsIn(asEnum(ROLES))
  role!: Role;
}

export class UpdateMemberRoleInput {
  @ApiProperty({ enum: asEnum(ROLES) })
  @IsIn(asEnum(ROLES))
  role!: Role;
}
