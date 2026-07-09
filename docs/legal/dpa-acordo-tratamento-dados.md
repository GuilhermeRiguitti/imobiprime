# Acordo de Tratamento de Dados (DPA) — ImobiMaster (RASCUNHO)

> ⚠️ **RASCUNHO NÃO-JURÍDICO.** Anexo aos Termos de Uso definindo os papéis LGPD entre a
> plataforma e a imobiliária. **Exige revisão de advogado(a).** Base: [docs/09](../09-compliance-lgpd.md).

## 1. Papéis
- **Imobiliária (Cliente):** **CONTROLADORA** dos dados pessoais de leads e visitantes captados em seu site.
- **ImobiMaster:** **OPERADOR**, tratando esses dados exclusivamente conforme estas instruções e as funcionalidades contratadas.
- Para dados de conta/assinatura do próprio Cliente, o ImobiMaster é controlador (ver Política de Privacidade).

## 2. Instruções de tratamento
O Operador tratará dados de leads apenas para: armazenamento, exibição no painel, notificações por e-mail ao Cliente, métricas agregadas e registro de consentimento. Qualquer outro uso exige instrução escrita da Controladora.

## 3. Suboperadores autorizados
[Stripe, Resend, Cloudflare, Vercel, Railway/Render, Neon/Supabase, Sentry]. O Operador comunicará alterações desta lista com **[prazo]** de antecedência, cabendo objeção razoável da Controladora.

## 4. Segurança
Medidas técnicas: TLS, hash argon2id, isolamento lógico por tenant, RBAC, auditoria, backups, rate limiting. O Operador notificará a Controladora sobre incidentes de segurança com dados de leads em até **[48h]** do conhecimento, com informações para a comunicação à ANPD.

## 5. Direitos dos titulares
Solicitações de titulares recebidas pelo Operador serão encaminhadas à Controladora em até **[prazo]**. O painel oferece consulta/remoção de leads (soft delete) para suporte ao atendimento dos direitos.

## 6. Término
Encerrado o contrato, os dados de leads ficam exportáveis por **[prazo]** e são eliminados em seguida, salvo obrigação legal de retenção.

## 7. Auditoria
A Controladora pode solicitar, até **[1x/ano]**, evidências razoáveis de conformidade (políticas, certificações de provedores, resumo de controles).
