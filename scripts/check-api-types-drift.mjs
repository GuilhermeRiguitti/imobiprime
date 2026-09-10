#!/usr/bin/env node
/**
 * Falha se `apps/site/src/lib/api-schema.ts` estiver diferente do contrato que
 * a API declara hoje.
 *
 * Sem este check, o arquivo gerado e commitado vira uma segunda fonte de verdade
 * que envelhece calada — exatamente o problema que a geração deveria resolver.
 *
 * Gera o OpenAPI pelo caminho OFFLINE (apps/api/scripts/generate-openapi.ts),
 * que não precisa de Postgres nem da API no ar: o documento sai da metadata dos
 * decorators, e a configuração é a mesma que o `main.ts` usa para servir
 * /docs-yaml. Isso mantém o CI barato e sem serviços em pé só para ler schema.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const COMMITTED = 'apps/site/src/lib/api-schema.ts';
const tmp = mkdtempSync(join(tmpdir(), 'api-types-'));
const spec = join(tmp, 'openapi.json');
const fresh = join(tmp, 'api-schema.ts');

const run = (cmd, args) => execFileSync(cmd, args, { stdio: 'inherit' });

try {
  run('pnpm', [
    '--filter',
    '@imobimaster/api',
    'exec',
    'ts-node',
    '--transpile-only',
    'scripts/generate-openapi.ts',
    spec,
  ]);
  run('pnpm', ['--filter', '@imobimaster/site', 'exec', 'openapi-typescript', spec, '-o', fresh]);

  if (readFileSync(COMMITTED, 'utf8') !== readFileSync(fresh, 'utf8')) {
    console.error(
      `\n✖ ${COMMITTED} está desatualizado em relação aos contratos da API.` +
        `\n  Suba a API e rode "pnpm generate:api", ou gere offline com` +
        `\n  "pnpm --filter @imobimaster/api openapi:json" + openapi-typescript.` +
        `\n  Depois faça commit do arquivo.\n`,
    );
    process.exit(1);
  }
  console.log(`✓ ${COMMITTED} está em dia com os contratos da API.`);
} catch (err) {
  console.error('✖ Falha ao verificar o drift dos tipos da API.');
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
