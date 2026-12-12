# Identidade visual — App MVF (D184: modo escuro único da Dani)

Fonte de verdade: `MVF_REDESIGN_DANI/design-escuro.css`, `prototipo-plano-mvf.html` e a seção 1 de
`PROMPT-PARA-O-CLAUDE-DO-DEV.md` (originais intactos). Em divergência entre texto e protótipo vale o
protótipo. Substitui a paleta borgonha/off-white (D127) e o menu congelado (D128).

**Só existe o modo escuro.** Sem alternador, sem `prefers-color-scheme`, `color-scheme: dark`.

## Tokens (seção 1.1, valores exatos — `src/app/globals.css`)

| Token | Valor | Uso |
|---|---|---|
| `--bg` | `#150a0e` | fundo do app |
| `--surface` | `#211217` | cartões, campos, menu inferior |
| `--surface2` | `#2a171d` | trilhos de progresso, áreas secundárias |
| `--ink` | `#f7ecef` | texto principal |
| `--muted` | `#bd99a2` | texto secundário |
| `--line` | `#3b232a` | bordas e divisores |
| `--brand` | `#b3173b` | botão principal, progresso, destaque |
| `--brand-ink` | `#ffffff` | texto sobre `--brand` |
| `--brand-soft` | `#3b1520` | fundo de destaque suave |
| `--accent-text` | `#ff93aa` | texto de destaque, links, foco |
| `--ok` | `#62d49d` | confirmado / passou |
| `--ok-soft` | `#173326` | fundo de confirmado |
| `--page` | `#0c0507` | (protótipo: fora do celular; no app só o fundo do diálogo) |
| `--shadow` | `0 10px 30px rgba(0,0,0,.5)` | (protótipo: sombra do celular) |

## Classes Tailwind das telas existentes → tokens da Dani

| Classe | Token |
|---|---|
| `bg-canvas` | `--bg` |
| `bg-card` | `--surface` |
| `bg-surface`, `bg-blush-strong` | `--surface2` |
| `bg-blush` | `--brand-soft` |
| `bg-brand`, `bg-wine`, `border-brand`, `ring-brand` | `--brand` |
| `text-fg` | `--ink` |
| `text-muted`, `text-subtle` | `--muted` |
| `border-line`, `border-line-strong` | `--line` |
| `text-accent` (destaque, link) | `--accent-text` |
| `bg-success`/`bg-success-soft` | `--ok` / `--ok-soft` |
| `text-paper`, `text-on-wine` (sobre `--brand`) | `--brand-ink` |
| `bg-paper text-on-paper` | `.btn.light` (`#fff` / `#7d0a26`) — variante de botão, **não** é modo claro |
| `bg-player` | `.player` (`#2a0710`), fundo de vídeo/imagem |

Regra: texto em `--brand` sobre o fundo escuro não tem contraste; use `text-accent`. Cor nova só se existir
no CSS da Dani — o teste `src/lib/design/palette.test.ts` lê o original e recusa qualquer outra.

## Componentes da Dani

`src/app/dani.css` é **gerado** (`npm run dani-css`) a partir do original: mesmos valores, escopado em `.dani`
(telas desenhadas por ela), sem a moldura do protótipo. Diferenças: `.ring` → `.pring` e keyframes `dani-*`.
Não editar à mão. Ícones: `src/lib/design/dani-icons.ts` + `<DaniIcon>` (cópia literal do `ICONS` do protótipo).

## Tipografia

Plus Jakarta Sans 400, 500, 600, 700, 800 (`next/font/google`, servida pelo próprio app). Fallback
`system-ui, -apple-system, Segoe UI, sans-serif`. Corpo 15 px, `line-height: 1.45`.

## Foco e movimento

Foco: `outline: 3px solid var(--accent-text); outline-offset: 2px; border-radius: 10px`. Animações da Dani
respeitam `prefers-reduced-motion` (regras dela) e o redutor global do app.
