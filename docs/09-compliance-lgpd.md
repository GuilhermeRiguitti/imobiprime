# 09 — Compliance & LGPD

> Este documento orienta a conformidade técnica e contratual. **Não substitui aconselhamento jurídico.** Antes de ir a produção, valide os contratos (Termos, Política, DPA) com um(a) advogado(a) especializado(a) em proteção de dados.

## 1. Papéis (o ponto mais importante)

Sob a LGPD (Lei 13.709/2018), num SaaS multi-tenant há uma cadeia de responsabilidades:

| Dado                                                                  | Controlador                | Operador                            |
| --------------------------------------------------------------------- | -------------------------- | ----------------------------------- |
| **Leads e dados de visitantes** capturados no site de uma imobiliária | A **imobiliária** (tenant) | **Você (ImobiMaster)**              |
| **Dados cadastrais do assinante** (dono/usuários do tenant, billing)  | **Você (ImobiMaster)**     | Stripe, provedores (sub-operadores) |

Implicações:

- Você precisa de **dois instrumentos**:
  1. **Política de Privacidade + Termos de Uso** (você como controlador dos dados dos assinantes).
  2. **DPA / Acordo de Tratamento de Dados** dentro/anexo ao contrato com a imobiliária (você como operador dos dados dos leads dela).
- A imobiliária é quem define finalidade e base legal do tratamento dos leads; você só trata conforme instrução dela.

## 2. Bases legais (Art. 7 e 11)

Mapear cada tratamento a uma base:
| Tratamento | Base legal sugerida |
|-----------|---------------------|
| Cadastro/login de usuários do tenant | Execução de contrato |
| Cobrança/assinatura | Execução de contrato / obrigação legal (fiscal) |
| Captação de lead via formulário | Consentimento e/ou legítimo interesse (avaliar) |
| Cookies de analytics/marketing | **Consentimento** |
| Cookies estritamente necessários | Legítimo interesse (não exigem consentimento) |
| Logs de segurança/auditoria | Legítimo interesse / obrigação legal |

## 3. Consentimento de cookies (banner)

- Banner com categorias: **Necessários** (sempre on), **Analytics**, **Marketing**.
- GA4/GTM/Meta Pixel e scripts custom **só carregam após consentimento** da categoria correspondente.
- Registrar a escolha (timestamp, versão da política, categorias) em `ConsentRecord`.
- Permitir **retirar/alterar** consentimento a qualquer momento (link "Preferências de cookies").
- Banner por tenant: respeitar a marca, mas a obrigação é do controlador (a imobiliária).

## 4. Consentimento em formulários de lead

- Checkbox **não pré-marcado** com aceite da política do tenant.
- Salvar `consent=true/false`, IP, user-agent, finalidade e timestamp.
- Texto deve identificar quem é o controlador (a imobiliária) e a finalidade.

## 5. Direitos do titular (Art. 18)

Implementar (no MVP, ao menos via solicitação manual; ideal: self-service):

Implementado para os **dados de lead** (onde a imobiliária é controladora) — [ADR-025](02-architecture.md):

- [x] **Confirmação e acesso** — exportação JSON dos leads e consentimentos do titular.
- [x] **Correção** — edição de nome/e-mail/telefone dos leads do titular, dentro do pedido.
- [x] **Anonimização/eliminação** (Art. 18, IV e VI) — anonimiza os leads (ficam nas métricas como "Titular anonimizado") e troca o e-mail dos `ConsentRecord` por um hash, preservando a prova de consentimento.
- [x] **Portabilidade** — mesma exportação JSON.
- [x] **Revogação de consentimento** — via anonimização, ou recusa motivada se houver outra base legal.

**Fluxo:** o titular pede em `/privacidade` no site do tenant (link "Seus dados (LGPD)" no rodapé de todo template) → `POST /public/privacy-requests` grava o pedido e envia um link de confirmação ao e-mail informado → o titular confirma por **botão** (abrir o link não confirma: scanners de e-mail abrem URLs sozinhos) → o pedido vira `OPEN` com prazo de **15 dias** e os ADMINs do tenant são avisados → o ADMIN atende em `/dashboard/privacy` (tudo auditado no `AuditLog`, sem copiar o dado pessoal para o log).

- A confirmação por e-mail é o que prova a identidade: sem ela, qualquer pessoa pediria a exclusão dos dados de outra só sabendo o e-mail. Pedidos não confirmados não aparecem no painel.
- A resposta pública é sempre a mesma, exista ou não o e-mail na base.
- **Fora do escopo ainda:** dados de **assinantes** (usuários do painel), onde a ImobiMaster é controladora — hoje atendidos manualmente pelo canal do encarregado (§9).

## 6. Minimização, retenção e expurgo

- Coletar só o necessário (nome, contato, mensagem, imóvel de interesse).
- **Retenção configurável** por tenant e **expurgo** automático — rotina diária às 03h ([ADR-026](02-architecture.md)).
- **Anonimização** segue a mesma regra do pedido do titular (`apps/api/src/modules/privacy/anonymize.ts`).

**Prazos por tipo de dado:**

| Dado                                         | Prazo                                                            | O que acontece                                                       |
| -------------------------------------------- | ---------------------------------------------------------------- | -------------------------------------------------------------------- |
| Lead (nome, e-mail, telefone, mensagem, UTM) | sem interação por `leadRetentionMonths` (padrão 24, faixa 6–120) | anonimizado; o lead segue nas métricas como "Titular anonimizado"    |
| Lead removido no painel (soft delete)        | 30 dias após a remoção (`PURGE_DELETED_AFTER_DAYS`)              | apagado definitivamente                                              |
| `ConsentRecord` de titular sem lead ativo    | junto com a anonimização do último lead dele                     | e-mail vira `anon:<sha256>`; IP e user-agent apagados; prova mantida |
| Pedido LGPD não confirmado                   | 7 dias                                                           | apagado (só guardava o e-mail de quem não confirmou)                 |
| Pedido LGPD atendido/recusado                | mantido (prova de atendimento)                                   | e-mail pseudonimizado quando o titular é anonimizado                 |
| Dados de assinante, billing, `AuditLog`      | não automatizado                                                 | obrigação fiscal/contratual; definir com o jurídico antes do go-live |

## 7. Segurança e incidentes (Art. 46–48)

- Criptografia em trânsito (TLS) e em repouso (banco/storage).
- Controle de acesso (RBAC), logs de auditoria, segregação por tenant.
- **Plano de resposta a incidente:** processo, prazos (ANPD em 3 dias úteis — Res. CD/ANPD 15/2024) e registro obrigatório de 5 anos em [10 §9](10-security.md). Como operadores dos leads, avisamos a imobiliária sem demora.

## 8. Sub-operadores e transferência internacional

- Listar terceiros que tratam dados: Stripe, Vercel, Railway/Render, Neon/Supabase,
  Cloudflare, Resend/SES, Sentry. Vários processam fora do Brasil → **transferência
  internacional** (Art. 33). Garantir cláusulas/adequação e listar na política.
- Manter um **registro de operações de tratamento (ROPA)**.

## 9. Encarregado (DPO) — Art. 41

- Nomear um encarregado e publicar canal de contato (e-mail `privacidade@imobimaster...`).
- Pode ser pessoa ou prestador; obrigatório divulgar o contato.

## 10. Documentos a produzir

- [ ] Política de Privacidade (controlador dos assinantes).
- [ ] Termos de Uso do SaaS.
- [ ] DPA / Cláusulas de Operador (anexo ao contrato com a imobiliária).
- [ ] Política de Cookies.
- [ ] Aviso de privacidade para os formulários de lead (template por tenant).
- [ ] Registro de operações de tratamento (ROPA).
- [ ] Plano de resposta a incidentes.
- [ ] (Se aplicável) Relatório de Impacto (RIPD/DPIA) para tratamentos de risco.

## 11. Checklist rápido de "pronto para LGPD"

- [ ] Banner de consentimento funcional e bloqueando scripts antes do aceite.
- [ ] ConsentRecord gravando todas as escolhas.
- [ ] Política, Termos, DPA e Política de Cookies publicados e versionados.
- [x] Canal e processo para direitos do titular (leads — ADR-025; assinantes: manual via encarregado).
- [x] Retenção/expurgo definidos e implementados para leads (ADR-026); assinantes/billing/audit a definir com o jurídico.
- [ ] Lista de sub-operadores e transferências internacionais documentada.
- [ ] Encarregado nomeado e contato publicado.
- [ ] Criptografia em trânsito e repouso confirmada.
- [~] Plano de incidente documentado ([10 §9](10-security.md)); falta **testar** (simulado) e criar o documento de registro.
