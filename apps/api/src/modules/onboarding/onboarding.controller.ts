import { Controller, Get, Post, Body, Query, Req, Res } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { OnboardingService } from './onboarding.service';
import { SessionService } from '../../common/session/session.service';
import { Public } from '../../common/decorators/public.decorator';
import {
  CompleteOnboardingInput,
  MockCheckoutInput,
  ValidateOnboardingToken,
} from '../../contracts';

@ApiTags('Onboarding')
@Public()
@Controller('onboarding')
export class OnboardingController {
  constructor(
    private readonly onboardingService: OnboardingService,
    private readonly sessions: SessionService,
  ) {}

  @Post('dev/mock-checkout')
  @ApiOperation({ summary: '[DEV] Simula o checkout da Stripe e devolve a URL de onboarding' })
  async mockCheckout(
    @Body() dto: MockCheckoutInput,
  ) {
    return this.onboardingService.mockCheckout(dto.email);
  }

  @Get('validate')
  @ApiOperation({ summary: 'Validar token de onboarding' })
  async validateToken(
    @Query() query: ValidateOnboardingToken,
  ) {
    return this.onboardingService.validateToken(query.token);
  }

  @Post('complete')
  @ApiOperation({ summary: 'Concluir onboarding e abrir sessão (cria ADMIN, slug, branding)' })
  async complete(
    @Body() dto: CompleteOnboardingInput,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.onboardingService.completeOnboarding(dto);
    const session = await this.sessions.get(req, res);
    session.userId = result.user.id;
    await session.save();
    return result;
  }
}
