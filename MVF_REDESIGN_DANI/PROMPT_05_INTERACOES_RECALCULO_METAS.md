# MVF — ETAPA 05/06: Ferramentas interativas, persistência, metas e Mudei de fase

## Instruções operacionais desta divisão em seis etapas

Esta é uma etapa da implementação da especificação entregue pela Dani. Não é um pedido de redesign criativo, de sugestões ou de revisão editorial. Execute exatamente o que ela definiu, inclusive textos, emojis, ordem, condições, tempos, estados, imagens, nomes e interações. Não corrija grafia, não simplifique, não misture com a metodologia anterior. A divisão em etapas é apenas operacional; não substitui nem altera a especificação.

Leia os cinco arquivos originais na pasta `MVF_REDESIGN_DANI/` antes de implementar. Se a pasta estiver em outro local do repositório, localize-a pelos nomes exatos:
- `PROMPT-PARA-O-CLAUDE-DO-DEV.md` (especificação completa, inclusive Anexo A);
- `LEIAME-PARA-O-DEV.md`;
- `prototipo-plano-mvf.html` (fonte de verdade visual e de comportamento; observar em modo escuro);
- `design-escuro.css` (referência obrigatória de tema escuro único);
- `plano-por-perfil.html` (matriz de perfis).
Use também `assets/` da mesma pasta: imagens extraídas diretamente dos dados embutidos no HTML, com as chaves originais e sem edição.

A regra original permanece: em divergência entre descrição e protótipo, vale o protótipo e avise a Dani; para tema, vale exclusivamente o escuro exigido pela Dani e pelo usuário. Não copiar controles, notas ou moldura de demonstração para o app real. Não confundir `.btn.light` (variante visual de botão no tema escuro) com modo claro. Se faltar conteúdo ou uma decisão, registre exatamente a pendência prevista nos arquivos e não invente.

Trabalhe no app real existente, não em outro projeto e não em um iframe do protótipo. Preserve autenticação, autorização Kiwify/manual/equipe, integrações R2, progresso de aulas, Nina, Gestão, Supabase e PWA. Substitua o fluxo e o motor do plano onde a especificação nova os redefine. Não use dados antigos com significados novos só porque o número da pergunta coincide; preserve registros e histórico. Não apague progresso nem migre alunas antigas por conta própria. A identidade escura deve alcançar todo o aplicativo, mas telas cujo layout não está desenhado na entrega devem manter sua estrutura funcional existente, sem criar um novo desenho por imaginação. A navegação deve seguir as cinco abas da especificação; preserve acesso funcional aos recursos existentes sem inventar destinos ou novos rótulos não aprovados.

Trabalhe localmente, com mudanças versionáveis e migrations incrementais testadas localmente se necessárias. Não exponha credenciais, não faça alterações remotas, não aplique migrations em produção, não altere flags, não faça commit/push/deploy sem autorização específica. Não publique dados fictícios, URLs inventadas, timers que simulem vídeo assistido ou mensagens de publicação que não ocorreu. Preserve controles de privacidade e acesso reais. Ao final de cada etapa, execute os testes pertinentes, lint e build; informe o que foi efetivamente validado, o que falta e o que depende de uma definição já indicada nos arquivos. Pare ao concluir a etapa e aguarde a próxima. Não antecipe as demais.

Os trechos abaixo são reproduções literais do arquivo `PROMPT-PARA-O-CLAUDE-DO-DEV.md`. Consulte sempre o original completo, o CSS, a matriz e o HTML, inclusive os estados que só aparecem após interagir. Os cabeçalhos operacionais desta divisão não são novos textos de interface.

## Escopo desta etapa

Implemente integralmente as seções 8, 10, 12 e o Anexo A, complementando o catálogo concluído na etapa 04. Use o JavaScript real do protótipo para cada comportamento, não apenas a imagem inicial. Implemente Mudei de fase, perguntas visíveis e respostas atuais, resultados de cards que entraram/saíram, preservação de histórico e Mudar minha meta (reinicia somente as semanas).

Implemente todos os componentes interativos A.1–A.13: persistência por aluna; B03 conferência em duas partes e conclusão/reversão de B04/B05/B06; B05 8 sugestões de @; B06 10 bios e edição/cópia; B13/B15 calculadoras com vírgula e limites; B29 diagnóstico; B26 30 dias e quatro semanas; B37 diário; B07 1.000 seguidores; B18 seletor aluna/mentorada, códigos; B41 seletor, fórmulas, textos recolhíveis e tabela; links internos e retorno; entrada no Estúdio IA, aulas, suporte e apresentação. Reproduza também os detalhes do B36 e revisão semanal da home, segundo a fonte e suas pendências de backend. Não alterar fórmulas, exemplos ou textos para “melhorar” o conteúdo.

Persistir os valores, passos, checks, concluídos, adiados e metas no Supabase com o mecanismo real de autorização e isolamento existente, preservando dados anteriores. Tratar recálculo sem apagar histórico; não fingir execução real de ações externas. Aplicar a persistência do Anexo A a todas as etapas já implementadas. Preparar migrations locais se necessário e testar retomada, atualização de respostas e troca de dispositivo. A seção 13 continua vinculante: nenhum link ou regra pendente deve ser inventado. Entregue relatório por item do Anexo A.


---

# Trechos originais da especificação (sem alterações)


<!-- Fonte literal: PROMPT-PARA-O-CLAUDE-DO-DEV.md, linhas 229–241 -->

## 8. Mudei de fase

Botão no mapa. Abre uma tela com o eyebrow “MEU PLANO”, título “Mudei de fase 🔄” e a explicação:

> **O que é isso?** O seu plano foi feito com as suas respostas. Quando a sua situação muda, responda de novo só estas perguntas. O app recalcula o plano, acrescenta os cards do seu novo momento e mantém tudo o que você já marcou como feito.

Mostra, com as respostas atuais já marcadas, só as perguntas de situação que cabem no momento dela (mesmas regras de exibição do quiz): Q7 conta, Q8 seguidores, Q9 Shop ativo, Q13 vitrine, Q10 tentando vender, Q21 meta, Q11 aparecer. Botões “Recalcular meu plano” e “Cancelar”.

Ao recalcular: o plano é refeito com as novas respostas, e a tela de resultado mostra duas listas: **“Entraram no seu plano”** (✅ + nome do card) e **“Saíram do seu plano”**, mais o texto “Tudo o que você já marcou como feito continua marcado.” (ou “Nenhum card mudou…” se nada mudou) e o botão “Ver meu plano”. Para o dev: guardar as respostas atualizadas no perfil da aluna e **nunca apagar** o progresso (feito, fazer depois, checklists). Cards que saem do plano e já foram feitos continuam no histórico.

Além disso, a pergunta de meta (Q21) também pode ser trocada pelo botão **Mudar minha meta** dentro do card “Seu roteiro de 30 dias” (zera só o progresso das 4 semanas).

---



<!-- Fonte literal: PROMPT-PARA-O-CLAUDE-DO-DEV.md, linhas 331–365 -->

## 10. Roteiro de 30 dias (card B26) e metas

Meta da aluna (Q21 só aparece para quem tem 1.000+; abaixo disso a meta é fixa: **“Ativar o TikTok Shop e chegar a 1.000 seguidores”**). Cada meta tem 4 semanas; cada semana tem um texto e botões que abrem os cards relacionados. A aluna marca a semana como feita.

**Ativar o TikTok Shop e chegar a 1.000 seguidores**

- Semana 1: Escolha o produto campeão e comece a postar pelo Linkshare — botões: “Escolher o produto campeão” → B13; “Vender pelo Linkshare” → B39
- Semana 2: Entrar em lives de crescimento e vídeos todos os dias — botões: “Meu diário rumo aos 1.000” → B37
- Semana 3: Completar os 20 vídeos do produto e ler os números — botões: “Revisão de métricas da semana” → B36
- Semana 4: Repetir o que funcionou e ativar o TikTok Shop ao chegar nos 1.000 — botões: “Descubra onde está o erro” → B29; “Cadastro de afiliada” → B09

**Tenho 1.000 seguidores e quero fazer minha primeira venda**

- Semana 1: Perfil e produto — botões: “Escolher o produto campeão” → B13; “Montar a vitrine” → B11
- Semana 2: 20 vídeos em andamento — botões: “Formato do vídeo” → B19; “Colocar o link no vídeo” → B12
- Semana 3: Completar 20 e ler os números — botões: “Revisão de métricas da semana” → B36
- Semana 4: Repetir o que funcionou ou ver o que precisa mudar — botões: “Descubra onde está o erro” → B29

**Vendi pouco e quero achar meu produto campeão**

- Semana 1: Auditar a vitrine — botões: “Auditoria da sua vitrine” → B32
- Semana 2: Mais vídeos dos produtos que passaram — botões: “Formato do vídeo” → B19; “Colocar o link no vídeo” → B12
- Semana 3: Auditar o produto — botões: “Auditoria do seu produto” → B33
- Semana 4: Ler os números e decidir o que fica — botões: “Revisão de métricas da semana” → B36; “Descubra onde está o erro” → B29

**Quero escalar mais ainda minhas vendas**

- Semana 1: Ler os números dos produtos atuais — botões: “Revisão de métricas da semana” → B36
- Semana 2: Mais vídeos do que vende — botões: “Sua rotina 30-30-30” → B23
- Semana 3: Repost e comentários — botões: “Responda comentários que vendem” → B24
- Semana 4: Testar um segundo produto para achar o produto campeão — botões: “Escolher o produto campeão” → B13

Quando a aluna chega aos 1.000 seguidores, a meta passa automaticamente para a seguinte (para o dev: salvar a meta no perfil da aluna).

---



<!-- Fonte literal: PROMPT-PARA-O-CLAUDE-DO-DEV.md, linhas 3203–3264 -->

## 12. Dados auxiliares

### 12.1 Aulas por card (título · módulo)

| Card | Aulas |
|---|---|
| V2 | Tribo das senhoras · Módulo 1 |
| V3 | Decisão para se tornar uma senhora · Módulo 1 |
| V1 | Como o curso funciona · Módulo 1 |
| PRES | Como acessar a comunidade de avisos MVF · Módulo 2 |
| B01 | Como começar estando fora do Brasil · Módulo 5 |
| B02 | Criando sua conta do jeito certo · Módulo 5 |
| B03 | Criando sua conta do jeito certo · Módulo 5 |
| B04 | Criando sua conta do jeito certo · Módulo 5 |
| B05 | Criando sua conta do jeito certo · Módulo 5 |
| B06 | Bio magnética · Módulo 5 |
| B07 | Como conseguir seus 2 mil seguidores · Módulo 9 ; A técnica do aquecimento · Módulo 5 |
| B09 | Como se cadastrar no TikTok Shop · Módulo 9 |
| B10 | Como se cadastrar no TikTok Shop · Módulo 9 |
| B11 | Como criar sua vitrine no perfil e adicionar produtos · Módulo 9 |
| B12 | Como colocar o link do produto no seu vídeo · Módulo 9 |
| B13 | Como buscar produtos campeões · Módulo 9 ; Critérios para escolher seu produto · Módulo 3 |
| B14 | Critérios para escolher seu produto · Módulo 3 |
| B15 |  |
| B16 | Amostras reembolsáveis e gratuita · Módulo 9 ; Como pedir suas amostras na prática · Módulo 9 |
| B17 | Por que produtos femininos vendem mais · Módulo 3 |
| B18 | Como pegar seu link de parceira NUMI · Vídeo · 3 min ; Seu desconto exclusivo · Material ; Materiais para parceiras NUMI · Material ; SAC da NUMI · Vídeo · 1 min |
| B19 | Vídeo falado na prática · Vídeo · 6 min |
| B40 | B-roll e POV na prática · Vídeo · 4 min |
| B21 | Como criar takes sem mostrar o rosto · Vídeo · 8 min ; Falado sem mostrar o rosto na prática · Vídeo · 3 min |
| B22 | Como criar vídeos usando IA · Vídeo · 7 min ; PostIQ: cadastro, plano e configurações · Vídeo · 3 min ; PostIQ: como adicionar créditos avulsos · Vídeo · 2 min ; PostIQ: vídeo IA UGC com produto na mão · Vídeo · 9 min ; PostIQ: vídeo IA UGC vestindo o produto · Vídeo · 4 min ; PostIQ: vídeo IA UGC sem produto nenhum (B-roll) · Vídeo · 4 min ; PostIQ: vídeo IA UGC com produto na mesa · Vídeo · 4 min ; PostIQ: histórico e download de vídeos antigos · Vídeo · 1 min ; Google Flow: criando uma imagem e vídeo POV · Vídeo · 11 min ; Google Flow: criando vídeo POV · Vídeo · 8 min |
| B23 | Plano de execução: Método 30-30-30 · Módulo 6 |
| B41 | Como planejar uma semana de conteúdo em um dia · Módulo 6 |
| B24 | Respondendo comentários que vendem · Módulo 8 |
| B27 | Plano de carreira: como funciona · Plano de carreira |
| B28 | Como não tomar punição no TikTok Shop · Módulo 9 |
| B38 | Edição de vídeo no TikTok ; Edição de vídeo no CapCut |
| B42 | O que fazer se eu tomar uma punição? · Módulo 9 |
| B29 | Quais métricas importam e por quê · Módulo 9 ; Como ver suas métricas na prática · Módulo 9 |
| B30 | A regra do repost · Módulo 10 |

### 12.2 Seletor “Quantos vídeos por dia?” (B41)

| Vídeos por dia | Vídeos por semana | Texto | Total |
|---|---|---|---|
| 1 | 7 | 3 ganchos x 2 desenvolvimentos + 1 livre | 7 |
| 2 | 14 | 4 x 3 + 1 livre + 1 B-roll | 14 |
| 3 | 21 | 5 x 4 + 1 B-roll | 21 |
| 5 | 35 | 8 x 4 + 2 livres + 1 B-roll | 35 |
| 10 | 70 | 4 blocos completos | 88 |
| 20 | 140 | 7 blocos completos | 154 |
| 30 | 210 | 10 blocos completos | 220 |
| 40 | 280 | 13 blocos completos | 286 |

### 12.3 Diário rumo aos 1.000 (B37)
- Ações do dia: Fiz o aquecimento de conta · Entrei em uma live de crescimento · Postei um b-roll da trend.
- Meta: 7 dias, todos os dias; o card chega a “Fiz as 3 ações nos 7 dias”.

### 12.4 Avisos
- B12: O carrinho laranja só entra nos seus vídeos a partir de 1.000 seguidores. Aprenda agora o passo a passo para usar quando chegar lá.

---



<!-- Fonte literal: PROMPT-PARA-O-CLAUDE-DO-DEV.md, linhas 3309–3397 -->

## ANEXO A — Componentes interativos e textos que só aparecem ao tocar

Tudo aqui complementa o catálogo da seção 11, que mostra só o estado inicial da tela.

### A.1 O que guardar por aluna (persistência)
- Respostas do quiz (Q1 a Q22) e a data de cada atualização.
- Cards concluídos (“Já fiz ✓”), cards em “Fazer depois”, e o checklist marcado em cada card.
- Passos já marcados como “Já fiz/Entendi” em cada card.
- Valores digitados: sobrenome do B05, @ escolhido, bio escolhida e editada, números da calculadora do B13 (CTR, conversão, criadores), seguidores de hoje e dias marcados do diário B37, vídeos por dia do B41, meta de 30 dias e semanas feitas do B26, seleção aluna/mentorada do B18, texto da apresentação publicada (PRES).
- Se já tocou em “Cheguei a 1.000 seguidores” (libera o Shop no plano).

### A.2 B03 — Confira a conta que você já tem (conferência em 2 partes)
**Parte 1 — “Responda sobre a sua conta”.** Quatro perguntas, cada uma com botões **Sim / Não** e, nas perguntas 1, 3 e 4, “Quero o passo a passo” (abre prints):
1. “A sua conta é pessoal?” Se Não: “Mude para pessoal. Conta comercial não serve.” (botão-guia “Conta pessoal”).
2. “O público dessa conta é o mesmo que vai comprar de você?” Se Não: caixa “Como resolver — Crie uma conta nova, do jeito certo. Crie um e-mail novo só para o negócio, conta pessoal e verificação em duas etapas.” com botão “Ver o passo a passo para criar a conta” (abre o card B02).
3. “A sua conta está pública?” Se Não: “Deixe a conta pública, para as pessoas verem seus vídeos.” (guia “Conta privada: desligar”).
4. “A verificação em duas etapas está ligada?” Se Não: “Ative agora. É ali que o seu dinheiro vai ficar.” (guia “Verificação”).

**Parte 2 — “Compare com o seu perfil”.** Dois exemplos lado a lado (✅ Certo / ❌ Errado) e quatro linhas com botões **Está certo / Ajustar**: Foto (“Rosto nítido, boa luz, receptiva”; para quem não aparece: “Parece uma pessoa real”), Nome (“Seu nome ou o da personagem”), @ (“Simples e neutro, sem produto nem nicho”), Bio (“Curta, sem nome de produto e sem promessa”). “Ajustar” mostra o botão “Abrir o passo a passo →” para B04, B05 ou B06. **Regra:** marcar “Está certo” em Foto conclui automaticamente o B04; em Nome E @ conclui o B05; em Bio conclui o B06. Se desmarcar, volta a pendente.
Checklist do card: “Respondi as 4 perguntas”, “Conferi foto, nome, @ e bio”.

### A.3 B05 — Escolha seu nome e @
Campo “Seu sobrenome (para montar uma das opções)”. Com o primeiro nome da aluna (sem acento, minúsculo, só letras e números) = `n` e o último sobrenome = `sb` (ou o campo digitado), mostrar 8 opções clicáveis (uma fica marcada, toast “@xxx escolhido”): `@n.dicas`, `@n` + `sb` (ou “sobrenome” se vazio), `@dicasda` + `n`, `@n.daily`, `@dailyda` + `n`, `@n.rotina`, `@rotinada` + `n`, `@n` + `dicasdaily`. Texto abaixo: “Não trave aqui. O @ não precisa ser perfeito.” Os prints com círculo estão no catálogo.

### A.4 B06 — Crie sua bio magnética
Passo “Escolha um modelo”: lista de 10 modelos (um fica selecionado, o primeiro por padrão), campo de texto editável “Edite a sua bio aqui” que começa com o modelo escolhido, e botão “Copiar minha bio” (toast “Copiado”). Os 10 modelos:
1. Mostro os produtos que eu testo e indico só os que eu AMO✨ Veja minha vitrine👇
2. Mostro os produtos que eu uso e que valem a pena (e os que não) Veja meus favoritos 👇
3. Testo e indico só o que funciona de verdade.
4. Só indico o que eu realmente gosto na minha vitrine 👇
5. Amiga que vai te ajudar a encontrar produtos no precinho aqui 👇🩷
6. comprinhas que valem a pena 🩷✨
7. testando coisas do dia a dia que valem muito a pena! ✨Mas eu só indico o que eu AMO MUITO 🩷
8. Coisinhas que eu uso e indico pras amigas 🩷✨
9. descobrindo produtos bons e indicando o que funciona aqui 💛
10. Sua amiga que te indica os melhores produtinhos 💛✨

### A.5 B13 — Calculadora “confira os números (últimos 7 dias)”
Três campos numéricos (aceitam vírgula) com resultado ao lado, atualizado ao digitar: **CTR (%)** placeholder “mínimo 4%” → “✅ passa” se ≥ 4, senão “❌ não passa”; **Conversão (%)** “mínimo 10%” → passa se ≥ 10; **Criadores vendendo** “no máximo 2.000” → passa se ≤ 2000 (aceita ponto de milhar). Texto: “Conversão = quem comprou dividido por quem pôs no carrinho. No TikTok, divida Pedidos por Usuários que adicionaram ao carrinho. Nenhuma métrica decide sozinha: olhe o conjunto.” O B15 (produto para vídeo com IA) usa a mesma calculadora.

### A.6 B29 — Descubra onde está o erro (lista que revela)
Título do bloco: “O que está acontecendo no seu vídeo?”. Cinco botões; ao tocar em um, ele se expande mostrando “🔎 Problema: …” e “✅ O que fazer: …” (só um aberto por vez). Texto final: “Produto campeão é o que vende todo dia, não o que teve um vídeo viral.”
1. **Saem logo no começo** — Problema: Gancho. O tempo médio de visualização e o “Assistiu ao vídeo completo” estão baixos. — O que fazer: Faça um gancho novo, com ação nos primeiros segundos.
2. **Muita visualização e poucos cliques no produto** — Problema: O conteúdo não gerou desejo. — O que fazer: Mostre a dor ou o desejo e deixe a chamada para ação mais clara.
3. **Muitos cliques e poucas vendas** — Problema: O vídeo chama atenção, mas o produto não fecha a venda. — O que fazer: Teste os links nesta ordem: o mais barato, o anunciado, o da loja mais forte (mais entregas, vendas e reviews). Depois, troque o produto. Botão: “Abrir a auditoria do produto” (card B33).
4. **Poucos cliques, mas quem clica compra** — Problema: Quem chega compra, mas poucos chegam. — O que fazer: Melhore o gancho e o vídeo.
5. **Mais de 20 vídeos feitos do jeito certo e nenhum sinal de venda** — Problema: O produto não está vendendo. — O que fazer: Troque o produto. Botão: “Escolher outro produto” (card B13).

### A.7 B26 — Roteiro de 30 dias
Mostra “Sua meta: {meta}” e o botão **Mudar minha meta**. Ao tocar, aparece o texto “Ao mudar, o roteiro recomeça na semana 1. O que você já fez no plano continua marcado.” e as opções de meta (para quem tem menos de 1.000 seguidores: “Ativar o TikTok Shop e chegar a 1.000 seguidores” e “Tenho 1.000 seguidores e quero fazer minha primeira venda”; para as demais: as 3 metas da Q21). Escolher uma meta troca o roteiro e zera só as semanas marcadas. As 4 semanas de cada meta e seus botões estão na seção 10. Cada semana é um botão que a aluna marca como feita (✓). Os botões menores abrem o card citado e “Voltar” retorna ao roteiro.

### A.8 B37 — Meu diário rumo aos 1.000
Sete botões “Dia 1” a “Dia 7” (✓ quando completo). No dia escolhido, três ações marcáveis: “Fiz o aquecimento de conta”, “Entrei em uma live de crescimento”, “Postei um b-roll da trend”. Um dia está completo com as 3 marcadas. Texto “X de 7 dias completos”. Campo “Quantos seguidores você tem hoje?” (numérico, placeholder “Ex.: 250”) com barra de progresso até 1.000 e o texto “Meta: 1.000 seguidores”. Checklist: “Fiz as 3 ações nos 7 dias”. Este card (e o B07) não bloqueia a próxima etapa do plano.

### A.9 B07 — marcar “Cheguei a 1.000”
O item de checklist “Consegui alcançar meus 1.000 seguidores e liberar minha vitrine” do B07 (e o botão da home “Cheguei a 1.000 seguidores”) liberam o Shop no plano: toast “🎉 Vitrine liberada no seu plano”, B07 fica concluído e entram no plano os cards de conta (B02–B06), B07 e B37 e os demais cards da fase de vitrine conforme a seção 9.

### A.10 B18 — NUMI: seletor aluna/mentorada
Dois botões, “Aluna” e “Mentorada”. Aluna: desconto de 20%, código **ALUNA20**. Mentorada: 25%, código **MENTORADA25**. O texto do passo muda (“Você tem {20|25}% de desconto como {aluna|mentorada}. Use o código no site www.usenumi.com.br.”), com botão “Copiar código” e botão para abrir www.usenumi.com.br. Link de parceira Kiwify: URL a receber (seção 13).

### A.11 B41 — Método de multiplicação de vídeos
**Seletor “Quantos vídeos por dia?”** (botões em pílula, nenhum marcado por padrão): 1, 2, 3, 5, 10, 20, 30, 40. Ao escolher, mostra quantos vídeos por semana (vídeos por dia × 7) e quanto tempo de gravação isso exige em blocos (um bloco rende 18 vídeos): quantos dias de cada bloco, ou “blocos por dia” com decimal em vírgula. Tabela de referência usada no protótipo (vídeos/dia, vídeos/semana, descrição, total): ver seção 12.2.
**Partes recolhíveis e a tabela “Juntando tudo”** (texto exato do protótipo):

- **🎣 Gancho 1: Ele não gruda nada** — Texto na tela: “QUEM TEM PELE OLEOSA PRECISA VER ISSO 😳”Ação: Comece encostando os dedos no rosto, mostrando o acabamento da pele. Depois pegue o protetor, aproxime da câmera e mostre a textura na mão.Fala: “Ele não gruda nada! Quem tem pele oleosa, pele mista, sabe o desafio que é manter essa pele sem brilho durante o dia. E eu encontrei um produto que mudou toda essa questão pra mim, que é esse protetor solar com cor da ADCOS, fator 80. Amiga, olha isso aqui!”
- **🎣 Gancho 2: Maquiagem intacta e pele protegida** — Texto na tela: “PARECE MAQUIAGEM, MAS É PROTETOR SOLAR 😱”Ação: Comece com o rosto já preparado, mostrando a pele de perto. Em seguida, pegue o protetor e mostre a embalagem. Pode inserir um corte aplicando o produto em metade do rosto.Fala: “Maquiagem intacta e pele protegida, claro! Depois que eu descobri esse protetor solar com cor, que tem um acabamento lindo na minha pele, virou um dos meus queridinhos. É aquele tipo de produto que eu gosto de usar no dia a dia, na praia, na piscina… Gente, olha a cobertura disso aqui!”
- **🎣 Gancho 3: Você ainda usa base durante o dia?** — Texto na tela: “VOCÊ AINDA USA BASE TODO DIA? 😳”Ação: Comece segurando uma base em uma mão e o protetor solar na outra. Coloque a base de lado, aproxime o protetor da câmera e mostre uma parte do rosto com o produto aplicado.Fala: “Você ainda usa base durante o dia? Amiga, olha isso aqui! É um protetor solar com cor que ajuda a uniformizar a aparência das manchas, deixa a pele com acabamento de maquiagem e ainda tem fator de proteção 80. Você acredita nisso?”
- **🎣 Gancho 4: Isso não é uma base** — Texto na tela: “ISSO AQUI NÃO É BASE! 😱”Ação: Comece mostrando uma espinha ou marquinha real no rosto. Aplique o protetor em uma pequena região e aproxime a câmera para mostrar a diferença entre os dois lados.Fala: “Olha a qualidade disso aqui! Olha isso! Olha essa espinha. Isso não é uma base, é um protetor solar, você acredita, amiga? E olha o acabamento que ele deixa na minha pele! Não fica com aquele aspecto pesado de maquiagem. Gente, olha essa cobertura!”
- **🎣 Gancho 5: Parece base, mas é protetor solar** — Texto na tela: “PARECE BASE, MAS É PROTETOR SOLAR FPS 80 😳”Ação: Comece aplicando o protetor em metade do rosto. Mostre a diferença entre o lado com produto e o lado sem produto. Depois aproxime a embalagem da câmera.Fala: “Parece base, mas é protetor solar! Com essa cobertura absurda, você olha e nem acredita que é um protetor com cor. E o detalhe que me chamou atenção: esse aqui é da ADCOS e tem FPS 80! Amiga, olha a diferença desse lado pro outro!”
- **🎬 Desenvolvimento A: Metade do rosto com, metade sem (com a chamada no final)** — Início da fala: “Mas olha isso aqui de pertinho, porque é quando eu mostro a diferença entre um lado e o outro que dá pra entender por que eu gostei tanto desse protetor…”Ação: Mostre o rosto com produto em um lado e sem produto no outro, usando a mesma iluminação.Você desenvolve: Comente espontaneamente a cobertura, a uniformização do tom, a aparência das marquinhas e o acabamento na sua própria pele. Mostre o resultado real, sem filtro, e depois complete a aplicação na quantidade indicada pelo fabricante para obter a proteção informada no rótulo.Ideia central: Fazer a pessoa pensar: “Se esse é o resultado de um protetor solar, eu quero ver de perto.”🛒 Chamada para ação: Olha o preçoAção: Segure o protetor e aponte discretamente para o carrinho laranja.Fala: “Amiga, se você também ama um protetor solar com cor e acabamento bonito, dá uma olhadinha no valor desse aqui. Vou deixar no carrinho laranja pra você conferir.”
- **🎬 Desenvolvimento B: O teste da pele oleosa (com a chamada no final)** — Início da fala: “Agora, se você tem pele oleosa ou mista, presta atenção nesse detalhe aqui, porque não adianta ter uma cobertura bonita e ficar com aquela sensação grudenta no rosto…”Ação: Mostre a textura do protetor nos dedos, espalhe na pele e aproxime a câmera para mostrar o acabamento.Você desenvolve: Fale sobre como o produto espalha, a sensação na pele e se o acabamento fica mais seco ou luminoso nela. Pode encostar delicadamente um papel limpo na pele para mostrar a aparência do acabamento naquele momento, sem afirmar que o resultado será igual em todas as pessoas.Ideia central: Criar identificação com quem tem dificuldade de encontrar protetor solar com cor que combine com sua pele.🛒 Chamada para ação: Dica de amigaAção: Aproxime o protetor da câmera e mostre a embalagem.Fala: “Se você tava procurando um protetor com cor pra usar no dia a dia, vale conhecer esse aqui. Vou deixar no carrinho laranja pra você conferir as cores e todos os detalhes.”
- **🎬 Desenvolvimento C: A praticidade de dois produtos em um (com a chamada no final)** — Início da fala: “E sabe o que eu acho mais interessante nesse tipo de produto? É poder sair de casa com a pele protegida e com aquele acabamento bonito, sem precisar fazer uma maquiagem completa…”Ação: Segure uma base e o protetor solar. Coloque a base de lado e mostre o protetor na câmera.Você desenvolve: Conte como gosta de usar protetor com cor na rotina, mostre a aplicação e comente se a cobertura é suficiente para o acabamento que você procura no dia a dia. Destaque a praticidade do produto, lembrando que a proteção depende da quantidade correta e da reaplicação conforme o rótulo.Ideia central: Fazer a pessoa enxergar o protetor como uma opção prática para a rotina de beleza e proteção solar.🛒 Chamada para ação: Protetor ou base?Ação: Aponte para o acabamento do seu rosto e depois mostre o produto.Fala: “Agora me conta: você prefere usar base ou protetor com cor durante o dia? Eu vou deixar esse da ADCOS no carrinho laranja pra você dar uma olhadinha.”
- **🎞️ B-roll 1: Cobertura de base** — Texto na tela: “pov: voce descobriu o protetor solar que tem cobertura de base”
- **🎞️ B-roll 2: Não vivo sem** — Texto na tela: “comprei por indicacao e agora não vivo sem esse protetor solar”

**Tabela “Juntando tudo”** (linhas: ganchos 1–5 × desenvolvimentos A/B/C):
-  | Desenv. A | Desenv. B | Desenv. C
- Gancho 1 | Gancho 1 + A | Gancho 1 + B | Gancho 1 + C
- Gancho 2 | Gancho 2 + A | Gancho 2 + B | Gancho 2 + C
- Gancho 3 | Gancho 3 + A | Gancho 3 + B | Gancho 3 + C
- Gancho 4 | Gancho 4 + A | Gancho 4 + B | Gancho 4 + C
- Gancho 5 | Gancho 5 + A | Gancho 5 + B | Gancho 5 + C
- Complementos | Vídeo livre | B-roll 1 | B-roll 2

### A.12 Botões que abrem outro card
Todo botão “→” ou “Ver o passo a passo” que aponta para outro card abre o card de destino e mostra no topo “Voltar” com o nome do card de origem; ao tocar, retorna ao ponto em que estava. Não perde progresso. Se o botão aponta para B19 e a aluna não quer aparecer, abre o B21; B13 e B15 são cards distintos (B15 só para quem não quer aparecer).

### A.13 Ações do app fora do escopo deste plano
Aba Início, Aulas, Estúdio IA e Perfil já existem no app real ou virão depois; o plano só precisa dos pontos de entrada: abrir uma aula (botão “aula” de cada card), abrir o chat de suporte (“Falar com o suporte”), abrir o Estúdio IA (B22) e publicar na comunidade (PRES).


