# Unificação concluída — o que falta é validar

> Atualizado em 2026-09-11. **As fases de recuperação e merge já foram feitas.**
> O que resta exige Prisma Client e Postgres, que só funcionam na sua máquina.

---

## O que já foi feito

O repositório entregue tem **6 commits**, com o histórico em ordem cronológica:

| sha | autor | o que é |
|---|---|---|
| `7ac6994` | Guilherme | `refactor(infra): dev no host, producao em PaaS com Supabase` — **recuperado** |
| `0c15d3e` | Claude | White-label por tokens derivados com contraste calculado (ADR-020) |
| `2f798de` | Claude | Redesign da vitrine + templates plugáveis (ADR-021) |
| `8736a20` | Claude | DTOs em class-validator + tipos gerados do OpenAPI (ADR-022) |
| `6759e4c` | Claude | Correções de uma auditoria da migração de contratos |
| `8124558` | Claude | Resolve as colisões da unificação |

### O commit de infra foi recuperado

Ele existia apenas em `C:\Users\rgt\Documents\imobimaster-bkp` e **nunca foi ao
GitHub**. Foi reconstruído arquivo a arquivo a partir daquela working tree, sobre
o mesmo pai (`ae84191`). O conteúdo é idêntico — 16 arquivos, incluindo
`railway.json`, o `Dockerfile` multi-stage, o `directUrl` no schema e a remoção
dos `docker-compose.prod.yml` / `Dockerfile.prod` / `.env.prod.example`.

O sha mudou (`7b7f968e` → `7ac6994`) porque foi recriado fora do repositório de
origem. **A pasta `-bkp` pode ser apagada depois que você validar este repo.**

### Os conflitos que o git não viu

O rebase não deu conflito de texto, mas duas incoerências passaram:

**Colisão de ADR.** Seu commit de infra criou ADR-018 (Supabase) e ADR-019 (dev
no host); os meus criaram ADR-018, 019 e 020. Como os seus vieram primeiro, os
meus foram renumerados — **018→020, 019→021, 020→022** — nas 30 referências
espalhadas por docs, `CLAUDE.md`, CI e comentários de código.

**Linha contraditória.** `docs/02-architecture.md` tinha um parágrafo
"Alternativa (tudo no host)" que duplicava o fluxo principal e mandava não
misturar com `docker:up`, script que seu commit removeu. Foi apagado.

### Confirmado que os dois lados sobreviveram

- `package.json` tem os scripts seus (`dev:api`, `infra:up/down/logs`) **e** os
  meus (`generate:api`, `generate:api:check`), sem nenhum `docker:*`.
- `apps/api/prisma/schema.prisma` tem o seu `directUrl` **e** o campo
  `template` do meu commit de templates.
- Não sobrou referência a `docker-compose.prod.yml`, `Dockerfile.prod` nem
  `.env.prod.example` em lugar nenhum.

### O que já passou por validação

53 testes da API · OpenAPI gerando 49 rotas e 42 schemas · tipos do site sem
drift · typecheck e build de `site` e `admin`. Tudo isso **depois** da
unificação.

---

## O que falta — e só roda na sua máquina

### 1. Instalar e gerar o Prisma Client

```powershell
cd C:\Users\rgt\Documents\imobimaster
copy .env.example .env
```

Edite o `.env` e defina o `SESSION_SECRET` (mínimo 32 caracteres):

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

O `DATABASE_URL` e o `DIRECT_URL` já vêm preenchidos para o Postgres do
compose — em dev os dois apontam para o mesmo banco, como seu `.env.example`
documenta.

```powershell
pnpm install
pnpm --filter @imobimaster/api exec prisma generate
```

### 2. Typecheck da API — **o passo mais importante**

```powershell
pnpm --filter @imobimaster/api lint
```

É o único ponto da migração para class-validator que **nunca foi verificado**:
o ambiente em nuvem não gerava o Prisma Client, então a API jamais passou por
`tsc`. Todo o resto já foi.

Se acusar erro, provavelmente está em `apps/api/src/contracts/`, no tipo dos
parâmetros `@Body()`/`@Query()` dos 16 controllers, ou numa assinatura de
service que recebe DTO.

### 3. Testes unitários

```powershell
pnpm --filter @imobimaster/api test
```

Esperado: **53 passando**, sendo 38 em `src/contracts/contracts.spec.ts` — que
exercitam as regras traduzidas de Zod pelo `ValidationPipe` real, inclusive a
validação aninhada, que passaria em silêncio se faltasse algum `@Type()`.

### 4. Banco e e2e

```powershell
pnpm infra:up
pnpm --filter @imobimaster/api exec prisma migrate deploy
pnpm --filter @imobimaster/api test:e2e
```

A migration nova é `20260910000000_branding_template` (campo `Branding.template`,
default `classic`). Foi escrita à mão e testada contra um Postgres real,
incluindo o backfill dos registros existentes.

O e2e ganhou uma correção: ele rodava **sem `ValidationPipe`**, porque a config
vivia só no `main.ts` e o e2e monta a aplicação por conta própria. Sem o pipe,
os defaults de paginação sumiam e `GET /leads` respondia 500. Se o e2e passar,
a correção está certa.

### 5. Codegen do OpenAPI

```powershell
pnpm --filter @imobimaster/api openapi:json
pnpm generate:api:check
```

Depois, com a API no ar:

```powershell
pnpm dev:api
# noutro terminal:
pnpm generate:api
git diff --exit-code apps/site/src/lib/api-schema.ts
```

O `git diff` precisa sair **vazio**. Se sair diferente, o Swagger servido e o
gerador offline divergiram — os dois usam `src/openapi.config.ts`, é aí que se
procura.

### 6. Build e olho na tela

```powershell
pnpm build
pnpm dev:api
pnpm dev:web
```

Admin em `http://localhost:3002`, site em `http://localhost:3000` (com
`SITE_DEV_TENANT=demo`). **A vitrine redesenhada nunca foi vista renderizada.**
O que mais vale olhar:

- **Tema escuro** em `/dashboard/branding` → salve e veja o site. É a primeira
  vez que `themeMode` faz efeito.
- **Footer com cor clara** → o texto precisa virar escuro sozinho. Foi o bug que
  motivou tudo.
- **Busca no hero** da home → abas Comprar/Alugar em CSS puro, sem JS.
- **Filtros em `/imoveis`** → chips do que está aplicado, cada um removível.

### 7. Publicar

```powershell
git push -u origin feat/white-label-tokens
```

Isso leva junto o commit de infra, que hoje não existe em nenhum servidor.

---

## Pendências conhecidas

1. **`billing.controller.ts`** — `@Body('returnUrl') returnUrl: string` sem DTO
   nem validação. É **pré-existente**, não veio da migração, mas é o único body
   da API sem contrato — e vira URL de retorno do portal Stripe. Vale um DTO
   com `@IsUrl()`.

2. **`apps/admin/src/lib/site-templates.ts`** espelha à mão a lista que vive em
   `apps/site/src/templates/registry.ts`. Enquanto não existir `packages/sdk`,
   adicionar um template exige lembrar dos dois lugares. Fora de sincronia não
   quebra nada — o site cai no padrão —, só some da lista do admin.

3. **`@IsUrl()` é mais estrito que o `z.string().url()` anterior**: recusa host
   sem TLD (`http://localhost:9000/...`). Hoje não afeta nada, porque o storage
   usa `*.r2.dev` ou `picsum.photos`. Se entrar MinIO local no fluxo, afrouxe com
   `require_tld: false` **só nos campos de mídia** — nos de branding não, que são
   digitados à mão. Testar isso já foi feito e rejeitado: afrouxar globalmente
   fazia `"nao-e-url"` passar como URL válida. A decisão está registrada em
   `apps/api/src/contracts/common.ts`.

4. **`fontFamily` ganhou allowlist.** Se algum tenant tiver salvo algo como
   `"Inter, sans-serif"`, o próximo save de branding será recusado:
   ```sql
   SELECT "tenantId", "fontFamily", "headingFontFamily" FROM "Branding";
   ```

---

## Referência rápida

| Área | Situação |
|---|---|
| Commit de infra recuperado e integrado | feito |
| Colisão de ADR e linha contraditória resolvidas | feito |
| Contraste do white-label (14 paletas × 9 pares, AA) | verificado |
| Migration em Postgres real, com backfill | verificado |
| Regras de contrato pelo `ValidationPipe` real (38 casos) | verificado |
| OpenAPI, codegen e check de drift | verificado |
| Typecheck e build de `site` e `admin` | verificado |
| **Typecheck da `apps/api`** | **nunca rodou** — passo 2 |
| **Testes e2e** | **nunca rodaram** — passo 4 |
| **A vitrine renderizada num navegador** | **nunca foi vista** — passo 6 |
