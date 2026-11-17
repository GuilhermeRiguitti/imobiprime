# Clássico — design system

DNA visual do template `classic`. Qualquer mudança de aparência neste template
(feita por pessoa ou por IA) segue estas regras; se uma regra mudar, mude aqui.

Extraído do banco de referências do curso _Fundamentos de Vibe Design_
(`digital-architect`, `parallax-clean`, `marketplace-light`) e traduzido para os
tokens do white-label (ADR-020): **a estrutura vem da referência, a cor vem do
tenant.**

## Princípio

Editorial arquitetônico. A foto do imóvel é a protagonista; a interface é uma
grade fina de linhas que organiza, não decora. Nada de gradiente colorido,
sombra pesada ou "card flutuante" genérico — profundidade vem de linha,
escala tipográfica e movimento lento.

## Tipografia

| Papel              | Classe                                                                      |
| ------------------ | --------------------------------------------------------------------------- |
| Display (hero)     | `font-heading text-hero font-medium` — tracking −0.04em, leading 0.95       |
| Título de seção    | `font-heading text-title font-medium tracking-tight`                        |
| Título de card     | `font-heading text-lg font-medium tracking-tight`                           |
| Rótulo (eyebrow)   | `<Eyebrow>` — 11px, caixa alta, tracking 0.2em, `text-fg-subtle`            |
| Índice numérico    | `tabular-nums` — "01", "02"… sempre com dois dígitos                        |
| Corpo              | `text-fg-muted leading-relaxed`                                             |

Peso **medium/semibold**, nunca `bold` em título: o refino vem do tracking
apertado, não da espessura.

## Cor (só tokens)

- Fundo `bg`, superfície `surface`, linha `line`, texto `fg` / `fg-muted` / `fg-subtle`.
- Cor de marca em **pontos**: aba ativa, botão primário, marcador da faixa de
  cidades. Nunca em blocos grandes, exceto o hero sem foto.
- Preço é `text-fg`, não cor de marca: tenant com primária clara (ex.: branca)
  deixaria o dado mais importante do card em cinza.
- Sobre foto: branco/preto com alfa (`text-white`, `bg-black/30`, `border-white/40`)
  — exceção já documentada em `components/ui` (o fundo é imagem, não tema).

## Estrutura

- **Hairlines:** seções e células separadas por `border-line` de 1px. Grades de
  células usam `gap-px bg-line` para a linha sair do próprio gap.
- **Cabeçalho de seção:** `<SectionIntro index="01" label="Destaques" title=…>`.
- **Raio:** `rounded-brand` em campos/painéis; pílulas (`rounded-full`) em
  badges, abas e botões secundários.

## Componentes-assinatura

- **Badge de vidro** (sobre foto): `rounded-full border border-white/40 bg-black/25
  backdrop-blur-md text-[11px] uppercase tracking-[0.14em] text-white`.
- **Link com seta ↗:** texto + `<ArrowUpRight>`; no hover a seta desliza na diagonal.
- **Linha de índice:** número + rótulo + seta, célula que ganha `bg-surface` no hover.
- **Botão secundário:** pílula com borda (`rounded-full border border-fg/…`).

## Movimento

| Efeito             | Utilitário            | Detalhe                                            |
| ------------------ | --------------------- | -------------------------------------------------- |
| Easing padrão      | `ease-expo`           | `cubic-bezier(0.16, 1, 0.3, 1)`                    |
| Título do hero     | `.mask-rise`          | texto sobe de dentro de uma máscara, 1.2s          |
| Entrada            | `.fade-rise`          | opacidade + 1.5rem, com `[animation-delay:…]`      |
| Revelar ao rolar   | `.reveal`             | CSS scroll-driven (`view()`); sem suporte = visível |
| Foto do hero       | `.ken-burns`          | zoom lento de 14s                                  |
| Foto no hover      | `duration-700 ease-expo group-hover:scale-[1.04]`  |                     |
| Faixa de cidades   | `.marquee`            | 40s linear infinito, pausa no hover                |

Tudo em CSS (sem JS) e desligado sob `prefers-reduced-motion`. Utilitários em
`app/globals.css`, reutilizáveis por outros templates.

## Textura

`.grain` — ruído SVG a 6% sobre o hero, para a foto não parecer "chapada".
