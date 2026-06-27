import {
  Controller,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiCookieAuth, ApiHeader } from '@nestjs/swagger';
import { MediaService } from './media.service';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { TenantCtx, TenantContext } from '../../common/decorators/tenant-context.decorator';
import { CurrentUser, CurrentUserPayload } from '../../common/decorators/current-user.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import {
  CreateUploadUrlInputSchema,
  AddMediaInputSchema,
  ReorderMediaInputSchema,
  type CreateUploadUrlInput,
  type AddMediaInput,
  type ReorderMediaInput,
} from '../../contracts';

/**
 * Mídia de um imóvel. Mutações exigem property.edit (ADMIN/MODERADOR/EDITOR) —
 * editar mídia é parte de editar o imóvel. O tenant é resolvido pelo TenantGuard
 * e o imóvel é validado contra o tenant no service (anti-IDOR).
 */
@ApiTags('Property Media')
@ApiCookieAuth()
@ApiHeader({ name: 'x-tenant-id', required: true })
@UseGuards(TenantGuard)
@Controller('properties/:propertyId/media')
export class MediaController {
  constructor(private readonly mediaService: MediaService) {}

  @Post('upload-url')
  @ApiOperation({ summary: 'Gerar URL de upload (presigned R2; mock sem credenciais)' })
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'MODERADOR', 'EDITOR')
  async createUploadUrl(
    @Param('propertyId') propertyId: string,
    @TenantCtx() ctx: TenantContext,
    @Body(new ZodValidationPipe(CreateUploadUrlInputSchema)) dto: CreateUploadUrlInput,
  ) {
    return this.mediaService.createUploadUrl(ctx.tenantId, propertyId, dto);
  }

  @Post()
  @ApiOperation({ summary: 'Registrar mídia do imóvel (após upload ou por URL)' })
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'MODERADOR', 'EDITOR')
  async addMedia(
    @Param('propertyId') propertyId: string,
    @TenantCtx() ctx: TenantContext,
    @CurrentUser() user: CurrentUserPayload,
    @Body(new ZodValidationPipe(AddMediaInputSchema)) dto: AddMediaInput,
  ) {
    return this.mediaService.addMedia(ctx.tenantId, propertyId, dto, user.userId);
  }

  @Patch('reorder')
  @ApiOperation({ summary: 'Reordenar mídias do imóvel' })
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'MODERADOR', 'EDITOR')
  async reorder(
    @Param('propertyId') propertyId: string,
    @TenantCtx() ctx: TenantContext,
    @Body(new ZodValidationPipe(ReorderMediaInputSchema)) dto: ReorderMediaInput,
  ) {
    return this.mediaService.reorder(ctx.tenantId, propertyId, dto);
  }

  @Delete(':mediaId')
  @ApiOperation({ summary: 'Remover mídia do imóvel' })
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'MODERADOR', 'EDITOR')
  async remove(
    @Param('propertyId') propertyId: string,
    @Param('mediaId') mediaId: string,
    @TenantCtx() ctx: TenantContext,
  ) {
    await this.mediaService.remove(ctx.tenantId, propertyId, mediaId);
  }
}
