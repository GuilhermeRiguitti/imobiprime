import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { SwaggerModule } from '@nestjs/swagger';
import { buildOpenApiConfig } from './openapi.config';
import { Logger, RequestMethod } from '@nestjs/common';
import { Logger as PinoLogger } from 'nestjs-pino';
import * as Sentry from '@sentry/node';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { buildValidationPipe } from './common/validation';
import { ConfigService } from '@nestjs/config';

async function bootstrap() {
  // Sentry opcional (env-gated): sem DSN, zero overhead.
  if (process.env.SENTRY_DSN) {
    Sentry.init({
      dsn: process.env.SENTRY_DSN,
      environment: process.env.NODE_ENV ?? 'development',
      tracesSampleRate: 0.1,
    });
  }

  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    // Necessário para verificação de assinatura do webhook Stripe (raw body)
    rawBody: true,
    bufferLogs: true,
  });
  app.useLogger(app.get(PinoLogger));

  const configService = app.get(ConfigService);
  const port = configService.get<number>('port', 3001);
  const nodeEnv = configService.get<string>('nodeEnv', 'development');
  const corsOriginsStr = configService.get<string>(
    'corsOrigins',
    'http://localhost:3002,http://localhost:3000',
  );
  const corsOrigins = corsOriginsStr.split(',').map((o) => o.trim());

  // ─── Security ───────────────────────────────────────────────────────────────
  // Proxy da hospedagem na frente: sem isto req.ip é o IP do proxy e o rate
  // limit junta todos os usuários num balde só (ADR-027).
  const trustProxyHops = configService.get<number>('trustProxyHops', 0);
  if (trustProxyHops > 0) app.set('trust proxy', trustProxyHops);

  app.use(helmet());

  // CORS com credenciais: aceita as origens configuradas + qualquer subdomínio
  // da plataforma (admin.* e os sites *.{PLATFORM_DOMAIN}; o painel é host único,
  // ADR-009). Origens de domínios
  // custom (site público) devem chamar a API server-side (BFF) ou ser liberadas
  // via lookup na tabela Domain numa evolução futura.
  const platformDomain = configService.get<string>('platformDomain', 'imobimaster.com.br');
  const isDev = nodeEnv !== 'production';
  const corsLogger = new Logger('CORS');

  const isAllowedOrigin = (origin: string): boolean => {
    if (corsOrigins.includes(origin)) return true;
    try {
      const hostname = new URL(origin).hostname;
      if (hostname === platformDomain || hostname.endsWith(`.${platformDomain}`)) return true;
      // Dev: libera localhost e qualquer subdomínio *.localhost (ex.: demo.localhost)
      // para testar o multi-tenant por hostname localmente.
      if (
        isDev &&
        (hostname === 'localhost' || hostname.endsWith('.localhost') || hostname === '127.0.0.1')
      ) {
        return true;
      }
    } catch {
      // origin malformado
    }
    return false;
  };

  app.enableCors({
    origin: (origin, callback) => {
      // Sem Origin: server-to-server, curl, apps mobile → permitido.
      if (!origin) return callback(null, true);
      if (isAllowedOrigin(origin)) return callback(null, true);
      // Nega SEM lançar Error: evita 500 no preflight (OPTIONS); o browser
      // simplesmente bloqueia a resposta por falta dos headers CORS.
      corsLogger.warn(`Origin bloqueado pelo CORS: ${origin}`);
      return callback(null, false);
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

  // ─── Global validation ──────────────────────────────────────────────────────
  // Config compartilhada com o e2e (src/common/validation.ts) — se ficasse só
  // aqui, o e2e rodaria sem validação, que foi exatamente o bug encontrado.
  app.useGlobalPipes(buildValidationPipe());

  // ─── Global filters ─────────────────────────────────────────────────────────
  app.useGlobalFilters(new HttpExceptionFilter());

  // ─── Swagger (apenas em desenvolvimento) ────────────────────────────────────
  if (nodeEnv !== 'production') {
    // Mesma config do gerador offline usado no CI (src/openapi.config.ts).
    const document = SwaggerModule.createDocument(app, buildOpenApiConfig());
    // Montado em `docs` (e não sob o prefixo da API) para que o Nest publique
    // também `/docs-json` e `/docs-yaml`. O `pnpm generate:api` não depende
    // deles: gera o mesmo documento offline (scripts/generate-openapi.ts).
    SwaggerModule.setup('docs', app, document, {
      swaggerOptions: { persistAuthorization: true },
    });
  }

  await app.listen(port);

  const logger = new Logger('Bootstrap');
  logger.log(`API rodando em http://localhost:${port}/api/v1`);
  logger.log(`Health check: http://localhost:${port}/health`);
  if (nodeEnv !== 'production') {
    logger.log(`Swagger: http://localhost:${port}/docs`);
    logger.log(`OpenAPI: http://localhost:${port}/docs-yaml`);
  }
}

bootstrap();
