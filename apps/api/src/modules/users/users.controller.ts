import {
  Controller,
  Get,
  Patch,
  Delete,
  Body,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiCookieAuth } from '@nestjs/swagger';
import { UsersService } from './users.service';
import { CurrentUser, CurrentUserPayload } from '../../common/decorators/current-user.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { UpdateUserInputSchema, type UpdateUserInput } from '../../contracts';

@ApiTags('Users')
@ApiCookieAuth()
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  @ApiOperation({ summary: 'Perfil do usuário autenticado' })
  async getMe(@CurrentUser() user: CurrentUserPayload) {
    return this.usersService.findMe(user.userId);
  }

  @Patch('me')
  @ApiOperation({ summary: 'Atualizar perfil' })
  async updateMe(
    @CurrentUser() user: CurrentUserPayload,
    @Body(new ZodValidationPipe(UpdateUserInputSchema)) dto: UpdateUserInput,
  ) {
    return this.usersService.updateMe(user.userId, dto);
  }

  @Delete('me')
  @ApiOperation({ summary: 'Excluir conta (soft delete, LGPD)' })
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteMe(@CurrentUser() user: CurrentUserPayload) {
    await this.usersService.deleteMe(user.userId);
  }
}
