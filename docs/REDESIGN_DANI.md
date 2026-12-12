# Redesign da Dani — controle da implementação (6 etapas)

Fonte de verdade: `MVF_REDESIGN_DANI/` (100 arquivos conferidos pelo `SHA256SUMS.txt`; nunca editar; fora do deploy).
Execução por etapas: `MVF_REDESIGN_DANI/COMO_EXECUTAR.md`. Decisões: D184 em diante (`docs/DECISOES.md`).

| Etapa | Escopo | Estado |
|---|---|---|
| 01 | Fundação escura, tokens, tipografia, componentes base, cinco abas | **feita** (D184) |
| 02 | Quiz, “Montando o plano”, três vídeos, apresentação | **feita** (D185), com pendências abaixo |
| 03 | Motor (4 caminhos, 10 perfis) e mapa | **feita** (D186) |
| 04 | Molde do card e catálogo dos 39 cards | **feita** (D187) |
| 05 | Anexo A, persistência, metas, Mudei de fase | **feita** (D188), com pendências abaixo |
| 06 | Validação integral e preparação da publicação | **feita** (D189); publicação não executada |

## Cobertura conferida (etapa 01)

- **39 cards** no catálogo (§11): V1, V2, V3, PRES, B01–B07, B09–B16, B18, B19, B21–B24, B26, B28, B29, B31–B33,
  B35–B42 (não existem B08, B17, B20, B25, B27, B30, B34 como card; B17, B27 e B30 só aparecem na tabela 12.1).
- **Imagens**: coleção `IMG` com 86 chaves + `PRINTS` com 2 (`proton`, `wind`) = os 88 JPEG de `assets/`, mesmos nomes.
- **Matriz dos 10 perfis**: `plano-por-perfil.html` é idêntica à tabela 9.2 (35 linhas × 10 perfis, nenhuma divergência).
  Os outros 4 cards (B14, B15, B21, B22) entram pelas variações da §9.3.
- **Anexo A** (A.1–A.13) lido; A.1 é a lista do que persistir por aluna.

## Pontos a levar à Dani (não decididos aqui)

- As listas da §9.4 não reproduzem sozinhas a tabela 9.2 (ex.: B13 fora do perfil 8; B11 fora do perfil 7; B02/B03
  dependem da conta). A especificação manda reproduzir a 9.2; a etapa 03 listará as regras usadas para confirmação.
- V1 “Como o curso funciona · Módulo 1” (§12.1) não existe no bucket de aulas (R2). V2 (“Tribo das Senhoras”) e
  V3 (“Decisão para se tornar uma senhora”) existem. Sem vídeo real o V1 fica pendente (nunca timer simulando vídeo).
- Pendências da §13, mantidas: canal da apresentação (PRES), link de parceira NUMI, PostIQ, prazo da amostra (B28),
  print do Kalodata (B13), lembrete semanal/meta no backend, atualização automática de fase, textos sugeridos não
  confirmados (B12, B18, B24, aulas de edição).
- Estúdio IA (B22): a aba existe no app; o botão do card levará a ela (§13 diz que no protótipo não leva a lugar nenhum).

## Diferenças entre a triagem SCALE atual e o quiz da Dani (sem conversão)

| Quiz novo | Triagem atual | Relação |
|---|---|---|
| Q1 nome, Q2 Brasil, Q3 WhatsApp, Q6 objetivo | `nome`, `mora_brasil`, `whatsapp`, `objetivo` | mesmo significado |
| Q4 ocupação, Q5 renda | `ocupacao`, `renda` | mesmo significado, textos de opção diferentes |
| Q15 produtos em casa (+ “Quais produtos?”) | `produtos_em_casa` | mesmo significado; campo extra novo |
| Q17 categorias, Q18 horas, Q19 dia, Q20 trava, Q22 comissão | `categorias`, `horas_semana`, `dia_producao`, `trava`, `comissao` | mesmo sentido, textos/condições diferentes |
| Q7 conta + Q8 seguidores (2 faixas) | `seguidores` (4 faixas, com “Sem perfil”) | **diferente** |
| Q9 Shop ativo, Q10 tentando vender | `conta_afiliada`, `publica` | **diferente** |
| Q11 aparecer | `perfil_modo` (“100% com IA”) | **diferente** |
| Q13 vitrine (2 opções) | `vitrine` (3 opções) | **diferente** |
| Q21 meta (3 metas) | `meta_30_dias` (4 metas) | **diferente** |
| — | `conta_creator`, `criterios`, `comprar_amostra` | sem equivalente |

Regra: respostas antigas ficam intactas como histórico; nada é convertido por número de pergunta nem por texto
parecido; aluna antiga não é migrada automaticamente (decisão do operador, como na D174/A7).

## Persistência e integração planejadas (etapas 02–05)

- Registro próprio e versionado do plano da Dani (respostas Q1–Q22 com data de cada atualização; feito, “fazer depois”,
  checklists, passos, valores digitados do Anexo A.1; “Cheguei a 1.000”), no padrão já usado pelo SCALE: tabelas com
  RLS e sem política, funções definer só para o servidor, revisão otimista, hora do servidor. Migration nova, só local.
- O plano é sempre calculado no servidor pelo motor puro a partir das respostas (nunca aceito do navegador).
- Q3–Q6 e Q22 só para a equipe (mesmo tratamento das perguntas 3–6 de hoje); nunca entram no motor.
- Vídeos de boas-vindas: término real do `<video>` (aulas do R2 com URL assinada); sem vídeo, pendência visível.
- Apresentação (PRES): sem canal definido, não publica nem diz “publicada”.
- Entrada (aluna nova × antiga) só por decisão registrada, reaproveitando o portão de entrada existente.

## Etapa 02 — o que existe (D185)

- Rota `/jornada` (tela cheia): quiz → “Montando seu plano” → Vídeo 1/2/3 → “Se apresente para as senhoras 💗”.
  Puro em `src/lib/jornada-dani/` (`quiz.ts`, `geracao.ts`, `boas-vindas.ts`, `registro.ts`, `db-store.ts`); telas em
  `src/components/jornada-dani/`; Actions em `src/app/(app)/jornada/actions.ts`; vídeos/canal em `src/config/jornada-dani.ts`.
- Testes: `src/lib/jornada-dani/jornada-dani.test.ts` (compara com o código do protótipo) e
  `supabase/tests/jornada-dani.test.ts` (migration + RLS + gravação em Postgres real/PGlite).
- Migration `20261213120000_jornada_dani.sql`: PROPOSTA local, não aplicada.

### Como testar localmente (memória do desenvolvimento; nada é gravado)

`MVF_DEMO_MODE=true npm run dev` → `http://localhost:3000/jornada`. Para tocar V2/V3 de verdade na demo: credencial de
LEITURA do R2 no ambiente + `MVF_AULAS_DEMO_REAIS=true`. Prévia sem marcar nada: `?passo=video-1|video-2|video-3|apresentacao`;
espera/erro da geração: `?simular=demora|erro`.

### Pendências reais (não decididas aqui)

- **V1** “Como o curso funciona · Módulo 1”: não existe no bucket. A jornada para no Vídeo 1 até o vídeo chegar
  (ligar em `WELCOME_VIDEO_LESSONS` + teste). Logo, a jornada real ainda NÃO pode ser concluída.
- **Canal da apresentação (PRES)**: não definido (§5/§13). Sem ele nada é publicado nem “Apresentação publicada 🎉”.
- **Aceite de uso de dados** (“antes de entrar”, notas do protótipo): a Dani não desenhou a tela; o aviso v5 segue pendente
  de aprovação (`PRIVACY_NOTICE`). Definir onde fica antes de ligar o modo persistido.
- **Ligar o modo persistido**: aplicar a migration (portão do operador), `MVF_AULAS_MODE` liberado para os vídeos, e
  atualizar `DATA_INVENTORY` em `legal.ts` (Q22 do time comercial, rascunho da apresentação, vídeos obrigatórios).
- **Gestão**: leitura das respostas novas pela equipe (Q3–Q6/Q22 só `students:sensitive`) ainda não existe.
- **Entrada das alunas**: `/jornada` não substitui `/primeiro-acesso` nem a porta de entrada; troca só com o mapa (etapa 03) e decisão.
- Diferenças visuais intencionais em relação ao protótipo: rótulo do topo na memória do dev; “Vídeo ainda não
  disponível” no V1; aviso do canal abaixo do botão “Publicar”; vídeo real dentro do quadro do player; contorno de foco
  no campo da apresentação (o protótipo usa o padrão do navegador).

## Etapa 03 — motor, quatro caminhos e mapa (D186)

- Motor puro `src/lib/jornada-dani/motor.ts` (cópia de `blocks()`, `PLANO`, `nextStep`, `METAS`, `STAGES`), perfis de
  prova `perfis.ts` (respostas que definem cada perfil da §9.1), progresso em `registro.ts`, persistência em
  `db-store.ts` + migration `20261214120000_jornada_dani_progresso.sql` (PROPOSTA local).
- Mapa: `src/components/jornada-dani/map-screen.tsx`, rota `/jornada/plano` (`src/app/(app)/jornada/plano/page.tsx`).
- Testes: `src/lib/jornada-dani/motor.test.ts` (tabela 9.2 + `plano-por-perfil.html` + `blocks()` original em sandbox),
  `supabase/tests/jornada-dani.test.ts` (progresso no banco), `src/lib/navigation/destinations.test.ts` (abas no mapa).

### Regras usadas para reproduzir a tabela 9.2

1. Caminho: `caminho(respostas, cheguei1000)` (§9.1): sem conta ou < 1.000 → 1 (com “Cheguei a 1.000” → 2); Shop não
   ativo → 2; Shop ativo → 3; com vitrine e Q10 = Postei e não vendi / Já vendi → 4.
2. Lista do caminho (§9.4) + acréscimos: (a) “Cheguei a 1.000” põe B02–B06, B07, B37 na frente; (b) Q9 = Pedi e não fui
   aprovada acrescenta B02, B04, B05, B06, B07, B37, B39, B09; (c) Q9 = Ainda não (com conta) acrescenta B03.
3. Sempre: V1, V2, V3, PRES. Q2 = Não: B01. Os demais só entram se estiverem na lista E passarem a condição:
   B02 sem conta ou não aprovada (senão B03); B10 só não aprovada; B11 fora do caminho 3 ou Q13 ≠ Sim; B32 fora do
   caminho 3 ou Q13 = Sim; B14 Q15 = Sim; B15 e B22 só “Não quero aparecer”; B19 nunca com “Não quero aparecer”.
4. Fase = a da lista; ordem = fase e, dentro dela, a 1ª posição na lista (V1, V2, V3, PRES, B01 nessa ordem).
5. B16: “Compre o seu produto 📦” abaixo de 1.000 (sem “Cheguei a 1.000”), senão “Comprar ou pedir amostra 📦”.
   B29 “Importante para você” quando Q10 = Postei e não vendi.
6. Próxima etapa: primeiro card não feito que não esteja adiado, não seja meta longa (B07/B37), nem opcional, nem o B12
   antes do Shop liberado; se não houver, o primeiro não feito; sem nenhum, “Você concluiu o plano 🎉”.
   Anel = feitos / total do plano. Fase atual = a da próxima etapa (sem próxima, a 9). Fase sem card some.

### Divergências para a Dani (o app segue o protótipo; nada foi decidido aqui)

- **Perfil 8 × B13**: a tabela 9.2 (e a §11) tiram “Escolha o produto campeão” do perfil 8; a lista do caminho 4 do
  protótipo inclui o B13 sem condição. A própria matriz põe esse ponto em “Para você decidir”.
- **Ordem na fase TikTok Shop**: tabela = B39, B09, B10, B31, B35; protótipo = B09, B10, B39, B31 (perfis 1–3),
  B09, B10, B31, B39 (perfil 5) e B35, B31 (perfis 6–10).
- **Ordem na fase Produto**: tabela = B11, B32, B33, B13…; protótipo = B13 primeiro (perfis 4–7, 9, 10).
- **“Cheguei a 1.000”**: a §6 diz que B02–B06 e B37 entram já concluídos; o protótipo marca só o B07.
- **B29 “Importante para você”**: a §6 fala da trava (Q20); o protótipo usa a Q10.
- **Borda da “Revisão de métricas da semana”**: cor do protótipo fora do `design-escuro.css`; usado `--brand` (D184).

### Como ver cada um dos dez planos (memória do desenvolvimento; nada é gravado)

`MVF_DEMO_MODE=true npm run dev` → `http://localhost:3000/jornada/plano` (índice) ou direto
`http://localhost:3000/jornada/plano?perfil=N&q11=sim|nao` (N = 1…10). Opcionais: `q2=nao` (fora do Brasil → B01),
`q15=sim` (produtos em casa → B14), `k1=1` (depois de “Cheguei a 1.000”), `feitos=B04,B05` e `depois=B06` (estados).
V1–V3 e PRES nunca aparecem como feitos na prévia. Na conta real, o mapa só abre depois dos 3 vídeos + apresentação.

### Pendências reais da etapa 03

- ~~Card individual (molde, passos, checklist, “Já fiz”/“Fazer depois”) = etapa 04~~ (feito, D187); “Mudei de fase” e
  “Mudar minha meta” = etapa 05. Os contratos existem (`concluir`, `fazer-depois`, `planDiff`, `PHASE_QUESTION_IDS`, `goalOptions`,
  `currentGoal`), mas a tela mostra “Em breve” e não simula nada.
- “Lembrete semanal” da Revisão de métricas (§6/§13): precisa de regra no backend; hoje segue o protótipo (feito = “Feita”).
- A jornada real continua sem poder ser concluída (V1 sem vídeo e canal da apresentação não definido) → o mapa real
  só fica acessível quando essas duas pendências da etapa 02 forem resolvidas e as migrations forem aplicadas.
- `DATA_INVENTORY` em `legal.ts`: incluir o progresso do novo plano quando o modo persistido for ligado.


## Etapa 04 — catálogo integral dos 39 cards (D187)

- Catálogo GERADO do protótipo: `src/content/dani-cards.json` (`npm run dani-cards`; `npm run dani-cards -- check`
  só confere). Gerador `src/lib/jornada-dani/cards-build.ts` + sandbox `prototipo-sandbox.ts` (só CLI/testes).
  Nunca editar o JSON à mão: mudou o protótipo da Dani → rodar o gerador (o teste falha se divergir).
- Leitura pura `src/lib/jornada-dani/cards.ts` (eixos de variação, sentinelas, `prepareHtml`, rótulos de navegação);
  molde `card-render.ts` (= `renderCard` do protótipo); servidor `cards-data.ts` (server-only: entrega à aluna só a
  versão das respostas dela). Tela: `src/components/jornada-dani/card-screen.tsx` dentro de `map-screen.tsx`.
- Prints: `public/jornada-dani/{chave}.jpg` = os 88 arquivos de `MVF_REDESIGN_DANI/assets/` (cópia byte a byte).
- Aulas: `CARD_LESSON_IDS` em `src/config/jornada-dani.ts` (título idêntico; há teste com o catálogo oficial e o
  manifesto do R2). Link `/aulas/{id}?voltar=/jornada/plano#{card}` → “Voltar à tarefa do plano” reabre o card.
- Testes: `src/lib/jornada-dani/cards.test.ts`.

### Os 39 cards (IDs originais, com lacunas)

V1 V2 V3 PRES · B01 B02 B03 B04 B05 B06 · B07 B37 · B09 B10 B31 B35 B39 · B11 B13 B14 B15 B16 B18 B32 B33 ·
B12 B19 B21 B22 B28 B40 B41 · B29 · B23 B24 B36 · B26 · B38 B42 (não existem B08, B17, B20, B25, B27, B30, B34).

### Variações (todas vindas do protótipo)

| Card | Muda com | O que muda |
|---|---|---|
| B03 | Q11 | conferência “Parece uma pessoa real” para quem não aparece |
| B04 | Q11 | passo a passo da foto gerada no Gemini (não aparece) × foto própria |
| B05 | Q11 · nome | “nome da personagem” × “seu nome”; sugestões de @ com nome/sobrenome |
| B09 | Shop liberado | botão “Ganhar comissões antes dos 1.000 seguidores” só sem Shop |
| B13 | Q17 | “Você marcou: …” com as categorias dela |
| B14 | “o que tem em casa” | “Você escreveu: …” |
| B16 | < 1.000 seguidores | “Compre o seu produto 📦” (só comprar) × “Comprar ou pedir amostra 📦” |
| B18, B21 | Shop liberado | Linkshare × vitrine; chamada para ação |
| B19 | caminho | tarefa extra de aquecimento (caminhos 1–3); chamada para ação (caminho 1) |
| B23 | Q19 | dia de gravação |
| B26 | meta | “Sua meta: …” e as 4 semanas do roteiro |
| B41 | Q18 | “Você marcou … por semana para produzir.” |
| B12 | Shop liberado | aviso do carrinho laranja (§7.3) só sem Shop |

### Componentes que aguardavam a etapa 05 (hoje funcionam — ver “Etapa 05”)

B03 Sim/Não, “Está certo/Ajustar” e passo a passo das perguntas (A.2) · B05 sobrenome e escolha do @ (A.3) · B06 10
bios, edição e “Copiar minha bio” (A.4) · B07 item “Consegui alcançar meus 1.000 seguidores…” liberando o Shop (A.9;
o botão “Cheguei a 1.000” do mapa já funciona) · B13/B15/B32/B33 calculadora (A.5) · B18 aluna/mentorada (A.10; o
código exibido é o padrão do protótipo, ALUNA20; “Copiar código” funciona) · B26 “Mudar minha meta” e semanas (A.7) ·
B29 diagnóstico (A.6) · B35 “Já sei” · B37 diário (A.8) · B41 “Quantos vídeos por dia?” (A.11; as partes recolhíveis e a
tabela já funcionam) · persistência de passos, checklist e valores (A.1) · “Mudei de fase”.

### Divergências e pendências para a Dani (nada decidido aqui)

- §11 “Variações de tela quando Q11 = Não quero aparecer”: as transcrições do B04 e do B05 mostram a versão de quem
  aparece (é o que a tela de revisão `allBlocks` do protótipo desenha, com respostas fixas). O `blocks()` do protótipo
  e a §9.3 dão a versão da foto feita com IA e do “nome da personagem”: o app segue o protótipo/§9.3.
- A.11 diz “nenhum marcado por padrão” no seletor do B41; o protótipo abre com “2” marcado (`state.chk.mult ?? 1`).
  Estado inicial do protótipo reproduzido; na etapa 05 o app seguiu o protótipo (divergência `b41-selecao-inicial`).
- Legendas de print com aspas (B07) quebram o atributo `alt` no protótipo; no app o `alt` é escapado (visual igual).
- PostIQ (B15, B22): link e botão a receber da equipe (§13) — botão desabilitado com aviso.
- Link de parceira NUMI (Kiwify, §13): continua sem URL; “Ver como pegar meu link de parceira” abre a aula oficial.
- 21 aulas sem título idêntico no catálogo oficial (ficam “Em breve”): Como o curso funciona; Como acessar a comunidade
  de avisos MVF; A técnica do aquecimento (catálogo: “…: o plano de 48h”); Critérios para escolher seu produto;
  Amostras reembolsáveis e gratuita (catálogo: “gratuitas”); Seu desconto exclusivo; Materiais para parceiras NUMI; as 7
  da PostIQ; Google Flow: criando uma imagem e vídeo POV; Google Flow: criando vídeo POV (catálogo sem “Google Flow:”);
  Como planejar uma semana de conteúdo em um dia (catálogo: “… na prática”); Quais métricas importam e por quê
  (catálogo com “?”); “Quais métricas importam · Como ver suas métricas na prática” (B36, rótulo combinado); Edição de
  vídeo no TikTok; Edição de vídeo no CapCut. Vincular = confirmação da equipe + `CARD_LESSON_IDS` + teste.
- Textos ainda não confirmados pela Dani (§13): check do B12, do B18, segundo check do B24, nomes das aulas de edição —
  reproduzidos como estão.

### Como ver todos os cards (memória do desenvolvimento; nada é gravado)

`MVF_DEMO_MODE=true npm run dev` → `http://localhost:3000/jornada/plano` → seção “Os 39 cards”: cada link abre uma
versão do card com um perfil em que ela aparece (quer/não quer aparecer, < 1.000 / ≥ 1.000, fora do Brasil, produtos
em casa, depois de “Cheguei a 1.000”). Direto: `/jornada/plano?perfil=N&q11=sim|nao&card=B13` (opcionais `q2=nao`,
`q15=sim`, `k1=1`). Na prévia, V1–V3 e PRES nunca ficam feitos e nada é publicado.

## Etapa 05 — ferramentas do Anexo A, persistência, metas e “Mudei de fase” (D188)

Tudo é cópia do JavaScript do protótipo: os testes (`src/lib/jornada-dani/ferramentas.test.ts`) rodam o
`prototipo-plano-mvf.html` ORIGINAL numa sandbox, disparam os ouvintes reais de `click`/`input` e comparam
estado, conclusão automática, “Cheguei a 1.000”, toast e HTML com o app. Sem IA, sem regra nova.

| Anexo | Ferramenta | No app |
|---|---|---|
| A.1 | Guardar tudo por aluna | `dani_journeys.tools` (checklists, passos, respostas, valores, @, bio, diário, meta, semanas) + `progress` (feito, depois, automático, histórico). Conta real: Supabase é a fonte; prévia: memória |
| A.2 | B03 conferir a conta | Sim/Não com passo a passo; “Está certo/Ajustar” concluem B04/B05/B06 à parte (`progress.auto`); “Ajustar” volta a pendente só o automático |
| A.3 | B05 nome e @ | sobrenome + 8 sugestões; escolher mostra “@… escolhido” |
| A.4 | B06 bio | 10 modelos; escolher preenche; edição livre (até 500 caracteres); “Copiar minha bio” |
| A.5 | Calculadora (B13/B15/B32/B33) | CTR / conversão de vídeo / conversão de carrinho com os mesmos limites e veredito do `paintCalc`; vazio = sem veredito |
| A.6 | B29 diagnóstico | a mesma árvore de diagnóstico |
| A.7 | B26 meta e semanas | 4 semanas do `ROTEIRO`; “Mudar minha meta” zera SÓ as 4 semanas (histórico “mudou-meta”) |
| A.8 | B37 diário | 30 dias × ações, “dia feito” e seguidores |
| A.9 | B07 / Cheguei a 1.000 | item 0 do checklist liga/desliga o “Cheguei a 1.000” (toast “🎉 Vitrine liberada no seu plano”); botão do mapa grava no servidor |
| A.10 | B18 cupom | versão de aluna (ALUNA20) + aviso “Em breve” sobre identificar mentorada |
| A.11 | B41 vídeos por dia | seletor (abre com “2”, como o protótipo) e totais por semana |
| A.12 | Botões-link | já da etapa 04 |
| A.13 | B35 “Já sei” | marcações guardadas |
| §8 | Mudei de fase | perguntas da situação já marcadas; “Recalcular meu plano” refaz o plano pelo motor da etapa 03 (servidor); tela “Plano recalculado ✅” com “Entraram/Saíram”; “Ver meu plano”; “Cancelar” não muda nada; nenhum feito é apagado e card que volta recupera o progresso |

B36 (“Revisão de métricas da semana”) guarda passos e checklist como os outros cards; o recomeço semanal continua
pendente (regra do lembrete não definida).

### Segurança e gravação

- Navegador manda só a INTENÇÃO (`{type:'ferramenta', action}` / `{type:'mudei-de-fase', answers}`), validada por
  `parseToolAction`/`parseClientCommand` (chave da lista, índice dentro do limite do card da aluna, texto com tamanho
  máximo). O servidor reconfere sessão, acesso ativo, portão SCALE, boas-vindas concluídas, aplica o redutor e grava com
  revisão otimista. Texto é compare-and-set (`prev`): gravação de outro aparelho não é sobrescrita (“Este campo foi
  alterado em outro aparelho…”).
- Fila serial no cliente; tela otimista = estado confirmado + ações na fila (mesmo redutor); recusa volta ao estado do
  servidor. `data-mvf-unsaved` enquanto houver algo na fila (protege contra atualização do app).
- Banco (`20261215120000_jornada_dani_ferramentas.sql`, PROPOSTA local): coluna `tools` (objeto, < 128 KB), versão 3,
  `dani_save` com `p_tools`; plano só muda com `generation.fases` + 1; feitos e vídeos assistidos continuam travados;
  Q3–Q6/Q22 continuam em `dani_team_answers`. Só `service_role`.
- Assistir aula nunca conclui tarefa; V1–V3/PRES continuam só por término real/publicação.

### Divergências da etapa 05 (o app segue o protótipo; `DIVERGENCIAS_FERRAMENTAS`, há teste)

`b03-respostas-nao` (textos do “Não” no A.2 que o protótipo não mostra) · `b03-desmarcar-ja-fiz` (o protótipo apagaria
“Já fiz”; o app preserva) · `b07-checklist` (item liga o Shop, não conclui o B07) · `fase-cheguei-1000` (o protótipo
desliga o “Cheguei a 1.000” depois de calcular; o app mantém — Dani confirma) · `fase-cancelar` (o protótipo já grava
cada toque) · `fase-respostas-ocultas` (o app usa só respostas visíveis) · `b26-meta-q21` (meta à parte da Q21) ·
`b41-selecao-inicial` (“2” marcado) · `b18-mentorada` (sem fonte de mentoradas).

### Pendências para a Dani (continuam abertas)

Vídeo V1 · canal da apresentação na Tribo · 21 aulas sem título idêntico · link de parceira NUMI · link da PostIQ ·
prazo das amostras · print do Kalodata · regra do lembrete/recomeço semanal (B36) · textos não confirmados (§13) ·
identificação de mentorada (B18) · divergências acima e das etapas 03/04 · aprovação do aviso de privacidade.

### Como testar cada ferramenta (memória do desenvolvimento; nada é gravado)

`MVF_DEMO_MODE=true npm run dev` → `http://localhost:3000/jornada/plano?perfil=N&q11=sim|nao&card=ID`:
B03 (`perfil=2`), B05, B06, B13/B15/B32/B33 (calculadora), B18, B26 (“Mudar minha meta”), B29, B35, B37, B41, B07
(`perfil=2`, item 0 do checklist). “Mudei de fase” e “Cheguei a 1.000”: botões do mapa `?perfil=N&q11=sim`. A prévia usa
o MESMO redutor da conta real; recarregar volta ao início. Conta real: só com as migrations da jornada aplicadas
(propostas locais) e o portão SCALE; testes de banco em `supabase/tests/jornada-dani.test.ts` (PGlite).

## Etapa 06 — validação integral e preparação da publicação (D189)

Documentos desta etapa: `docs/REDESIGN_DANI_PENDENCIAS_FINAIS.md` (todas as pendências, grupos A–D, e as 21 aulas),
`docs/REDESIGN_DANI_PUBLICACAO.md` (migrations, variáveis, ordem, rollback, checklist de produção),
`docs/PRIVACIDADE_JORNADA_DANI.md` (inventário técnico, acessos da equipe, proposta de aviso para revisão).

### Correções desta etapa (só problemas concretos)

- **Privacidade (falha de liberação):** o aviso v5 descreve a triagem SCALE, não o quiz da Dani; se fosse aprovado, o
  modo `lancamento` passaria a gravar a jornada nova sem aviso próprio e sem a tela de aceite que a Dani pede (§2). Agora
  `getDaniContext` exige `DANI_PRIVACY_NOTICE` aprovado no `lancamento` (`liberacao.ts`, teste; preflight avisa).
- **Gestão sem a jornada nova:** a equipe não via respostas, plano, progresso nem as respostas comerciais (Q3–Q6/Q22) do
  quiz da Dani. Agora `dani_admin_detail` (migration `20261216120000`, PROPOSTA local) + cartão “Jornada da Dani (nova)”
  no detalhe da aluna, separado do “Plano MVF SCALE” anterior; comerciais só admin, com pedido explícito; tudo auditado.
- **Gestão (Cache Components):** 8 telas liam sessão/URL fora de `<Suspense>` (erros no console do dev); agora atrás de
  `<Suspense>` como manda o CLAUDE.md.
- **Estúdio IA → Roteiros (375/390 px):** nomes longos de produto estouravam a largura da tela; os botões quebram linha.
- **Verificação somente leitura nova:** `supabase/checks/jornada_dani_estado_somente_leitura.sql` (D182 + jornada),
  testada antes, no meio e depois das migrations.
- **Nina:** 7 guias da jornada nova em rascunho, separados (`aplicativo-dani.rascunho.json`), só com frases literais da
  especificação (teste), não carregados por nenhum código (teste).

### Matriz de conformidade (comprovado = teste automatizado e/ou navegador local; não produção)

| Item | Situação | Evidência |
|---|---|---|
| §1 Design escuro único (cores, fonte, componentes) | comprovado | tokens = `design-escuro.css` (teste); todas as 46 rotas × 4 larguras com sistema em modo CLARO → fundo `#150a0e`, `color-scheme: dark` |
| §1 Sem tema claro/alternador/`prefers-color-scheme` | comprovado | teste de design + varredura |
| Cinco abas (D184) | comprovado | Início/Plano/Aulas/Estúdio IA/Perfil em todas as telas internas (o chat da Nina esconde o menu, como antes) |
| §2 Fluxo quiz → geração → boas-vindas → apresentação → mapa → card | comprovado até a apresentação; **pendente** depois dela na conta real | V1 (A1) e canal (A2) impedem concluir as boas-vindas por desenho; mapa e cards comprovados na prévia local |
| §2 Aceite de uso de dados antes de entrar | **pendente** | tela não desenhada (A3); trava no servidor |
| §3 Quiz (perguntas, condições, voltar, telefone, toasts) | comprovado | 7 caminhos no navegador; testes contra o protótipo |
| §4 Montando o plano (6 s, 95%, erro/“Tentar de novo”) | comprovado | navegador + testes; 100% só com o servidor |
| §5 Boas-vindas (3 vídeos, término real, sem “Pular”) | comprovado; V1 **pendente** | V2/V3 do R2; V1 “Vídeo ainda não disponível” |
| §5 Apresentação | comprovado (rascunho); publicação **pendente** | nunca “publicada” sem canal |
| §6 Mapa (10 fases, estados, próxima etapa, %, metas) | comprovado; lembrete semanal **pendente** | testes do motor + navegador |
| §7 Card (molde único) | comprovado | HTML = `renderCard` original em > 5 mil telas |
| §8 Mudei de fase | comprovado; `fase-cheguei-1000` **divergência** | testes + banco + navegador |
| §9 Regras do plano (10 perfis × Q11 = 20, 4 caminhos, condições Q2/Q15/meta/1.000) | comprovado; 5 **divergências** registradas | motor ORIGINAL em sandbox × tabela 9.2 |
| §10 Roteiro de 30 dias e metas | comprovado; `b26-meta-q21` **divergência** | testes |
| §11 39 cards e variações | comprovado | catálogo gerado = `blocks()` (5.184 combinações); 88 imagens idênticas; 156 telas no navegador, 663 imagens |
| §12.1 Aulas por card | 23 comprovadas; 21 **pendentes** | `REDESIGN_DANI_PENDENCIAS_FINAIS.md` A4 |
| §12.2/12.3/12.4 Seletor, diário, avisos | comprovado | ferramentas × ouvintes originais |
| §13 Pendências | **pendentes** (todas listadas) | A1–A13 |
| §14 Código de referência | comprovado | sandbox executa o código original |
| Anexo A.1–A.13 | comprovado; A.10 mentorada **pendente** | > 2 mil ações × protótipo; 20 testes de banco |
| Persistência, revisão otimista, concorrência, isolamento, acesso revogado | comprovado (Postgres local) | `supabase/tests/jornada-dani.test.ts` |
| Gestão, auditoria, comerciais separadas | comprovado (Postgres local) | idem + `gestao.test.ts` |
| Regressão: login, Kiwify, acesso, R2, Nina, PWA | comprovado localmente; produção **pendente** | suíte completa; código de acesso/Kiwify inalterado |
| iPhone/Android físicos | **pendente** | só emulação no navegador |

### Como validar localmente (Lucas e Dani)

`MVF_DEMO_MODE=true MVF_ADMIN_DEMO=true npm run dev` (já rodando nesta máquina) e abrir:
- `http://localhost:3000/jornada` — quiz → montando → boas-vindas (V2/V3 tocam do R2 com a credencial de leitura local).
- `http://localhost:3000/jornada/plano` — índice dos 10 perfis e dos 39 cards; `?perfil=N&q11=sim|nao` e `&card=ID`.
- Ferramentas: `?perfil=2&q11=sim&card=B03`, `card=B05`, `B06`, `B07`, `B13`, `B15`, `B18`, `B26`, `B29`, `B32`, `B33`,
  `B35`, `B36`, `B37`, `B41`; “Mudei de fase” e “Cheguei a 1.000” no mapa.
- `http://localhost:3000/inicio`, `/aulas`, `/estudio-ia`, `/perfil`, `/marketplace`, `/comunidade`, `/suporte/chat`.
- No celular da mesma rede: `npm run dev:lan` (`docs/GRAVACAO_MOBILE.md`).
Tudo em memória: recarregar recomeça; nada é gravado.
