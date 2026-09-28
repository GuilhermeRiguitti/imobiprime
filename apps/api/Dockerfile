# ─── Dockerfile de PRODUÇÃO da API (Railway / Render / qualquer runtime Docker) ──
#
# A API é self-contained: Prisma (client + CLI), schema e migrations vivem em
# apps/api. O Prisma CLI fica em `dependencies` de propósito — o deploy roda
# `prisma migrate deploy` antes de subir (pre-deploy command da plataforma).
#
# Base Debian slim (NÃO Alpine): no musl o query engine do Prisma falha a
# detecção do OpenSSL e tenta carregar libssl.so.1.1, que não existe nas imagens
# node:20 modernas. Debian slim + openssl instalado é o caminho estável.
#
# Em desenvolvimento este arquivo não é usado — os 3 apps rodam no host
# (`pnpm dev`) e só Postgres/Redis sobem em container (docker-compose.yml).

# ─── Stage 1: build ───────────────────────────────────────────────────────────
FROM node:20-slim AS builder

RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

RUN corepack enable && corepack prepare pnpm@9.12.0 --activate

WORKDIR /app

# Manifests primeiro (cache de camadas). Os package.json de admin/site são
# necessários para o workspace bater com o pnpm-lock.yaml em --frozen-lockfile,
# mesmo que o código deles não entre na imagem.
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml turbo.json tsconfig.base.json ./
COPY apps/api/package.json ./apps/api/
COPY apps/admin/package.json ./apps/admin/
COPY apps/site/package.json ./apps/site/

RUN pnpm install --frozen-lockfile --filter @imobimaster/api...

COPY apps/api/ ./apps/api/

RUN pnpm --filter @imobimaster/api db:generate \
  && pnpm --filter @imobimaster/api build

# ─── Stage 2: runtime ─────────────────────────────────────────────────────────
FROM node:20-slim AS runner

RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates wget \
  && rm -rf /var/lib/apt/lists/*

RUN corepack enable && corepack prepare pnpm@9.12.0 --activate

WORKDIR /app

ENV NODE_ENV=production
# A plataforma (Railway/Render) injeta PORT; 3000 é só o fallback local.
ENV PORT=3000

RUN addgroup --system --gid 1001 nodejs \
  && adduser --system --uid 1001 --ingroup nodejs nestjs

COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/api/package.json ./apps/api/
COPY apps/admin/package.json ./apps/admin/
COPY apps/site/package.json ./apps/site/
# Schema + migrations: exigidos pelo `prisma generate` e pelo `migrate deploy`.
COPY apps/api/prisma ./apps/api/prisma

RUN pnpm install --frozen-lockfile --prod --filter @imobimaster/api... \
  && pnpm --filter @imobimaster/api db:generate \
  && pnpm store prune

COPY --from=builder /app/apps/api/dist ./apps/api/dist

RUN chown -R nestjs:nodejs /app
USER nestjs

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${PORT}/health" || exit 1

CMD ["node", "apps/api/dist/main"]
