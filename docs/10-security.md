# 10 — Segurança

## 1. Autenticação

- **Sessão em cookie (iron-session)** emitida pela própria API: cookie **httpOnly + secure (prod) + sameSite=lax**, criptografado, escopado no domínio raiz (`SESSION_COOKIE_DOMAIN=.imobimaster.com.br`) e compartilhado entre `api`/`admin`/landing. Guarda só `userId` (+ `activeTenantId` selecionado). **Nenhum token no browser** → imune a roubo por XSS.
- `AuthGuard` **global secure-by-default**: toda rota exige sessão; exceções explícitas via `@Public()` (login, webhook, health, public-config, lead público, onboarding).
- `SESSION_SECRET` (≥32 chars) **obrigatório** — a API **falha no boot** em produção se ausente/curto.
- Hash de senha com **argon2id**.
- **Não usa JWT/Passport** (arquivos de strategy JWT do plano original foram removidos).
- Pós-MVP: 2FA (TOTP) para ADMIN; reset de senha por e-mail.

## 2. Autorização (RBAC) e isolamento de tenant

- Toda rota autenticada resolve a identidade da **sessão** (`userId`); o **tenant** vem do subdomínio (header `Origin` → tabela `Domain`) ou do `activeTenantId` da sessão / header `x-tenant-id`; a **role** vem sempre do `Membership(userId, tenantId)` resolvido por request (nunca confiar em role vinda do cookie).
- **Guard de tenant**: nenhuma query sem `tenantId` no escopo. Repositório base que injeta o filtro.
- **Guard de role/permissão** por rota (`@Roles(ADMIN)` etc.).
- **Estado de billing no guard de tenant** ([ADR-024](02-architecture.md)): CANCELED/SUSPENDED → 403; PAST_DUE com carência vencida → **402** `code: BILLING_LOCKED` em toda rota de tenant, exceto as marcadas com `@BillingExempt()` (só billing — o inadimplente precisa conseguir pagar). Rota nova de tenant herda o bloqueio por padrão; **não** use `@BillingExempt()` para destravar feature.
- **Hostnames da plataforma são reservados** ([ADR-023](02-architecture.md)): `POST /domains` recusa qualquer host sob `PLATFORM_DOMAIN` e o subdomínio do tenant não pode ser removido. Sem isso, um tenant cadastrava `{slug-alheio}.imobimaster.com.br` antes do dono do slug fazer onboarding e sequestrava o site dele (o `upsert` do onboarding mantinha a linha existente).
- **Cargos (RBAC) — 4 papéis:** 3 hierárquicos + 1 especialista lateral.

| Recurso / Ação                              | ADMIN | MODERADOR | EDITOR | MARKETING |
| ------------------------------------------- | :---: | :-------: | :----: | :-------: |
| Billing, Equipe, Domínios, Config do tenant |  ✅   |     —     |   —    |     —     |
| Branding (editar)                           |  ✅   |     —     |   —    |    ✅     |
| Marketing/SEO/tracking (editar)             |  ✅   |     —     |   —    |    ✅     |
| Marketing (ver)                             |  ✅   |    ✅     |   —    |    ✅     |
| Imóveis — criar/editar/postar               |  ✅   |    ✅     |   ✅   |     —     |
| Imóveis — remover                           |  ✅   |    ✅     |   —    |     —     |
| Imóveis — ver                               |  ✅   |    ✅     |   ✅   |    ✅     |
| Leads — ver                                 |  ✅   |    ✅     |   ✅   |    ✅     |
| Leads — gerenciar (status)                  |  ✅   |    ✅     |   —    |    ✅     |
| Leads — remover (LGPD)                      |  ✅   |     —     |   —    |     —     |
| Pedidos de titular LGPD (ver/atender)       |  ✅   |     —     |   —    |     —     |

> Pelo menos **um ADMIN** sempre deve existir no tenant (guard impede remover/rebaixar o último). MARKETING é pensado p/ agência/funcionário de marketing: acesso a tudo administrável de marketing, **sem** nada sensível do tenant.

- Testes automatizados de "cross-tenant access" (A não lê B) como gate de CI.
- Fase 2: Postgres **RLS** como defesa em profundidade.

## 3. Hardening da API

- `helmet`, CORS allowlist (apenas domínios do admin/site), body size limits.
- **Rate limiting** (por IP e por usuário) — login, webhook, formulários de lead.
  - O IP é o do **visitante**, não do proxy nem do servidor do site ([ADR-027](02-architecture.md)): `trust proxy` pelos saltos da hospedagem (`TRUST_PROXY_HOPS`) e, nas rotas chamadas por server action, `x-client-ip` aceito **só** com `x-site-secret` = `SITE_API_SECRET` (comparação em tempo constante). Sem o segredo o header é ignorado — ninguém escolhe o próprio IP para driblar o limite.
- Validação estrita de input (Zod) em todas as bordas; rejeitar payload desconhecido.
- Webhook Stripe com verificação de assinatura + raw body (ver [05](05-stripe-billing.md)).
- Proteção contra: SQLi (Prisma parametrizado), XSS (sanitizar HTML de branding/scripts custom!), CSRF (cookies SameSite + tokens).
- **Atenção:** scripts custom de marketing são injeção de código por design → restringir,
  sanitizar e idealmente carregar via GTM (sandbox) em vez de `<script>` cru.

## 4. Upload de mídia

- Validar tipo/tamanho; gerar URLs assinadas; servir de storage dedicado (R2/Supabase), não do servidor.
- Rejeitar SVG não sanitizado (vetor de XSS).

## 5. Segredos e configuração

- Nunca commitar `.env`. Usar gerenciador de segredos do provedor (Vercel/Railway).
- Rotacionar chaves Stripe/DB periodicamente. Separar chaves de dev/staging/prod.
- Princípio do menor privilégio nas credenciais de banco/storage.

## 6. Logs, auditoria e observabilidade

- Logs estruturados (pino) sem PII sensível em texto claro.
- `AuditLog` para ações sensíveis (login, mudança de role, exclusão, billing).
- Monitoramento de erros (Sentry) + uptime + alertas.

## 7. Backups e continuidade

- Backups automáticos do Postgres (point-in-time se possível) + **teste de restore**.
- Plano de recuperação documentado (RTO/RPO).

## 8. Dependências e supply chain

- Dependabot/Renovate + `pnpm audit`. Snyk opcional.
- Lockfile commitado; revisar dependências novas.

## 9. Incidente de segurança com dados pessoais — processo

Base: LGPD art. 48 e **Resolução CD/ANPD nº 15/2024**. Não substitui o jurídico: acione o advogado assim que confirmar que dado pessoal foi afetado.

**Quem é quem.** Nos dados de **lead**, a imobiliária é a controladora e nós somos operadores (doc 09 §1): o nosso dever é **avisar a imobiliária sem demora** e dar a ela tudo de que precisa para comunicar a ANPD. Nos dados de **assinantes** (usuários do painel, billing), a controladora somos nós e a comunicação à ANPD e aos titulares é nossa.

| Relógio                          | Passo                                          | O quê                                                                                                                                                                                                                                                                                                                                  |
| -------------------------------- | ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T0                               | **Detectar e conter**                          | Revogar/rotacionar segredos (`SESSION_SECRET` derruba todas as sessões; Stripe, R2, Resend, `SITE_API_SECRET`), isolar o serviço, preservar logs. Abrir o registro do incidente já neste passo.                                                                                                                                        |
| até 24h                          | **Avaliar**                                    | Quais tenants e titulares, que categorias de dado, desde quando, se ainda está em curso. `AuditLog` e os logs do pino (com request id) são a fonte.                                                                                                                                                                                    |
| até 24h                          | **Avisar as imobiliárias afetadas** (lead)     | E-mail aos ADMINs de cada tenant com o que se sabe; atualizar conforme a apuração avança.                                                                                                                                                                                                                                              |
| **3 dias úteis** do conhecimento | **ANPD** (quando nós somos controladores)      | Obrigatório se o incidente puder causar **risco ou dano relevante** (art. 5): afeta significativamente os titulares **e** envolve dado sensível, de criança/adolescente/idoso, financeiro, **de autenticação** (ex.: hash de senha), sigiloso ou em larga escala. Conteúdo mínimo: art. 6 §2. Agente de pequeno porte: prazo em dobro. |
| mesmo prazo                      | **Titulares** (quando nós somos controladores) | Linguagem simples, conteúdo mínimo do art. 9. Confirmar o prazo com o jurídico no caso concreto.                                                                                                                                                                                                                                       |
| depois                           | **Erradicar e recuperar**                      | Patch, restore (runbook 12), rotação completa.                                                                                                                                                                                                                                                                                         |
| depois                           | **Postmortem** sem culpa                       | Skill `engineering:incident-response`.                                                                                                                                                                                                                                                                                                 |

- **Registro obrigatório de TODO incidente** com dado pessoal, mesmo sem comunicar a ANPD, guardado por **5 anos** (art. 10): data de conhecimento, descrição, dados e titulares afetados, avaliação de risco, medidas tomadas e o motivo de comunicar ou não. Hoje o registro é manual (documento fora do repositório, com acesso restrito). Não registre dado pessoal nele, só categorias e contagens.
- Nada disso muda se o incidente veio de um sub-operador (Supabase, Railway, Vercel, Cloudflare, Resend, Stripe): o relógio começa quando **nós** tomamos conhecimento.

## 10. Checklist OWASP (Top 10) — gate de go-live

- [ ] A01 Broken Access Control → RBAC + isolamento de tenant testados.
- [ ] A02 Cryptographic Failures → TLS + hash forte + dados sensíveis cifrados.
- [ ] A03 Injection → Prisma + Zod + sanitização de scripts custom.
- [ ] A04 Insecure Design → revisão de ameaças por fluxo (auth, billing, domínios).
- [ ] A05 Security Misconfiguration → headers, CORS, defaults seguros.
- [ ] A06 Vulnerable Components → audit/Dependabot.
- [ ] A07 Auth Failures → rate limit, rotação de token, lockout.
- [ ] A08 Integrity Failures → verificação de webhook, CI assinado.
- [ ] A09 Logging Failures → auditoria + alertas.
- [ ] A10 SSRF → validar URLs externas (ex.: domínios, webhooks de saída).
