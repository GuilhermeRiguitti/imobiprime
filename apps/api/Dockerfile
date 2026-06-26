# ─── Dev Dockerfile ────────────────────────────────────────────────────────────
# Usado em desenvolvimento com docker-compose.yml.
# O código-fonte é montado via volume, então hot-reload funciona normalmente.
# A API é self-contained: Prisma, schema e migrations vivem em apps/api/prisma.
FROM node:20-alpine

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
