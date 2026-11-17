# Clássico — design system

DNA visual do template `classic`. Qualquer mudança de aparência neste template
(feita por pessoa ou por IA) segue estas regras; se uma regra mudar, mude aqui.

## Princípio

**Parecer, de imediato, o site de uma imobiliária.** O visitante veio encontrar,
avaliar e contatar sobre um imóvel — cada elemento da tela ajuda numa dessas
três coisas ou sai. A foto é a protagonista; a hierarquia é clara; a separação
vem de espaço e superfícies sutis, com linhas só como apoio.

As referências de design (bancos de inspiração, sites de outros segmentos)
servem para **acabamento** — tipografia cuidada, espaçamento, movimento sutil —
nunca para copiar layout. O redesign de 2026-11-17 removeu justamente o que
tinha vindo delas e fazia o site parecer marca de moda: título gigante, índices
"01 —", faixa de cidades rolando, lista tipográfica de tipos e grade de linhas
finas como elemento principal. Não traga de volta.

## Prioridades (nesta ordem)

1. **Busca** em destaque e fácil no celular: finalidade, tipo, cidade/bairro, preço.
2. **Card de imóvel** com o que decide a visita, legível sem hover: foto, preço,
   bairro/cidade, quartos, banheiros, área (vagas quando o cadastro tiver o campo).
   Zero ou vazio não aparece (`specsOf()` em `parts.tsx`).
3. **Contato rápido:** WhatsApp no header (também no mobile, fora do menu), nos
   cards, no detalhe e no rodapé; telefone e e-mail quando cadastrados.
4. **Confiança:** nome/logo, CRECI, endereço, horário e redes, quando cadastrados.
5. **Visual limpo:** foto em destaque, botões e áreas de toque ≥ 44px, nada
   importante dependendo de hover.

## Texto: nada inventado (ADR-031)

- Todo texto de **conteúdo** vem do tenant: `branding.content` (hero, seção de
  imóveis, bloco de contato, "sobre") e `branding.contactInfo` (CRECI, telefone,
  e-mail, endereço, horário). Leia sempre por `contentOf()` / `contactOf()` em
  `lib/contact.ts` — eles já tratam espaço em branco como ausente.
- **Vazio = bloco oculto**, ou só o dado real: sem título, o H1 do hero é o nome
  da imobiliária; sem descrição, a seção de imóveis mostra a contagem real.
- O template escreve apenas **rótulos de interface**: "Buscar", "Comprar",
  "Alugar", "Ver todos", nomes de campos, paginação, e o nome da seção quando o
  tenant não deu um ("Imóveis", "Contato" — os mesmos da navegação).
- Cidades, bairros, preços e características só aparecem vindos de imóveis
  cadastrados (`locationsOf()` em `lib/property.ts` alimenta sugestões da busca
  e os atalhos "Buscar por região").

## Estrutura das páginas

| Página   | Ordem                                                                                                                             |
| -------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Home     | header → hero (foto + título do tenant) → busca → imóveis (até 6) + regiões → contato → rodapé                                    |
| Listagem | título "Imóveis" → filtros (form GET) + chips ativos + contagem → grade → paginação                                               |
| Detalhe  | voltar → galeria → tipo/título/local/preço → características → descrição; contato em coluna fixa (desktop) e barra fixa (celular) |

Imagem do hero, em ordem: banner do tenant → capa de um imóvel → bloco na cor de
marca. Vários banners viram faixa com scroll-snap, e o título sai de cima da foto.

## Tipografia

| Papel           | Classe                                                          |
| --------------- | --------------------------------------------------------------- |
| H1 (hero)       | `font-heading text-display font-semibold`                       |
| Título de seção | `font-heading text-title font-semibold`                         |
| Preço no card   | `font-heading text-xl font-semibold tabular-nums`               |
| Título no card  | `text-[15px] font-medium`, `line-clamp-2`                       |
| Rótulo de campo | `text-xs font-semibold text-fg-muted` (sem caixa alta espaçada) |
| Corpo           | `text-fg-muted leading-relaxed`                                 |

Nada de `text-hero` nem tracking largo em caixa alta: isso é voz de marca de
moda, não de imobiliária.

## Cor (só tokens — ADR-020)

- Fundo `bg`, superfície `surface` / `surface-muted`, linha `line`, texto
  `fg` / `fg-muted` / `fg-subtle`. Nenhuma cor literal nova.
- Cor de marca em **ações**: botão primário (`bg-brand-button`), incluindo o de
  WhatsApp — o glifo identifica o canal, sem verde fixo.
- Preço é `text-fg`, não cor de marca (primária clara deixaria o dado mais
  importante ilegível).
- Sobre foto: preto/branco com alfa (`PhotoBadge`, scrim do hero) — exceção
  documentada em `components/ui`, porque o fundo é imagem, não tema.

## Componentes

- **`PropertyCard`:** `article` com borda e `bg-bg`; o título é um link
  "esticado" que cobre o card; o WhatsApp é link irmão com `z-10` (âncora dentro
  de âncora não é HTML válido).
- **`SearchForm`:** segmented control de finalidade (radios + `peer`, sem JS),
  campos de 48px, `<datalist>` com bairros/cidades reais.
- **`WhatsAppButton`**, **`PhotoBadge`**, ícones (`currentColor`) em `parts.tsx`.
- **`ContactList`** (em `home.tsx`): telefone, e-mail, endereço, horário e CRECI,
  cada linha só se cadastrada. Reusada no detalhe.
- Raio sempre `rounded-brand` (vem do tenant); `rounded-full` só em badges,
  chips e botões-ícone.

## Movimento

| Efeito           | Utilitário                 | Detalhe                                  |
| ---------------- | -------------------------- | ---------------------------------------- |
| Easing padrão    | `ease-expo`                | `cubic-bezier(0.16, 1, 0.3, 1)`          |
| Entrada do hero  | `.fade-rise`               | opacidade + 0.75rem, 0.7s                |
| Revelar ao rolar | `.reveal`                  | CSS scroll-driven; sem suporte = visível |
| Foto no hover    | `group-hover:scale-[1.03]` | só enfeite: nada depende dele            |

Tudo em CSS e desligado sob `prefers-reduced-motion` (inclusive transições).
Utilitários em `app/globals.css`.

## Sem JavaScript

Busca, filtros, paginação, menu mobile (`<details>`) e carrossel de banners
(scroll-snap) funcionam sem JS. O único client component na vitrine é o
formulário de lead (e o banner de consentimento).
