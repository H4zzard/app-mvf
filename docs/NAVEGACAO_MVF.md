# Navegação MVF (D190 — sete abas; antes D184, cinco abas da Dani)

Navegação enxuta, sem menu “Mais”. **Sete abas** desde a D190 (Início, Plano, Aulas, Estúdio IA, Produtos, Vídeos Virais,
Perfil; no celular “Virais” e, abaixo de 400 px, “Estúdio”; Tribo continua no Perfil). **D202:** a aba Aulas virou **Tribo** (`/comunidade`) e Aulas foi para o Perfil. Histórico: **cinco abas**, na ordem da especificação da Dani (§1.3 e o
`<nav class="tabs">` do protótipo): as mesmas no celular (menu inferior) e no desktop (lateral). Fonte única:
`src/lib/navigation/destinations.ts` (puro, testado em `destinations.test.ts`, que compara com o protótipo);
ícones em `src/config/navigation.ts` (`PRIMARY_NAV`, ícones do protótipo).

## As abas (D190: + Produtos e Vídeos Virais entre Estúdio IA e Perfil)

| # | Rótulo | Página principal | Ícone do protótipo (`data-i`) |
|---|---|---|---|
| 1 | Início | `/inicio` | home |
| 2 | Plano | `/meu-plano` | route |
| 3 | Aulas | `/aulas` | book |
| 4 | Estúdio IA | `/estudio-ia` | spark |
| 5 | Perfil | `/perfil` | user |

O texto visível é o próprio nome da aba. **Produtos** (`/marketplace`) e **Tribo** (`/comunidade`) saíram das abas
e continuam existindo, com as mesmas rotas e funções, abertos pelo Perfil (`PROFILE_AREA_LINKS`: “Produtos · Loja de
produtos” e “Tribo · Comunidade MVF”, os rótulos e nomes acessíveis que já tinham).

## Rotas × destino dono (estado ativo nas subrotas)

| Destino | Rotas que o mantêm ativo |
|---|---|
| Início | `/inicio` |
| Plano | `/meu-plano`, `/meu-plano/etapa/*`, `/meu-plano/scale`, `/onboarding`, `/primeiro-acesso`, `/jornada` |
| Aulas | `/aulas`, `/aulas/*`, `/materiais` |
| Estúdio IA | `/estudio-ia`, `/estudio-ia/personagem`, `/estudio-ia/animar`, `/estudio-ia/roteiros`, `/videos-virais` |
| Perfil | `/perfil`, `/desafios`, `/ranking`, `/conquistas`, `/recompensas`, `/suporte`, `/regras-faq`, `/admin`, `/marketplace`, `/marketplace/*`, `/minhas-vendas`, `/comunidade`, `/lives` |

`destinationForPath()` resolve o destino por prefixo (`/aulas/x` sim, `/aulas-extra` não). Um teste
garante que **toda** pasta de `src/app/(app)/` tem destino: rota nova sem dono quebra o `npm test`.
Para uma rota nova, acrescente o prefixo em `owns` do destino certo.

### Plano MVF SCALE (só no desenvolvimento, Etapa 05)

O destino “Plano” abre `/meu-plano/scale` somente quando o servidor autorizou (`triagemActivation`, só no
desenvolvimento) E existe um plano MVF SCALE nesta aba (`useScalePresence`); senão, `/meu-plano` como sempre
(`navHrefFor`, com teste). O visual da barra não muda. Não há redirecionamento automático entre `/meu-plano`,
`/meu-plano/scale` e `/primeiro-acesso` (sem loop). Em produção o destino é sempre `/meu-plano`.

**Etapa 06:** a decisão passou a ser do portão `decideScaleGate` (servidor). Em modo `persistido` (homologação/lançamento,
só contas do grupo controlado) o layout entrega o estado gravado ao navegador (`ScaleBootOffer`), e “Plano” abre
`/meu-plano/scale` quando há plano na CONTA (não só na aba). Desligado: tudo como antes.
`/gestao` não é destino da barra; tem menu próprio (demo ou real, D163).

## O que saiu do “Mais” e onde está agora

| Antes (folha “Mais”) | Agora |
|---|---|
| Vídeos Virais (era aba) | Início › “Ferramentas para criar” e Estúdio › “Explorar vídeos virais” |
| Desafios, Ranking, Conquistas, Recompensas | Perfil › Minha evolução (com XP e nível) |
| Suporte, Regras & FAQ | Perfil › Ajuda e informações; rodapés do Início e das Aulas |
| Lives | Tribo › aba Lives (`/lives` redireciona) e Início (aviso “Ao vivo”, D202) |
| Materiais | Aulas (rodapé: “Ver materiais”) |
| Minhas Vendas | Produtos (botão “Minhas vendas”) |
| Personalizar plano | Plano (mapa) e Perfil › Conta › “Ajustar meu plano” |
| Admin (papéis da equipe) | Perfil › Conta › “Gestão da equipe” (filtro só visual; acesso verificado no servidor) |
| Controles da demo (celular) | Perfil, ao final (no desktop continuam na lateral) |
| Sair da conta (celular) | Perfil › Conta (no desktop continua no cabeçalho) |

Links antigos: `/mais` redireciona para `/perfil` (`next.config.ts`). `/virais` continua indo para
`/videos-virais`. Nenhuma rota foi removida.

Regras & FAQ aceita `?secao=regras | faq | <tema>` (ex.: `conta` = Orientações de acesso).

## Menu inferior (celular e tablet, < 1024 px)

- Desenho da Dani (`.tabs`/`.tab`/`.ico` em `dani.css`): largura toda, fundo `--surface`, borda superior `--line`,
  padding 6 px 4 px 10 px (+ área segura), 5 colunas. Aba: ícone 22 px numa pílula 44 × 28 px, rótulo 11 px/600,
  `--muted`; aba atual em `--accent-text` com a pílula `--brand-soft`. Sem moldura de telefone e sem barra de status.
- 320 px: 62 px de largura por aba; altura ≈ 59 px por aba (alvo ≥ 44 × 44 px).
- O conteúdo reserva `6.5rem + safe area`. Barras de ação fixas (Plano, Estúdio, botão flutuante da Tribo) ficam em
  `bottom: calc(5.25rem + safe area)`, acima do menu (≈ 75 px). Se a altura mudar, ajuste as três (há teste).
- ≥ 1024 px: sem menu inferior; lateral com as mesmas sete abas (recolhível), na identidade escura.

## Quando a navegação some

- Fora do App Shell (layout próprio, a barra nem existe): login, confirmação de e-mail, acesso
  indisponível, `/gestao`.
- “Modo foco” (`isAppNavHidden`): onboarding ainda não concluído (sem perfil salvo). Ao ajustar um
  plano existente, a navegação continua visível.
- **Primeiro acesso com vídeo + triagem MVF SCALE** (`/primeiro-acesso`, só no desenvolvimento): está em
  `FOCUS_ROUTE_PREFIXES` e pertence ao destino “Plano”. O App Shell esconde barra e lateral.
- **Jornada da Dani** (`/jornada`, D185): quiz, montando o plano, vídeos e apresentação em tela cheia (cobre também o
  sino). Rota de foco do destino “Plano”; só abre com o portão do servidor (404 fora dele).

## Testes

- Unitários: `src/lib/navigation/destinations.test.ts` (sete abas na ordem da D190, as cinco do protótipo na mesma ordem, Tribo no Perfil, ausência do Mais, ativo em subrotas,
  rota sem dono, links do Perfil/ajuda, Virais no Início e no Estúdio, `/mais`, modo foco, layouts
  sem barra, acessibilidade, barras fixas).
- Navegador (QA local): 320/375/390/414/768/1440 px — destinos, alvos, rótulos sem corte, teclado,
  cliques, subrotas, overflow, botões fixos e telas sem barra.
