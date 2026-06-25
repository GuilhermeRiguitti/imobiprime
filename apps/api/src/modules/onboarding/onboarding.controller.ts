import { Controller, Get, Post, Body, Query, Req, Res } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { OnboardingService } from './onboarding.service';
import { SessionService } from '../../common/session/session.service';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { Public } from '../../common/decorators/public.decorator';
import {
  CompleteOnboardingInputSchema,
  ValidateOnboardingTokenSchema,
  MockCheckoutInputSchema,
  type CompleteOnboardingInput,
  type MockCheckoutInput,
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
    @Body(new ZodValidationPipe(MockCheckoutInputSchema)) dto: MockCheckoutInput,
  ) {
    return this.onboardingService.mockCheckout(dto.email);
  }

  @Get('validate')
  @ApiOperation({ summary: 'Validar token de onboarding' })
  async validateToken(
    @Query(new ZodValidationPipe(ValidateOnboardingTokenSchema)) query: { token: string },
  ) {
    return this.onboardingService.validateToken(query.token);
  }

  @Post('complete')
  @ApiOperation({ summary: 'Concluir onboarding e abrir sessão (cria ADMIN, slug, branding)' })
  async complete(
    @Body(new ZodValidationPipe(CompleteOnboardingInputSchema)) dto: CompleteOnboardingInput,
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
