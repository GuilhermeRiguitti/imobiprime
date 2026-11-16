import 'reflect-metadata';
import Module from 'node:module';
import { writeFileSync } from 'node:fs';

/**
 * Gera o documento OpenAPI SEM subir banco nem servidor.
 *
 * O Swagger só precisa do grafo de módulos e da metadata dos decorators — não
 * de queries. O `@prisma/client` e as integrações externas são substituídos por
 * stubs para o container do Nest conseguir instanciar os providers.
 *
 * É a primeira etapa do `pnpm generate:api` (e do `generate:api:check` no CI):
 * exigir Postgres + API no ar só para ler um schema seria caro e frágil. A
 * configuração do documento é a mesma de `main.ts` (ver `src/openapi.config.ts`),
 * então este JSON é o mesmo que a API serve em /docs-yaml.
 *
 * Uso: pnpm --filter @imobimaster/api openapi:json [caminho-de-saida]
 * (padrão: apps/api/openapi.json, ignorado pelo git; o site lê de lá)
 */
/**
 * Valores fictícios só para o container instanciar. Vários providers validam
 * credencial na construção (o cliente de e-mail, por exemplo, lança sem chave),
 * e nada aqui faz chamada externa — o documento sai da metadata dos decorators.
 * Só preenche o que estiver vazio, para não atropelar um .env real.
 */
const PLACEHOLDER_ENV: Record<string, string> = {
  NODE_ENV: 'development',
  DATABASE_URL: 'postgresql://openapi:openapi@localhost:5432/openapi',
  SESSION_SECRET: 'openapi-codegen-placeholder-secret-0123456789',
  RESEND_API_KEY: 're_openapi_codegen_placeholder',
  STRIPE_SECRET_KEY: 'sk_test_openapi_codegen_placeholder',
  STRIPE_WEBHOOK_SECRET: 'whsec_openapi_codegen_placeholder',
};
for (const [key, value] of Object.entries(PLACEHOLDER_ENV)) {
  if (!process.env[key]) process.env[key] = value;
}

const load = (Module as unknown as { _load: (...a: unknown[]) => unknown })._load;
(Module as unknown as { _load: unknown })._load = function (request: string, ...rest: unknown[]) {
  if (request === '@prisma/client') {
    class PrismaClient {
      $connect() {
        return Promise.resolve();
      }
      $disconnect() {
        return Promise.resolve();
      }
      $on() {}
      $transaction(fn: unknown) {
        return typeof fn === 'function'
          ? (fn as (c: unknown) => unknown)(this)
          : Promise.resolve([]);
      }
    }
    return new Proxy(
      { PrismaClient, Prisma: new Proxy({}, { get: () => undefined }) },
      { get: (t, p) => (p in t ? (t as Record<string | symbol, unknown>)[p] : undefined) },
    );
  }
  return (load as (...a: unknown[]) => unknown).call(this, request, ...rest);
};

async function main() {
  const { NestFactory } = await import('@nestjs/core');
  const { SwaggerModule } = await import('@nestjs/swagger');
  const { AppModule } = await import('../src/app.module');
  const { buildOpenApiConfig } = await import('../src/openapi.config');

  const app = await NestFactory.create(AppModule, { logger: false, abortOnError: false });
  const doc = SwaggerModule.createDocument(app, buildOpenApiConfig());
  const out = process.argv[2] ?? 'openapi.json';
  writeFileSync(out, JSON.stringify(doc, null, 2));
  const paths = Object.keys(doc.paths ?? {}).length;
  const schemas = Object.keys((doc.components ?? {}).schemas ?? {}).length;
  console.log(`OpenAPI gerado em ${out} — ${paths} rotas, ${schemas} schemas.`);
  await app.close();
}
main().catch((e) => {
  console.error('FALHOU:', e?.message ?? e);
  process.exit(1);
});
