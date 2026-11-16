# Política de Privacidade — ImobiMaster (RASCUNHO)

> ⚠️ **RASCUNHO NÃO-JURÍDICO.** Esqueleto para acelerar a redação final — **exige revisão
> de advogado(a)** antes de publicar (LGPD, Lei 13.709/2018). Campos entre `[colchetes]`
> devem ser preenchidos. Ver papéis e bases legais em [docs/09](../09-compliance-lgpd.md).

_Última atualização: [data]_

## 1. Quem somos
A plataforma ImobiMaster ("**nós**"), operada por **[razão social, CNPJ, endereço]**, fornece a imobiliárias ("**clientes**") sites de anúncio de imóveis, painel de gestão e captação de leads.

- Para os dados dos **usuários do painel** e dos **assinantes**: atuamos como **controladores**.
- Para os dados de **visitantes e leads** captados nos sites das imobiliárias: a **imobiliária é a controladora** e nós atuamos como **operadores** (ver DPA).

## 2. Dados que tratamos
| Categoria | Dados | Base legal |
|---|---|---|
| Conta (painel) | nome, e-mail, senha (hash argon2id) | execução de contrato |
| Assinatura | dados de cobrança (processados pela **Stripe** — não armazenamos cartão) | execução de contrato |
| Leads (site do cliente) | nome, e-mail, telefone, mensagem, imóvel de interesse, UTM/origem | consentimento (checkbox no formulário) |
| Navegação (site do cliente) | cookies de análise/marketing (GA4/GTM/Pixel) | consentimento (banner de cookies) |
| Logs e auditoria | IP, user-agent, ações sensíveis (AuditLog) | legítimo interesse (segurança) |

## 3. Cookies
Nenhum cookie de análise/marketing é ativado **antes do consentimento** no banner. Categorias: **necessários** (sessão/segurança — sempre ativos), **análise** e **marketing**. A escolha pode ser refeita limpando os dados do navegador.

## 4. Compartilhamento (suboperadores)
[Stripe (pagamentos), Resend (e-mail), Cloudflare (R2 — armazenamento de mídia), Vercel (hospedagem dos sites e domínios), Railway (API), Supabase (banco), Sentry (erros — se ativo)]. Transferências internacionais amparadas em cláusulas contratuais dos provedores. **[Confirmar lista final e mecanismos de transferência.]**

## 5. Direitos do titular (art. 18 LGPD)
Acesso, correção, eliminação, portabilidade, informação sobre compartilhamento e revogação do consentimento. Canal: **[privacidade@dominio]** — resposta em até **15 dias**. Leads captados em sites de imobiliárias devem contatar **a imobiliária** (controladora); encaminharemos solicitações recebidas.

## 6. Retenção
Conta: enquanto durar o contrato + **[prazo]** após o encerramento. Leads: conforme instrução da imobiliária controladora, com expurgo padrão em **[prazo]**. Logs de auditoria: **[prazo]**. Registros fiscais: prazos legais.

## 7. Segurança
Criptografia em trânsito (TLS), senhas com argon2id, sessões httpOnly, isolamento por tenant, controle de acesso por papéis, registro de auditoria e backups. Incidentes com risco relevante serão comunicados à ANPD e aos titulares nos termos do art. 48.

## 8. Encarregado (DPO)
**[nome do encarregado]** — **[privacidade@dominio]**.

## 9. Alterações
Publicaremos novas versões nesta página com a data de atualização.
