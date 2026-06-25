import {
  Controller,
  Get,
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
import { MembershipsService } from './memberships.service';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { TenantCtx, TenantContext } from '../../common/decorators/tenant-context.decorator';
import { CurrentUser, CurrentUserPayload } from '../../common/decorators/current-user.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import {
  InviteMemberInputSchema,
  UpdateMemberRoleInputSchema,
  type InviteMemberInput,
  type UpdateMemberRoleInput,
} from '../../contracts';

@ApiTags('Memberships')
@ApiCookieAuth()
@ApiHeader({ name: 'x-tenant-id', required: true })
@UseGuards(TenantGuard)
@Controller('memberships')
export class MembershipsController {
  constructor(private readonly membershipsService: MembershipsService) {}

  @Get()
  @ApiOperation({ summary: 'Listar membros do tenant' })
  async list(@TenantCtx() ctx: TenantContext) {
    return this.membershipsService.list(ctx.tenantId);
  }

  @Post('invite')
  @ApiOperation({ summary: 'Convidar membro (OWNER/ADMIN)' })
  @UseGuards(RolesGuard)
  @Roles('OWNER', 'ADMIN')
  async invite(
    @TenantCtx() ctx: TenantContext,
    @CurrentUser() user: CurrentUserPayload,
    @Body(new ZodValidationPipe(InviteMemberInputSchema)) dto: InviteMemberInput,
  ) {
    return this.membershipsService.invite(ctx.tenantId, dto, user.userId);
  }

  @Patch(':id/role')
  @ApiOperation({ summary: 'Alterar role do membro (OWNER/ADMIN)' })
  @UseGuards(RolesGuard)
  @Roles('OWNER', 'ADMIN')
  async updateRole(
    @Param('id') membershipId: string,
    @TenantCtx() ctx: TenantContext,
    @CurrentUser() user: CurrentUserPayload,
    @Body(new ZodValidationPipe(UpdateMemberRoleInputSchema)) dto: UpdateMemberRoleInput,
  ) {
    return this.membershipsService.updateRole(
      ctx.tenantId,
      membershipId,
      dto,
      user.userId,
      ctx.role,
    );
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Remover membro (OWNER/ADMIN)' })
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(RolesGuard)
  @Roles('OWNER', 'ADMIN')
  async remove(
    @Param('id') membershipId: string,
    @TenantCtx() ctx: TenantContext,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    await this.membershipsService.remove(ctx.tenantId, membershipId, user.userId);
  }
}
