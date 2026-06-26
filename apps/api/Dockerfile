# ─── Dev Dockerfile ────────────────────────────────────────────────────────────
# Usado em desenvolvimento com docker-compose.yml.
# O código-fonte é montado via volume, então hot-reload funciona normalmente.
# A API é self-contained: Prisma, schema e migrations vivem em apps/api/prisma.
#
# Base Debian slim (não Alpine): o engine do Prisma precisa do OpenSSL e, no
# Alpine/musl, ele falha a detecção e cai no engine de OpenSSL 1.1 (libssl.so.1.1
# não existe no node:20-alpine, que já é OpenSSL 3). Debian slim + openssl resolve.
FROM node:20-slim

# OpenSSL + CA certs: exigidos pelo query engine do Prisma.
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

RUN corepack enable && corepack prepare pnpm@9.12.0 --activate

WORKDIR /app

# Copiar apenas os manifests para aproveitar cache de camadas Docker
COPY package.json pnpm-workspace.yaml turbo.json tsconfig.base.json ./
COPY apps/api/package.json ./apps/api/

# Instalar dependências
RUN pnpm install

# Copiar código-fonte (será sobrescrito pelo volume mount em dev)
COPY apps/api/ ./apps/api/

# Gerar Prisma Client (schema em apps/api/prisma/schema.prisma)
RUN pnpm --filter @imobimaster/api db:generate

EXPOSE 3001

CMD ["pnpm", "--filter", "@imobimaster/api", "dev"]
