import { Controller, Get, Patch, Post, Body, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiCookieAuth, ApiHeader } from '@nestjs/swagger';
import { BrandingService } from './branding.service';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { TenantCtx, TenantContext } from '../../common/decorators/tenant-context.decorator';
import { CurrentUser, CurrentUserPayload } from '../../common/decorators/current-user.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import {
  UpdateBrandingInputSchema,
  CreateUploadUrlInputSchema,
  type UpdateBrandingInput,
  type CreateUploadUrlInput,
} from '../../contracts';

@ApiTags('Branding')
@ApiCookieAuth()
@ApiHeader({ name: 'x-tenant-id', required: true })
@UseGuards(TenantGuard)
@Controller('branding')
export class BrandingController {
  constructor(private readonly brandingService: BrandingService) {}

  @Get()
  @ApiOperation({ summary: 'Configuração de branding do tenant' })
  async findOne(@TenantCtx() ctx: TenantContext) {
    return this.brandingService.findOne(ctx.tenantId);
  }

  @Post('upload-url')
  @ApiOperation({ summary: 'Presigned URL para assets da marca (logo/favicon/OG/banner)' })
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'MARKETING')
  async createUploadUrl(
    @TenantCtx() ctx: TenantContext,
    @Body(new ZodValidationPipe(CreateUploadUrlInputSchema)) dto: CreateUploadUrlInput,
  ) {
    return this.brandingService.createUploadUrl(ctx.tenantId, dto);
  }

  @Patch()
  @ApiOperation({ summary: 'Atualizar branding (ADMIN/MARKETING)' })
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'MARKETING')
  async update(
    @TenantCtx() ctx: TenantContext,
    @CurrentUser() user: CurrentUserPayload,
    @Body(new ZodValidationPipe(UpdateBrandingInputSchema)) dto: UpdateBrandingInput,
  ) {
    return this.brandingService.update(ctx.tenantId, dto, user.userId);
  }
}
