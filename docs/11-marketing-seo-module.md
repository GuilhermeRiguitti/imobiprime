# 11 — Módulo de Marketing / SEO

Objetivo: dar ao cliente (imobiliária) controle **administrável e dinâmico** sobre SEO, rastreamento e captação de leads — sem editar código, tudo pelo admin, refletindo no site.

## 1. SEO dinâmico (por tenant e por página)

- Modelo `PageSeo` por `path` (`/`, `/imoveis`, `/imovel/[id]`...).
- Campos: `title`, `description`, `ogImage`, `canonical`, `robots`.
- No `site` (Next.js App Router) usar `generateMetadata()` lendo do banco/SDK.
- Para páginas de imóvel: gerar meta automaticamente a partir do imóvel (com override manual).
- **Dados estruturados (JSON-LD)**: `RealEstateListing`/`Product` por imóvel → rich results.
- `sitemap.xml` e `robots.txt` **dinâmicos por hostname/tenant** (route handlers).
- Canonical sempre no domínio primário (ver [06](06-multitenancy-domains.md)).

## 2. Rastreamento / tags (administrável)

- Campos em `MarketingConfig`: `ga4Id`, `gtmId`, `metaPixelId`, `customHead`.
- **Carregamento condicional ao consentimento** (LGPD): nada dispara antes do aceite.
- Recomendação forte: usar **GTM** como container único e injetar os outros via GTM —
  reduz risco de injeção e centraliza a gestão de tags pelo cliente.
- `customHead` (scripts crus) é perigoso → sanitizar/limitar; preferir GTM.

## 3. Captação de leads

- Formulários no site (contato geral, interesse em imóvel, "fale com corretor").
- Campos mínimos: nome, telefone/e-mail, mensagem, imóvel (opcional), consentimento.
- Captura automática de **UTM** (utm_source/medium/campaign) e referrer.
- Fluxo: `POST /leads` → valida (Zod) → cria `Lead` → notifica (e-mail/Resend) →
  aparece no admin (listagem + status/pipeline).
- Anti-spam: honeypot + rate limit + (opcional) Turnstile/captcha.
- Pipeline de status: `NEW → CONTACTED → QUALIFIED → WON/LOST`.

## 4. Notificações

- E-mail transacional para o tenant a cada novo lead (template com a marca).
- (Pós-MVP) WhatsApp Business API; webhook de saída para CRM do cliente.

## 5. Branding aplicado ao site (resumo)

- CSS variables a partir de `Branding`: `--color-primary`, `--color-button`, `--radius`, `--font`.
- Logo/favicon/banners servidos do storage.
- Revalidar ISR ao salvar branding para refletir rápido.

## 6. Performance & SEO técnico

- SSR/ISR para indexação; imagens otimizadas (`next/image`); lazy-load.
- Core Web Vitals como meta; cache de hostname→tenant no edge.
- `hreflang` só se houver multi-idioma (pós-MVP).

## 7. Métricas do módulo (admin)

- Leads por período, por origem (UTM), por imóvel.
- Taxa de conversão visita→lead (com analytics do cliente).
- Imóveis mais visualizados.

## 8. TODO de implementação

- [ ] `MarketingConfig` + `PageSeo` CRUD no admin.
- [ ] `generateMetadata` + JSON-LD no site.
- [ ] sitemap/robots dinâmicos.
- [ ] Loader de tags condicionado ao consentimento (GTM-first).
- [ ] Formulário + endpoint de lead + UTM + anti-spam.
- [ ] Notificação por e-mail + pipeline no admin.
