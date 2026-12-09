# MVF SCALE — Integrações e conteúdo (Etapa 06, Marco 06.5)

Estado: auditoria e preparação **locais**. Nenhum bucket criado, nenhum arquivo enviado, base da Nina não atualizada.

## 1. Aulas (catálogo oficial × plano)

- `src/content/catalogo-oficial.json` tem **23 módulos e 0 aulas** cadastradas. As 11 referências de aula do plano
  (`LESSON_REFS` em `catalog.ts`) ficam com `catalogLessonId: null` e a tarefa mostra a aula como pendente. Nada de aula
  inventada; transcrições (`modulos/`, fora do Git) **não** são convertidas automaticamente em aulas.
- **“Módulo 4 (NUMI)” do PDF ≠ presumido `m-numi-produto`:** no catálogo ele é o 10º módulo. A equivalência precisa ser
  confirmada pela equipe (teste `integracoes.test.ts` falha se alguém ligar sem revisar).
- Para ligar: cadastrar a aula no catálogo (`npm run catalog -- …`, regras em `docs/CATALOGO.md`) → preencher
  `catalogLessonId` → `npm test` (o teste confere que o ID existe).
- Retorno aula → tarefa: o plano guarda o bloco de origem na sessão (`setReturnPoint`) e reabre ao voltar; nenhum
  parâmetro de URL de retorno (sem open redirect). Atalhos do plano só por `safePlanHref` (lista fechada).

| Referência do plano | Módulo citado no PDF | Ligação |
|---|---|---|
| aula-cadastro-tiktok-shop, aula-vitrine, aula-link-produto, aula-sacar-dinheiro, aula-metricas-importam, aula-metricas-na-pratica | Módulo 9 | pendente |
| aula-comentarios-que-vendem | Módulo 8 | pendente |
| modulo-4-numi | Módulo 4 | pendente (confirmar equivalência) |
| aula-multiplicacao, aula-violacao, tutorial-postiq | — | pendente (aula/material ainda não existe) |

## 2. Mídia privada

- Vídeos pagos nunca em `public/` (teste varre `public/`; só `public/media-local/` da demo local, ignorado).
- **`.vercelignore` novo**: `/modulos/`, `/Modulos/`, `/produtos/`, `/public/media-local/`, `.env*` não sobem nem num
  deploy pela CLI a partir desta pasta (teste confere que cobre o mesmo que o `.gitignore`).
- Vídeos Virais: bucket privado `videos-virais`, URL assinada por ID, reautorizada (já existia).
- **Vídeos do primeiro acesso (A5):** agora aceitam `provider: "privado"` (bucket + caminho seguro). O servidor gera URL
  assinada de 1 h só para quem passou pelo portão (`resolveFirstAccessVideos`); falha → a tela diz que não carregou.
  Hoje os dois vídeos estão SEM mídia (`source: null`) e a regra de conclusão está “a validar”.

## 3. Prints (B02–B30)

- Inventário: **39 prints necessários, 0 entregues** (`printInventory()`; chave = ID estável da tarefa/referência).
  Manifesto `src/content/scale-prints.json`, arquivos em `public/jornada/scale/<BLOCO>/<ID>.webp`, status de aprovação,
  data da captura e versão do app. Sem print, a tarefa mostra a pendência (nunca tela desenhada).

## 4. PostIQ

- `src/config/postiq.ts`: `url: null` → sem botão. Para ativar: URL https oficial + `approvedBy` + `approvedAt`
  (teste). Nenhuma integração: o app não envia dados nem publica.

## 5. Nina (Assistente MVF)

- Guias do app revisados: `app-inicio` e `app-navegacao` foram marcados porque o layout/Início mudaram; o texto continua
  verdadeiro para as alunas (com o portão desligado nada muda) → `npm run nina -- docs-stamp`.
- As telas do MVF SCALE **não** entram nos guias enquanto não estiverem ativas para alunas (a Nina não pode descrever
  o que a aluna não vê). Ao ativar: guia novo + `docs-stamp` + prévia `npm run support-kb -- preview`.
- Atualização da base real (`support-kb push --execute`) **não** foi executada (exige autorização).

## 6. Pendências

Aulas oficiais (e equivalência do Módulo 4), mídia e regra dos vídeos do primeiro acesso (A5), 39 prints, link
PostIQ, guia da Nina para as telas SCALE no momento da ativação.
