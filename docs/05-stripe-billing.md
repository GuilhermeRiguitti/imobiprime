# 05 — Billing / Stripe

## 1. Princípios

1. **Checkout fica na Stripe.** A landing só embeda a Pricing Table (`<stripe-pricing-table>`). Você não processa cartão.
2. **Provisionamento só por webhook.** Nunca crie tenant na página de sucesso — o usuário pode fechar o navegador antes.
3. **Idempotência.** Persistir `event.id` em `WebhookEvent`; se já processado, ignorar.
4. **Token seguro de onboarding.** O e-mail de ativação NÃO carrega `subscription_id`; carrega um token de uso único.
5. **Verificar assinatura do webhook** com `stripe.webhooks.constructEvent` (raw body!).
6. **Checkout coleta só dados de pagamento.** Nome da imobiliária e do usuário vêm **apenas do onboarding**, nunca do Checkout: lá quem preenche pensa em "quem paga" (titular do cartão), não em "qual imobiliária estou configurando". Na Stripe, deixar desmarcado "Recolher nomes de clientes/empresas"; endereço de cobrança e CPF/CNPJ só se forem exigidos para nota fiscal. O webhook cria o tenant com o placeholder `PENDING_TENANT_NAME` e lê do Checkout somente o e-mail (destino do link de onboarding).

## 2. Modelo de planos na Stripe

- Criar Produtos + Prices (mensal/anual) na Stripe.
- Criar uma **Pricing Table** no dashboard → obter o ID p/ embutir na landing.
- Mapear `priceId` → limites do plano (ex.: nº de imóveis, usuários) numa tabela de config no seu código.

## 3. Fluxo de assinatura (happy path)

```
1. Visitante na landing → clica num plano (Pricing Table) → Checkout (Stripe).
2. Pagamento aprovado → Stripe dispara webhook.
3. checkout.session.completed:
   - Verifica assinatura + idempotência.
   - Cria/atualiza Tenant (status=PENDING) e Subscription (status da Stripe).
   - Gera OnboardingToken (uso único, expira 72h).
   - Envia e-mail: https://app.imobiprime.com.br/onboarding?token=XYZ
4. Cliente abre o link → valida token → cria conta ADMIN, define slug/subdomínio,
   branding inicial → Tenant.status = ACTIVE → token.usedAt = now().
5. customer.subscription.updated/deleted → sincroniza status (ACTIVE/PAST_DUE/CANCELED)
   e ajusta acesso.
```

## 4. Eventos a tratar

| Evento                          | Ação                                               |
| ------------------------------- | -------------------------------------------------- |
| `checkout.session.completed`    | Cria Tenant+Subscription, gera token, envia e-mail |
| `customer.subscription.created` | Garante Subscription persistida                    |
| `customer.subscription.updated` | Atualiza status/price/periodEnd                    |
| `customer.subscription.deleted` | status=CANCELED; suspender acesso                  |
| `invoice.paid`                  | Confirma período ativo                             |
| `invoice.payment_failed`        | status=PAST_DUE; notificar; grace period           |

## 5. Segurança do webhook (NestJS)

- Endpoint `POST /webhooks/stripe` com **raw body** (desabilitar body parser JSON nessa rota).
- `const event = stripe.webhooks.constructEvent(rawBody, sig, endpointSecret)`.
- Em produção, usar `STRIPE_WEBHOOK_SECRET` do endpoint real (não o do CLI).
- Responder `200` rápido; processamento pesado em fila/background se necessário.

## 6. Token de onboarding (por que e como)

- **Problema:** `?subscriptionId=sub_123` é enumerável e permite sequestro.
- **Solução:** token aleatório (`crypto.randomBytes(32).hex`) salvo em `OnboardingToken`
  com `expiresAt` e `usedAt`. Validação: existe, não expirado, não usado. Após uso, invalida.
- Alternativa: JWT assinado de curta duração com `sub=tenantId` (stateless), mas o
  registro em DB permite revogação e auditoria — preferir DB no MVP.

## 7. Portal do cliente (gestão da assinatura)

- Usar **Stripe Billing Customer Portal**: o admin clica "Gerenciar assinatura" →
  redirect para o portal (trocar cartão, cancelar, ver faturas). Zero UI sua.

## 8. Estados de acesso por status

| Tenant status                 | Admin                                                                         | Site público |
| ----------------------------- | ----------------------------------------------------------------------------- | ------------ |
| ACTIVE                        | total                                                                         | no ar        |
| PAST_DUE dentro da carência   | total, com faixa de aviso e data-limite                                       | **no ar**    |
| PAST_DUE com carência vencida | só a assinatura (`@BillingExempt`); o resto responde **402** `BILLING_LOCKED` | fora do ar   |
| CANCELED / SUSPENDED          | bloqueado (403)                                                               | fora do ar   |
| PENDING (pré-onboarding)      | só fluxo de onboarding                                                        | fora do ar   |

- **Carência:** `BILLING_GRACE_DAYS` (padrão 7) contados de `Tenant.pastDueSince`, gravado na **entrada** em PAST_DUE — retentativas de cobrança (`invoice.payment_failed` repetido) não reiniciam o prazo — e limpo quando o status sai de PAST_DUE.
- **Fonte única da regra:** `apps/api/src/common/billing-access.ts` (`billingAccess()`), usada pelo `TenantGuard`, pela API pública do site e pelo `/auth/me` (campo `billing` em cada membership), então admin, site e picker nunca divergem.
- Stripe `unpaid` segue mapeado para PAST_DUE; o fim natural da inadimplência é a Stripe cancelar a assinatura (`customer.subscription.deleted` → CANCELED) após as retentativas do Smart Retries.
- Detalhes e motivo: [ADR-024](02-architecture.md).

## 9. Testes essenciais

- Webhook idempotente (mesmo `event.id` 2x → 1 efeito).
- Assinatura inválida → 400.
- Token expirado/usado → bloqueio.
- Downgrade/cancelamento → acesso ajustado.
- Use `stripe listen --forward-to localhost:.../webhooks/stripe` no dev.

## 11. Onboarding em dev (sem Stripe)

- Endpoint **dev-only** `POST /api/v1/onboarding/dev/mock-checkout { email }` (responde 404 em produção) simula o `checkout.session.completed`: cria `Tenant(PENDING)` + `OnboardingToken` e devolve a `onboardingUrl`. Permite testar o fluxo de ativação ponta-a-ponta sem gateway de pagamento.

## 10. Variáveis de ambiente

```
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
STRIPE_PRICING_TABLE_ID=
STRIPE_PUBLISHABLE_KEY=
APP_ONBOARDING_URL=https://app.imobiprime.com.br/onboarding
```
