# 10 — Segurança

## 1. Autenticação
- JWT **access** (curto, ~15 min) + **refresh** (rotativo, httpOnly cookie) — ou Auth.js no front com sessão no back.
- Hash de senha com **argon2id** (preferível) ou bcrypt (cost ≥ 12).
- Refresh token rotation + revogação (lista/registro em DB).
- 2FA (TOTP) como item pós-MVP para ADMIN.

## 2. Autorização (RBAC) e isolamento de tenant
- Toda rota autenticada resolve `{ userId, tenantId, role }` do token + Membership.
- **Guard de tenant**: nenhuma query sem `tenantId` no escopo. Repositório base que injeta o filtro.
- **Guard de role/permissão** por rota (`@Roles(ADMIN)` etc.).
- **Cargos (RBAC) — 4 papéis:** 3 hierárquicos + 1 especialista lateral.

| Recurso / Ação | ADMIN | MODERADOR | EDITOR | MARKETING |
|---|:---:|:---:|:---:|:---:|
| Billing, Equipe, Domínios, Config do tenant | ✅ | — | — | — |
| Branding (editar) | ✅ | — | — | ✅ |
| Marketing/SEO/tracking (editar) | ✅ | — | — | ✅ |
| Marketing (ver) | ✅ | ✅ | — | ✅ |
| Imóveis — criar/editar/postar | ✅ | ✅ | ✅ | — |
| Imóveis — remover | ✅ | ✅ | — | — |
| Imóveis — ver | ✅ | ✅ | ✅ | ✅ |
| Leads — ver | ✅ | ✅ | ✅ | ✅ |
| Leads — gerenciar (status) | ✅ | ✅ | — | ✅ |
| Leads — remover (LGPD) | ✅ | — | — | — |

> Pelo menos **um ADMIN** sempre deve existir no tenant (guard impede remover/rebaixar o último). MARKETING é pensado p/ agência/funcionário de marketing: acesso a tudo administrável de marketing, **sem** nada sensível do tenant.
- Testes automatizados de "cross-tenant access" (A não lê B) como gate de CI.
- Fase 2: Postgres **RLS** como defesa em profundidade.

## 3. Hardening da API
- `helmet`, CORS allowlist (apenas domínios do admin/site), body size limits.
- **Rate limiting** (por IP e por usuário) — login, webhook, formulários de lead.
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

## 9. Runbook de incidente (resumo)
1. **Detectar & conter** (revogar chaves, isolar serviço).
2. **Avaliar escopo** (quais tenants/titulares, que dados).
3. **Notificar** controladoras afetadas (imobiliárias) imediatamente; ANPD/titulares conforme LGPD.
4. **Erradicar & recuperar** (patch, restore, rotação de segredos).
5. **Postmortem** sem culpa (use a skill `engineering:incident-response`).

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
