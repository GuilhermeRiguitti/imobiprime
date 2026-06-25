import {
  Controller,
  Post,
  Req,
  Headers,
  HttpCode,
  HttpStatus,
  BadRequestException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiExcludeEndpoint } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { Public } from '../../common/decorators/public.decorator';
import { Request } from 'express';
import { WebhooksService } from './webhooks.service';

interface RawBodyRequest extends Request {
  rawBody?: Buffer;
}

/**
 * Rota fora do prefixo api/v1 (configurado no main.ts).
 * Recebe eventos do Stripe com body em formato raw (necessário para
 * verificação de assinatura via stripe.webhooks.constructEvent).
 */
@ApiTags('Webhooks')
@SkipThrottle()
@Public()
@Controller('webhooks')
export class WebhooksController {
  constructor(private readonly webhooksService: WebhooksService) {}

  @Post('stripe')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Webhook Stripe (uso interno — não expor documentação)' })
  @ApiExcludeEndpoint()
  async handleStripeWebhook(
    @Req() req: RawBodyRequest,
    @Headers('stripe-signature') signature: string,
  ) {
    if (!req.rawBody) {
      throw new BadRequestException('Raw body não disponível — verifique configuração do NestFactory');
    }
    if (!signature) {
      throw new BadRequestException('Header stripe-signature ausente');
    }

    await this.webhooksService.handleStripeWebhook(req.rawBody, signature);
    return { received: true };
  }
}
