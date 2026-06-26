import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Logger, RequestMethod } from '@nestjs/common';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { ConfigService } from '@nestjs/config';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    // Necessário para verificação de assinatura do webhook Stripe (raw body)
    rawBody: true,
    logger: ['log', 'warn', 'error', 'debug'],
  });

  const configService = app.get(ConfigService);
  const port = configService.get<number>('port', 3001);
  const nodeEnv = configService.get<string>('nodeEnv', 'development');
  const corsOriginsStr = configService.get<string>('corsOrigins', 'http://localhost:3002,http://localhost:3000');
  const corsOrigins = corsOriginsStr.split(',').map((o) => o.trim());

  // ─── Security ───────────────────────────────────────────────────────────────
  app.use(helmet());

  // CORS com credenciais: aceita as origens configuradas + qualquer subdomínio
  // da plataforma (*.imobimaster.com.br = painel por tenant). Origens de domínios
  // custom (site público) devem chamar a API server-side (BFF) ou ser liberadas
  // via lookup na tabela Domain numa evolução futura.
  const platformDomain = configService.get<string>('platformDomain', 'imobimaster.com.br');
  app.enableCors({
    origin: (origin, callback) => {
      // Sem Origin: server-to-server, curl, apps mobile → permitido.
      if (!origin) return callback(null, true);
      if (corsOrigins.includes(origin)) return callback(null, true);
      try {
        const hostname = new URL(origin).hostname;
        if (hostname === platformDomain || hostname.endsWith(`.${platformDomain}`)) {
          return callback(null, true);
        }
      } catch {
        // origin malformado
      }
      return callback(new Error(`Origin não permitido pelo CORS: ${origin}`), false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'x-tenant-id', 'stripe-signature'],
  });

  // ─── Global prefix ──────────────────────────────────────────────────────────
  // /health e /webhooks/stripe ficam fora do prefixo api/v1
  app.setGlobalPrefix('api/v1', {
    exclude: [
      { path: 'health', method: RequestMethod.GET },
      { path: 'webhooks/stripe', method: RequestMethod.POST },
    ],
  });

  // ─── Global filters ─────────────────────────────────────────────────────────
  app.useGlobalFilters(new HttpExceptionFilter());

  // ─── Swagger (apenas em desenvolvimento) ────────────────────────────────────
  if (nodeEnv !== 'production') {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('ImobiMaster API')
      .setDescription('API do SaaS ImobiMaster para imobiliárias')
      .setVersion('1.0')
      .addCookieAuth('imobimaster_session')
      .addApiKey({ type: 'apiKey', in: 'header', name: 'x-tenant-id' }, 'x-tenant-id')
      .build();
    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('api/docs', app, document, {
      swaggerOptions: { persistAuthorization: true },
    });
  }

  await app.listen(port);

  const logger = new Logger('Bootstrap');
  logger.log(`API rodando em http://localhost:${port}/api/v1`);
  logger.log(`Health check: http://localhost:${port}/health`);
  if (nodeEnv !== 'production') {
    logger.log(`Swagger: http://localhost:${port}/api/docs`);
  }
}

bootstrap();
