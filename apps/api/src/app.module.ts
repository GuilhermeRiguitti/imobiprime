import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { MiddlewareConsumer, NestModule } from '@nestjs/common';
import { ClientIpThrottlerGuard } from './common/guards/client-ip-throttler.guard';
import { ClientIpMiddleware } from './common/client-ip.middleware';
import { ThrottlerStorageRedisService } from '@nest-lab/throttler-storage-redis';
import { LoggerModule } from 'nestjs-pino';
import { APP_GUARD } from '@nestjs/core';
import { AppController } from './app.controller';
import { PrismaModule } from './prisma/prisma.module';
import { SessionModule } from './common/session/session.module';
import { AuthGuard } from './common/guards/auth.guard';
import configuration from './config/configuration';
import { validateEnv } from './config/env.validation';
import { TokensModule } from './modules/tokens/tokens.module';
import { RevalidateModule } from './modules/revalidate/revalidate.module';
import { EmailModule } from './modules/email/email.module';
import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { TenantsModule } from './modules/tenants/tenants.module';
import { MembershipsModule } from './modules/memberships/memberships.module';
import { BillingModule } from './modules/billing/billing.module';
import { WebhooksModule } from './modules/webhooks/webhooks.module';
import { OnboardingModule } from './modules/onboarding/onboarding.module';
import { PropertiesModule } from './modules/properties/properties.module';
import { MediaModule } from './modules/media/media.module';
import { StorageModule } from './modules/storage/storage.module';
import { LeadsModule } from './modules/leads/leads.module';
import { BrandingModule } from './modules/branding/branding.module';
import { DomainsModule } from './modules/domains/domains.module';
import { MarketingModule } from './modules/marketing/marketing.module';
import { PublicModule } from './modules/public/public.module';
import { PrivacyModule } from './modules/privacy/privacy.module';
import { RetentionModule } from './modules/retention/retention.module';
import { ScheduleModule } from '@nestjs/schedule';
import { MetricsModule } from './modules/metrics/metrics.module';
import { PlatformModule } from './modules/platform/platform.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
      envFilePath: ['.env'],
      validate: validateEnv,
    }),
    // Logging estruturado (pino): JSON em produção, pretty em dev, com request id.
    LoggerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const isProd = config.get<string>('nodeEnv') === 'production';
        return {
          pinoHttp: {
            level: isProd ? 'info' : 'debug',
            autoLogging: { ignore: (req) => req.url === '/health' },
            redact: ['req.headers.cookie', 'req.headers.authorization'],
            transport: isProd
              ? undefined
              : { target: 'pino-pretty', options: { singleLine: true } },
          },
        };
      },
    }),
    // Rate limiting: com REDIS_URL o contador é distribuído (multi-instância);
    // sem, cai no in-memory (suficiente para instância única/dev).
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const redisUrl = config.get<string>('redis.url', '');
        return {
          throttlers: [
            { name: 'short', ttl: 1000, limit: 10 },
            { name: 'medium', ttl: 10_000, limit: 60 },
            { name: 'long', ttl: 60_000, limit: 200 },
          ],
          ...(redisUrl ? { storage: new ThrottlerStorageRedisService(redisUrl) } : {}),
        };
      },
    }),
    PrismaModule,
    SessionModule,
    EmailModule,
    TokensModule,
    RevalidateModule,
    AuthModule,
    UsersModule,
    TenantsModule,
    MembershipsModule,
    BillingModule,
    WebhooksModule,
    OnboardingModule,
    StorageModule,
    PropertiesModule,
    MediaModule,
    LeadsModule,
    BrandingModule,
    DomainsModule,
    MarketingModule,
    PublicModule,
    PrivacyModule,
    // Rotinas agendadas em processo (retenção LGPD, ADR-026).
    ScheduleModule.forRoot(),
    RetentionModule,
    MetricsModule,
    PlatformModule,
  ],
  controllers: [AppController],
  providers: [
    // Rate limiting global por IP (docs 10.3 / OWASP A07).
    // Roda ANTES da autenticação para proteger login/webhook contra brute force.
    { provide: APP_GUARD, useClass: ClientIpThrottlerGuard },
    // Autenticação global secure-by-default (sessão iron-session).
    // TODA rota exige sessão, exceto as marcadas com @Public(). (OWASP A01)
    { provide: APP_GUARD, useClass: AuthGuard },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(ClientIpMiddleware).forRoutes('*');
  }
}
