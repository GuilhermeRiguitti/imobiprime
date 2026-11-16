# 01 — PRD / Visão de Produto

## 1. Problema

Imobiliárias pequenas e médias precisam de presença digital (site com vitrine de imóveis), mas:

- WordPress/Elementor é pesado, inseguro e exige manutenção.
- Portais (Zap, VivaReal) cobram caro e não geram marca própria.
- Falta uma forma simples de **capturar e organizar leads** com a identidade visual da imobiliária.

## 2. Proposta de valor

Um SaaS onde a imobiliária assina um plano e ganha, em minutos:

1. Um **site público** próprio com vitrine de imóveis, sob seu domínio e sua marca (cores, fontes, logos, banners).
2. Um **painel** para cadastrar imóveis, gerenciar usuários/corretores e configurar a marca.
3. Um **módulo de marketing**: SEO dinâmico, tags de rastreamento (GA4, GTM, Meta Pixel), formulários de captação e gestão de leads.

> Diferencial: rápido de configurar, marca própria, foco em **conversão de leads** — não em ser um construtor de sites genérico.

## 3. Personas

- **ADMIN** — acesso total ao tenant: cobrança, equipe, marca, domínios, imóveis, leads e marketing.
- **MODERADOR** — opera o dia a dia: cria/edita/remove imóveis e anúncios, gerencia leads. Sem o sensível (billing, equipe, domínios).
- **EDITOR** — conteúdo: cria, edita e posta imóveis (não remove); visualiza leads.
- **MARKETING** — especialista (ex.: agência): SEO, tracking/campanhas, branding e leads. Nada sensível do tenant.
- **Visitante (cliente do cliente)** — navega no site público, busca imóveis, envia interesse (vira lead).
- **Super-admin (você)** — opera a plataforma, vê tenants, planos, métricas.

## 4. Escopo do MVP (o que entra)

- [ ] Multi-tenant: empresa = tenant; usuários com papéis (RBAC).
- [ ] Cadastro de imóveis (CRUD) vinculados ao tenant; anúncio vinculado ao usuário/corretor.
- [ ] Site público com vitrine, página de detalhe do imóvel, busca/filtros básicos.
- [ ] Branding por tenant: cor primária/secundária, radius, fonte, logo, banners, cor de botões.
- [ ] Módulo de marketing: meta tags por página, GA4/GTM/Pixel, sitemap/robots dinâmicos.
- [ ] Captação de leads: formulário de contato/interesse → entidade Lead → notificação.
- [ ] Billing: Pricing Table da Stripe na landing, checkout, webhook, provisionamento de tenant.
- [ ] Onboarding pós-assinatura via token seguro de uso único.
- [ ] Domínio: subdomínio `{slug}.imobimaster.com.br` + domínio próprio cadastrado na Vercel (ADR-030).
- [ ] LGPD: banner de consentimento de cookies, política de privacidade, registro de consentimento.

## 5. Fora do escopo do MVP (fases futuras)

- Construtor de páginas drag-and-drop (NÃO é um WordPress/Elementor).
- App mobile nativo.
- Integração com portais (Zap/VivaReal) e CRM externos.
- Tour 360º / vídeos avançados.
- Multi-idioma / multi-moeda.
- Marketplace de templates.

## 6. Métricas de sucesso

- Tempo de onboarding (assinatura → site no ar) < 15 min.
- Nº de tenants ativos / churn mensal.
- Leads capturados por tenant / mês.
- Uptime ≥ 99,5%.
- MRR e conversão landing → checkout → ativação.

## 7. Riscos & mitigação

| Risco                                   | Mitigação                                                                                 |
| --------------------------------------- | ----------------------------------------------------------------------------------------- |
| Cold start / pool de conexão serverless | API em Railway/Render (não serverless) + PgBouncer                                        |
| Sequestro de onboarding via ID na URL   | Token assinado de uso único (ver [05](05-stripe-billing.md))                              |
| Vazamento de dados entre tenants        | Isolamento por `tenantId` + middleware + testes; futuramente RLS                          |
| Responsabilidade LGPD sobre leads       | DPA claro: imobiliária = controladora, você = operadora (ver [09](09-compliance-lgpd.md)) |
| Custo de domínios custom                | domínios cadastrados no projeto do site na Vercel (SSL incluso; limite por plano)        |
