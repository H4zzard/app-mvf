# Redesign da Dani — pendências finais (etapa 06, D189)

> **Atualização D190 (12/12/2026, finalização para produção).** Resolvidos: sete abas; nomes na Gestão; “Reiniciar
> jornada da Dani” (antes inexistente); tela de ciência do aviso antes do quiz; transição das alunas antigas no portão
> da jornada; 2 vínculos de aula por grafia/pontuação (B29, B16); guias da Nina de navegação/Produtos/Vídeos Virais.
> **Continuam bloqueando a jornada para as alunas**: aprovação do aviso da jornada (`DANI_PRIVACY_NOTICE`) e do aviso v5
> (`PRIVACY_NOTICE`) — só o operador/jurídico; vídeo V1 “Como o curso funciona” (não existe no R2); canal oficial da
> apresentação (`PRESENTATION_CHANNEL`); migration `20261217120000_gestao_nomes_e_reinicio_dani.sql` aplicada no banco.
> Enquanto V1 ou o canal faltarem, a jornada não vira porta de entrada (`daniEntryBlockers`) e a entrada atual continua.

> **Atualização D191 (12/12/2026).** Conferência VISUAL das 88 imagens (cada uma aberta e comparada com legenda,
> círculo, passo e ordem em todos os cards e versões): nenhuma associação errada. Reaproveitados 3 prints da Dani em
> passos sem imagem (B19 e B40 passo 1; B39 passo 6). Aulas: +9 referências ligadas pelo conteúdo e aulas complementares
> por card (ver §D191 no fim). Dúvidas para a Dani (nada foi alterado nos originais):
> - v7 (B31 passo 6, quadro 2): o círculo cobre só “Saldo disponível”; a legenda também cita o histórico de ganhos.
> - v9 (B33 passo 2, quadro 4): a legenda pede “Toque em Últimos 7 dias”, que fica fora do círculo.
> - r4 (B09 passo 3, quadro 3): a tela ainda mostra a identidade não verificada (em inglês); é o passo anterior ao r5.
> - proton / wind (B01 passo 2): prints de VPN de computador (o passo fala do celular); o Windscribe está desfocado e
>   não mostra o Brasil escolhido.
> - s2 (B07 passo 2): mostra rostos e nomes de terceiros sem desfoque (regra 10 do projeto): avaliar troca/desfoque.
> - k1 (B13/B15): mostra o ícone do Kalodata já instalado, não a loja; lv3i: a legenda cita a legenda do vídeo, que não
>   aparece no print (o círculo em “Adicionar link” está certo).

Documento único das pendências depois das seis etapas. **Nada aqui foi decidido em nome da Dani ou da equipe.**
Colunas: **Lançamento geral** = impede abrir a jornada nova para as alunas; **Só afeta** = funcionalidade que fica
limitada (o resto funciona). “Já implementado” = o que existe e está testado localmente (não em produção).

Referências: especificação `MVF_REDESIGN_DANI/PROMPT-PARA-O-CLAUDE-DO-DEV.md` (§13 = pendências da Dani), controle
`docs/REDESIGN_DANI.md`, publicação `docs/REDESIGN_DANI_PUBLICACAO.md`, privacidade `docs/PRIVACIDADE_JORNADA_DANI.md`.

## A. Conteúdos e decisões da Dani

| # | Pendência | O que falta | Onde aparece | A equipe/Dani precisa | Lançamento geral | Só afeta | Já implementado |
|---|---|---|---|---|---|---|---|
| A1 | **Vídeo V1** “Como o curso funciona · Módulo 1” | O vídeo não existe no bucket R2 | Boas-vindas, vídeo 1 (§5, §12.1); card V1 | Enviar o vídeo ao bucket (pela equipe, fora do app) e confirmar o título | **Sim**: sem V1 as boas-vindas não terminam e o mapa real nunca abre | — | Player do R2, término real (sem timer, sem “Pular”), aviso “Vídeo ainda não disponível”; ligar = `WELCOME_VIDEO_LESSONS.V1` + teste |
| A2 | **Canal oficial da apresentação** | Onde publicar (dentro ou fora do app) e como | Último passo das boas-vindas; card PRES (§5 “Para o dev”, §13) | Definir o canal | **Sim**: PRES nunca conclui | — | Rascunho guardado; “Publicar” não publica; aviso “O canal de apresentações ainda não foi definido…” |
| A3 | **Aceite de uso de dados antes de entrar** | Tela do aceite (a Dani não desenhou) | Antes do quiz (§2 notas: “Aceite de uso de dados (LGPD) antes de entrar”) | Desenho/posição da tela + aprovação do texto (ver C3) | **Sim** | — | Trava no servidor: sem `DANI_PRIVACY_NOTICE` aprovado nada grava no `lancamento`; proposta de texto para revisão |
| A4 | **21 referências de aulas** | Vínculo com aula oficial (só título idêntico vincula) | Cards (tabela abaixo) | Confirmar cada vínculo ou o título | Não | Cartão da aula mostra “Em breve” | 23 vínculos ativos com título idêntico + mídia no R2 (teste) |
| A5 | **Link de parceira NUMI (Kiwify)** | URL | B18 (§13) | Informar a URL | Não | B18 | “Ver como pegar meu link de parceira” abre a aula oficial |
| A6 | **Link da PostIQ** | URL e botão aprovados | B15, B22 (§13) | Informar o link (https) | Não | B15/B22 | Botão desabilitado + aviso; `src/config/postiq.ts` |
| A7 | **Prazo oficial das amostras** | Regra oficial do TikTok Shop Brasil | B28 (“14 dias depois que a amostra chega”, §13) | Confirmar ou corrigir o texto | Não (texto reproduzido como está) | B28 | Texto literal da Dani |
| A8 | **Print do Kalodata** | Print limpo (o atual mostra erro vermelho no e-mail) | B13 (§13) | Enviar o print | Não | B13 | Print original (88 imagens idênticas ao protótipo) |
| A9 | **Lembrete semanal e metas no backend** | Regra do reinício semanal da “Revisão de métricas”, persistência da meta no perfil, troca automática de meta ao chegar a 1.000 | Mapa (“📅 Revisão de métricas da semana”), B36, B26 (§6, §13) | Definir as regras | Não | B36/B26 | Revisão marcada como “Feita” como no protótipo; meta e semanas guardadas por aluna (`tools.goal`, `w0–w3`); sem reinício automático |
| A10 | **Atualização automática de fase** | Ler seguidores/vendas do TikTok (§13: “fase futura”) | Mapa | — (futuro) | Não | — | “Mudei de fase” manual, recálculo no servidor |
| A11 | **Textos não confirmados (§13)** | Confirmação | Check do B12 “Publiquei o vídeo com o produto anexado”, do B18 “Sei como ser parceira da NUMI”, 2º check do B24, nomes das aulas de edição (B38) | Confirmar | Não | Esses cards | Reproduzidos literalmente |
| A12 | **Identificação de mentoradas** | Fonte de dados “aluna × mentorada” | B18 (A.10; protótipo: “No app, o sistema identifica sozinho”) | Definir de onde vem a informação | Não | Desconto de mentorada | Versão de aluna (ALUNA20) + “Em breve: o app ainda vai identificar sozinho…” |
| A13 | **Q18 e Q20 não alteram cards** (§13 “Perfis”) | Confirmação | Motor | Confirmar que é intencional | Não | — | Igual ao protótipo |
| A14 | **Divergências documentação × protótipo** | Decisão da Dani (lista abaixo) | Motor, mapa, cards, ferramentas | Confirmar ou corrigir cada uma | Não (o app segue o protótipo), exceto `fase-cheguei-1000`, que a Dani precisa confirmar | — | Registradas em código com teste (`DIVERGENCIAS_DANI`, `DIVERGENCIAS_FERRAMENTAS`) |
| A15 | **Transição das alunas antigas** | Como e quando a jornada nova vira a porta de entrada; o que acontece com quem tem plano antigo/SCALE | Entrada (`OnboardingGate`/`decideEntry`), `/onboarding`, `/primeiro-acesso` | Decisão do operador (apresentar separadamente) | **Sim** para a jornada nova virar a entrada | — | Nada muda para alunas reais; `/jornada` só por endereço, só para o grupo controlado; respostas antigas nunca convertidas |

### A4 — as 21 referências de aulas sem vínculo

| Card | Título pedido pela Dani (§12.1) | Candidato no catálogo oficial | Por que não foi vinculada | Decisão necessária |
|---|---|---|---|---|
| V1 | Como o curso funciona (Módulo 1) | “Como esse módulo funciona” (`l-como-esse-modulo-funciona`) — assunto diferente | Título diferente; é também o vídeo obrigatório V1 (A1) | Enviar o vídeo certo ou indicar a aula |
| PRES | Como acessar a comunidade de avisos MVF (Módulo 2) | “Acesso à comunidade de avisos MVF” (`l-acesso-a-comunidade-de-avisos-mvf`) | Título não idêntico | Confirmar que é a mesma aula |
| B07 | A técnica do aquecimento (Módulo 5) | “A técnica do aquecimento: o plano de 48h” (`l-a-tecnica-do-aquecimento-o-plano-de-48h`) | Título não idêntico | Confirmar |
| B13, B14 | Critérios para escolher seu produto (Módulo 3) | “Critérios para escolher um produto” (`l-criterios-para-escolher-um-produto`) | “seu” × “um” | Confirmar |
| B16 | Amostras reembolsáveis e gratuita (Módulo 9) | “Amostras reembolsáveis e gratuitas” (`l-amostras-reembolsaveis-e-gratuita`) | Plural diferente | Confirmar |
| B18 | Seu desconto exclusivo (Material) | Nenhum | É material, não aula; não existe no catálogo | Enviar o material |
| B18 | Materiais para parceiras NUMI (Material) | Nenhum equivalente (“Regras para ser parceira NUMI” é outro assunto) | É material, não aula | Enviar o material |
| B22 | PostIQ: cadastro, plano e configurações | `l-postiq-…` (D193) | Resolvido: vídeo em `Sistema MVF/` | — |
| B22 | PostIQ: como adicionar créditos avulsos | `l-postiq-…` (D193) | Resolvido: vídeo em `Sistema MVF/` | — |
| B22 | PostIQ: vídeo IA UGC com produto na mão | `l-postiq-…` (D193) | Resolvido: vídeo em `Sistema MVF/` | — |
| B22 | PostIQ: vídeo IA UGC vestindo o produto | `l-postiq-…` (D193) | Resolvido: vídeo em `Sistema MVF/` | — |
| B22 | PostIQ: vídeo IA UGC sem produto nenhum (B-roll) | `l-postiq-…` (D193) | Resolvido: vídeo em `Sistema MVF/` | — |
| B22 | PostIQ: vídeo IA UGC com produto na mesa | `l-postiq-…` (D193) | Resolvido: vídeo em `Sistema MVF/` | — |
| B22 | PostIQ: histórico e download de vídeos antigos | `l-postiq-…` (D193) | Resolvido: vídeo em `Sistema MVF/` | — |
| B22 | Google Flow: criando uma imagem e vídeo POV | “Criando uma imagem e vídeo POV” (`l-criando-uma-imagem-e-video-pov`) | Catálogo sem “Google Flow:” | Confirmar |
| B22 | Google Flow: criando vídeo POV | “Criando vídeo POV” (`l-criando-video-pov`) | idem | Confirmar |
| B41 | Como planejar uma semana de conteúdo em um dia (Módulo 6) | “Como planejar uma semana de conteúdo em um dia na prática” (`l-como-planejar-uma-semana-de-conteudo-em-um-dia-na-pratica`) | Título não idêntico | Confirmar |
| B29 | Quais métricas importam e por quê (Módulo 9) | “Quais métricas importam e por quê?” (`l-quais-metricas-importar-e-por-que`) | Só o “?” | Confirmar |
| B36 | Quais métricas importam · Como ver suas métricas na prática | “Quais métricas importam e por quê?” + “Como ver suas métricas na prática” (esta já vinculada em outros cards) | Rótulo combina duas aulas | Dizer se são as duas aulas |
| B38 | Edição de vídeo no TikTok | “Como editar vídeo direto no TikTok” (`l-como-editar-video-direto-no-tiktok`) | Título diferente (e nome não confirmado, A11) | Confirmar |
| B38 | Edição de vídeo no CapCut | “Como editar no CapCut” (`l-como-editar-no-capcut`) | Título diferente (A11) | Confirmar |

Vincular = confirmação da equipe + entrada em `CARD_LESSON_IDS` (`src/config/jornada-dani.ts`) + teste. O bucket R2
não foi tocado.

### A14 — divergências registradas (o app segue o protótipo; a Dani decide)

- **Motor/mapa (etapa 03, `DIVERGENCIAS_DANI`)**: `perfil-8-b13` (tabela tira o B13 do perfil 8, o protótipo inclui);
  `ordem-tiktok-shop` (ordem B39/B09/B10/B31/B35); `ordem-produto` (B13 antes de B11/B32/B33); `cheguei-1000-feitos` (§6
  diz B02–B06/B37 já concluídos, o protótipo marca só o B07); `b29-importante` (§6 fala da Q20, o protótipo usa a Q10).
  Visual: borda da “Revisão de métricas da semana” usa `--brand` (a cor do protótipo não existe no `design-escuro.css`).
- **Cards (etapa 04)**: B04/B05 na transcrição da §11 com a versão de quem aparece × `blocks()`/§9.3 (vale o protótipo);
  `alt` das legendas com aspas escapado (visual igual).
- **Ferramentas (etapa 05, `DIVERGENCIAS_FERRAMENTAS`)**: `b03-respostas-nao`, `b03-desmarcar-ja-fiz`, `b07-checklist`,
  **`fase-cheguei-1000` (a Dani precisa confirmar)**, `fase-cancelar`, `fase-respostas-ocultas`, `b26-meta-q21`,
  `b41-selecao-inicial`, `b18-mentorada`.

## B. Integrações e configurações externas

| # | Pendência | O que falta | Onde | A equipe precisa | Lançamento geral | Só afeta | Já implementado |
|---|---|---|---|---|---|---|---|
| B1 | **Revisão dos guias da Nina** | (a) `app-navegacao` aparece “revisar” no `docs-status` (os arquivos da navegação mudaram na D184; o texto já fala das 5 abas); (b) 7 guias da jornada nova em **rascunho** (`src/content/nina/aplicativo-dani.rascunho.json`, só frases literais da especificação, com teste); (c) guias SCALE continuam em rascunho | `src/content/nina/` | Revisar e aprovar; decidir se a Nina ganha a fase “jornada da Dani” (hoje só conhece plano antigo e SCALE — mudança de arquitetura não feita) | Não | Orientação da Nina para quem estiver na jornada nova | Rascunhos separados, não carregados (teste); nada importado |
| B2 | **Variáveis da Vercel** | Conferência real | Vercel (Production e validação) | Conferir com o preflight no ambiente certo | Sim (sem elas nada liga) | — | Lista em `REDESIGN_DANI_PUBLICACAO.md` §2; nenhuma variável nova |
| B3 | **Projeto Supabase da Production** | Confirmar o ref usado pela Vercel Production | Supabase | Confirmar | Sim | — | Verificações somente leitura prontas |
| B4 | **Reinício da jornada nova para contas de teste** | Não existe. O “Reiniciar triagem” (D178) só arquiva/limpa o SCALE e **não toca** `dani_journeys`/`dani_team_answers` | Gestão → aluna de teste | Decidir se deve existir (e regras: arquivar, quem pode, só `scale_test_accounts`) + autorizar migration própria | Não | Repetir testes da jornada nova com a mesma conta | Isolamento por conta; a jornada nova nunca é apagada pelo reset SCALE |
| B5 | **Mídia no R2** | V1 (A1); aulas da PostIQ resolvidas (D193) | Bucket `mvf-aulas` | Enviar pela equipe | Ver A1 | Ver A4 | Leitura assinada; nada é enviado pelo app |

## C. Publicação e banco de dados

| # | Pendência | O que falta | A equipe precisa | Lançamento geral | Já implementado |
|---|---|---|---|---|---|
| C1 | **Migrations pendentes** | Aplicar, na ordem, as autorizadas: 20261127120000 (situação desconhecida), 20261127150000, 20261129120000 (decisão própria), 20261208120000, 20261210120000, 20261211120000 (D182), 20261212120000 (D183), 20261213120000, 20261214120000, 20261215120000, 20261216120000 | Autorizar uma a uma (🔒) | Sim | Todas testadas localmente; verificações somente leitura antes/depois; `REDESIGN_DANI_PUBLICACAO.md` §1 |
| C2 | **Aprovações do lançamento SCALE** | `privacyNotice` (v5) pendente (D175); metodologia/vídeos/transição já registrados em `scale-lancamento.ts` | Operador + jurídico | Sim (modo `lancamento`) | Preflight e portão exigem as mesmas aprovações |
| C3 | **Aprovação de privacidade da jornada nova** | `DANI_PRIVACY_NOTICE` + `LEGAL_STATUS` + inventário público | Operador + jurídico (`PRIVACIDADE_JORNADA_DANI.md`) | Sim | Trava no servidor (teste), proposta de texto, inventário técnico |
| C4 | **Commit, push e deploy** | Autorização | Operador | Sim | `npm test`, lint, build verdes localmente |

## D. Validação prática

| # | Pendência | O que falta | Lançamento geral | Já feito |
|---|---|---|---|---|
| D1 | **Testes físicos** | iPhone e Android reais (instalação PWA, teclado, área segura, player) | Sim | Só navegador de computador com emulação móvel (375/390/768/1440); **nenhum teste físico foi feito** |
| D2 | **Conta real em homologação** | Jornada completa com banco remoto, recarregar/outro aparelho, Gestão lendo a jornada | Sim | Persistência real testada em Postgres local (PGlite), não em Supabase remoto |
| D3 | **Aulas do R2 em produção** | Reprodução, retomada, favoritos e conclusão com conta real | Não (aulas já têm portão próprio) | Assinatura e reprodução testadas localmente com credencial de leitura |
| D4 | **Kiwify e acesso** | Regressão com compra real/reembolso em produção | Não (nada foi alterado) | Testes automatizados de acesso/webhook passando; código inalterado |
| D5 | **Nina** | Ativação real (`ATIVACAO_NINA.md`) | Não | Inalterada nesta reformulação |


## §D191 — Aulas dos cards ligadas pelo conteúdo (12/12/2026)

| Card(s) | Referência da Dani | Aula oficial ligada | Evidência |
|---|---|---|---|
| PRES | Como acessar a comunidade de avisos MVF | Acesso à comunidade de avisos MVF | transcrição 011 com o título da Dani |
| B07 | A técnica do aquecimento | A técnica do aquecimento: o plano de 48h | mesmo título sem complemento (transcrição 033) |
| B13, B14 | Critérios para escolher seu produto | Critérios para escolher um produto | transcrição 019 com o título da Dani |
| B36 | Quais métricas importam · Como ver suas métricas na prática | Quais métricas importam e por quê? (+ complementar “Como ver suas métricas na prática”) | as duas aulas citadas no B29 |
| B41 | Como planejar uma semana de conteúdo em um dia | …em um dia na prática | mesmo título sem complemento (transcrição 043) |
| B38 | Edição de vídeo no TikTok / no CapCut | Como editar vídeo direto no TikTok / Como editar no CapCut | únicas aulas de cada ferramenta |
| B22 | Google Flow: criando uma imagem e vídeo POV / criando vídeo POV | Criando uma imagem e vídeo POV / Criando vídeo POV | mesmo título sem o prefixo, mesmo módulo e duração |

Complementares (`CARD_LESSON_COMPLEMENTS`): B07 30-30-30; B15 produtos campeões + critérios; B18 regras da parceria;
B19/B40/B41 estrutura do vídeo que vende; B28 o que não falar; B29 onde está o erro; B31 painel do creator + saque; B36
métricas na prática; B41 quantos vídeos por dia.

**Sem aula no catálogo (pendência real):** V1 “Como o curso funciona” (transcrição 004 existe, vídeo não); B18 “Seu
desconto exclusivo” e “Materiais para parceiras NUMI” (sem conteúdo no Notion nem no bucket) (as 7 aulas PostIQ do B22 foram
ligadas na D193, módulo Sistema MVF). Conteúdo inexistente para tarefas sem referência:
Linkshare (B39), Kalodata (B13/B15), método de multiplicação (B41), roteiro de 30 dias (B26).
