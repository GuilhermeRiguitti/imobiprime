# Testar o Onboarding (fluxo pós-checkout)

Como popular o banco do zero testando o **fluxo real de onboarding** — o mesmo que roda em produção após o checkout da Stripe, só que disparado por um endpoint de desenvolvimento (sem gateway de pagamento).

> **Onboarding ≠ seed.** O `pnpm db:seed` cria um cenário demo pronto (tenant `demo` + admin + imóveis) para você ter dados na mão rápido — veja [`apps/api/prisma/seed.ts`](apps/api/prisma/seed.ts). O fluxo abaixo é para **testar a funcionalidade de onboarding em si**: provisiona um tenant `PENDING`, gera um token de uso único e conclui o cadastro criando o ADMIN, o slug, o branding e o domínio.

## Como funciona (resumo)

Em produção o provisionamento acontece **só via webhook idempotente** da Stripe (`checkout.session.completed`) → cria um tenant `PENDING` + `OnboardingToken` → o cliente abre a URL de onboarding e define slug/senha em `POST /onboarding/complete`, que cria o ADMIN e abre a sessão.

Em dev, o endpoint `POST /onboarding/dev/mock-checkout` **simula esse webhook** (bloqueado quando `NODE_ENV=production`). O resto do fluxo é idêntico ao de produção.

Todos os endpoints são públicos (`@Public()`) e ficam sob `/api/v1`. Código: [`apps/api/src/modules/onboarding/`](apps/api/src/modules/onboarding/).

## 1. Resetar o banco

Isso apaga todos os dados e reaplica as migrations (⚠️ destrói o que estiver no banco local):

```bash
pnpm --filter @imobimaster/api db:reset
```

> `db:reset` = `prisma migrate reset`. Ele também roda o **seed** ao final (cria o tenant `demo`). Para testar o onboarding com o banco **totalmente limpo**, use `--skip-seed`:
>
> ```bash
> pnpm --filter @imobimaster/api exec prisma migrate reset --force --skip-seed
> ```

Confira que subiu limpo:

```bash
docker exec -i imobimaster_postgres psql -U postgres -d imobimaster -c 'SELECT count(*) FROM "Tenant";'
```

## 2. Subir o ambiente

```bash
pnpm infra:up      # Postgres + Redis em container
pnpm dev           # api (3001) + admin (3002) + site (3000) no host
```

## 3. Rodar o fluxo

### Opção A — pela API (curl)

**3.1. Simular o checkout** → gera o tenant `PENDING` + token:

```bash
curl -s -X POST http://localhost:3001/api/v1/onboarding/dev/mock-checkout \
  -H 'Content-Type: application/json' \
  -d '{"email":"joao@imobiliaria.com"}'
```

Resposta:

```json
{
  "tenantId": "clx...",
  "token": "a1b2c3...",
  "onboardingUrl": "http://localhost:3002/onboarding?token=a1b2c3...",
  "expiresAt": "2026-07-07T..."
}
```

**3.2. (opcional) Validar o token** antes de concluir:

```bash
curl -s "http://localhost:3001/api/v1/onboarding/validate?token=COLE_O_TOKEN"
# → { "valid": true, "email": "joao@imobiliaria.com", "expiresAt": "..." }
```

**3.3. Concluir o onboarding** → cria ADMIN + slug + branding + domínio e abre a sessão (cookie):

```bash
curl -s -X POST http://localhost:3001/api/v1/onboarding/complete \
  -H 'Content-Type: application/json' \
  -c cookies.txt \
  -d '{
    "token": "COLE_O_TOKEN",
    "name": "João Silva",
    "password": "senha1234",
    "slug": "imob-joao",
    "tenantName": "Imobiliária do João",
    "primaryColor": "#2563eb"
  }'
```

Regras dos campos (Zod — [`contracts/index.ts`](apps/api/src/contracts/index.ts)):
| Campo | Regra |
|-------|-------|
| `token` | obrigatório, uso único, expira em 72h |
| `name` | nome do usuário, obrigatório |
| `password` | mínimo 8 caracteres (hash argon2id) |
| `slug` | 3–63 chars, só `[a-z0-9-]`, sem hífen no início/fim, **único** e fora da lista de **reservados** (`app`, `admin`, `www`, `api`, `ssl`, `mail`, `ftp`, `staging`, `dev`) |
| `tenantName` | nome da imobiliária, obrigatório |
| `primaryColor` | opcional, `#RRGGBB` |

**3.4. Verificar a sessão** (usando o cookie salvo):

```bash
curl -s http://localhost:3001/api/v1/auth/me -b cookies.txt
```

Ou logar de novo do zero:

```bash
curl -s -X POST http://localhost:3001/api/v1/auth/login \
  -H 'Content-Type: application/json' -c cookies.txt \
  -d '{"email":"joao@imobiliaria.com","password":"senha1234"}'
```

### Opção B — pela UI do admin

1. Faça o passo **3.1** (mock-checkout) para obter a `onboardingUrl`.
2. Abra a `onboardingUrl` no navegador (`http://localhost:3002/onboarding?token=...`).
3. Preencha nome, senha, slug e nome da imobiliária → conclui e já entra logado no painel.

## O que o onboarding cria

Ao concluir, dentro de uma transação ([`onboarding.service.ts`](apps/api/src/modules/onboarding/onboarding.service.ts)):

- **Tenant** → passa de `PENDING` para `ACTIVE`, com o `slug` e o nome escolhidos.
- **User** → ADMIN com senha argon2id.
- **Membership** → papel `ADMIN` ligando user ↔ tenant.
- **Branding** → registro padrão (com a `primaryColor` informada).
- **Domain** → subdomínio `{slug}.{PLATFORM_DOMAIN}` como primário/ativo.
- **OnboardingToken** → marcado como usado (`usedAt`).
- **AuditLog** → `tenant.onboarding_completed`.
- Envia o **e-mail de boas-vindas** (Resend) — sem `RESEND_API_KEY`, o `EmailService` opera em **modo mock** (o e-mail é apenas logado no console da API); o onboarding conclui normalmente.

## Verificar no banco

```bash
docker exec -i imobimaster_postgres psql -U postgres -d imobimaster <<'SQL'
SELECT t.slug, t.status, u.email, m.role, d.hostname
FROM "Tenant" t
JOIN "Membership" m ON m."tenantId" = t.id
JOIN "User" u       ON u.id = m."userId"
LEFT JOIN "Domain" d ON d."tenantId" = t.id
ORDER BY t."createdAt" DESC;
SQL
```

## Erros comuns

| Erro                                                       | Causa                                                                             |
| ---------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `Token inválido` / `Token já utilizado` / `Token expirado` | Token errado, reutilizado ou passou de 72h — gere outro no passo 3.1.             |
| `Slug já utilizado. Escolha outro.`                        | O `slug` já existe (ex.: `demo` do seed). Use outro.                              |
| `Este slug é reservado pela plataforma`                    | O slug colide com hosts da plataforma (`app`, `admin`, `www`, `api`…). Use outro. |
| `Este e-mail já possui uma conta ativa`                    | O e-mail já tem `passwordHash`. Use outro e-mail ou resete o banco.               |
| `Endpoint indisponível em produção`                        | `mock-checkout` só funciona fora de `NODE_ENV=production`.                        |
