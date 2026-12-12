# PROMPT PARA O CLAUDE DO DEV — Implementar o plano personalizado do app MVF

**Como usar:** cole este arquivo inteiro no Claude (ou Claude Code) do projeto do app real (https://app-mvf.vercel.app). O arquivo é autossuficiente: tudo o que foi decidido está escrito aqui. Se o Claude puder abrir arquivos, anexe também `prototipo-plano-mvf.html` (referência visual), `design-escuro.css` e a pasta `assets/` (imagens). Sem eles, as seções 1 a 12 e o Anexo A bastam para implementar o comportamento e os textos; as imagens precisam ser enviadas separadamente.

## Instruções para o Claude

Você é um(a) engenheiro(a) sênior de front-end e produto. Implemente no app real o fluxo descrito abaixo, que foi aprovado campo a campo pela dona do produto (Dani). Regras de trabalho:

1. **Primeiro leia o repositório** e me diga em 10 linhas como o app está organizado (framework, rotas, estado, onde ficam as aulas, o chat de suporte e o login). Só depois proponha o plano de implementação em etapas e espere minha confirmação.
2. **Não invente conteúdo.** Todos os textos, nomes de cards, ordem, regras e botões estão neste documento. Se algo faltar ou for ambíguo, pergunte antes de decidir.
3. **Somente modo escuro.** Não implemente tema claro nem `prefers-color-scheme`. Use os tokens da seção 1 e o CSS de `design-escuro.css`.
4. **Os dados são regras, não código fixo.** Guarde as respostas da aluna no perfil dela. O plano é calculado a partir das respostas (seções 3 e 9) e recalculado quando ela usa “Mudei de fase”. Nunca apague o progresso (feito, fazer depois, checklists, valores digitados).
5. Implemente na ordem: (a) tokens e componentes base; (b) quiz; (c) tela “Montando o plano”; (d) boas-vindas e apresentação; (e) motor de regras do plano (seção 9); (f) mapa; (g) card genérico; (h) catálogo dos 39 cards como dados; (i) componentes interativos do Anexo A; (j) Mudei de fase e Mudar minha meta; (k) testes das 10 combinações de perfil × aparecer/não aparecer.
6. **Critério de pronto:** para cada um dos 10 perfis (seção 9.2) e para “quero/não quero aparecer”, a lista de cards do plano bate exatamente com a tabela; os textos batem com o catálogo; as telas seguem o desenho do protótipo.
7. Ao terminar cada etapa, liste o que foi feito e o que ficou pendente. As pendências conhecidas estão na seção 13.

---

# MVF — Plano personalizado: especificação completa para o dev

> Versão do protótipo: modo escuro apenas. Fonte de verdade visual e de comportamento: `prototipo-plano-mvf.html` (abre direto no navegador, sem servidor). Este documento descreve tudo o que está lá. Quando houver dúvida entre este texto e o protótipo, vale o protótipo, e avise a Dani.

Protótipo publicado: https://claude.ai/artifact/LFZ4qm99We358p9hxocRiG

## 0. Arquivos desta entrega

| Arquivo | Para que serve |
|---|---|
| `LEIAME-PARA-O-DEV.md` | Este documento |
| `prototipo-plano-mvf.html` | Protótipo clicável completo (com todas as imagens embutidas). Use o seletor “Testar caso” e o botão “Todos os cards” para ver cada situação |
| `design-escuro.css` | Todo o CSS do protótipo, só o modo escuro. Tokens de cor, tipografia e componentes |
| `assets/*.jpg` | As 86 imagens usadas (prints, fotos e exemplos), com o mesmo nome (chave) usado neste documento |
| `plano-por-perfil.html` | Tabela dos 10 perfis × todos os cards (o que aparece em cada plano) |

**O que NÃO faz parte do app** (é só moldura do protótipo): o seletor “Tela” e “Testar caso” no topo, o botão Claro/Escuro, o painel de notas à direita e a tela “Todos os cards”. O app real mostra só o celular.

---
## 1. Design (modo escuro, único modo)

Não existe modo claro. Não implementar `prefers-color-scheme`.

### 1.1 Cores

| Token | Valor | Uso |
|---|---|---|
| `--bg` | `#150a0e` | fundo do app |
| `--surface` | `#211217` | cartões, campos, menu inferior |
| `--surface2` | `#2a171d` | trilhos de progresso, áreas secundárias |
| `--ink` | `#f7ecef` | texto principal |
| `--muted` | `#bd99a2` | texto secundário |
| `--line` | `#3b232a` | bordas e divisores |
| `--brand` | `#b3173b` | botão principal, progresso, destaque (vinho/vermelho) |
| `--brand-ink` | `#ffffff` | texto sobre `--brand` |
| `--brand-soft` | `#3b1520` | fundo de destaque suave |
| `--accent-text` | `#ff93aa` | texto de destaque, links, foco |
| `--ok` | `#62d49d` | confirmado / passou |
| `--ok-soft` | `#173326` | fundo de confirmado |
| `--page` | `#0c0507` | fundo fora do celular (só no protótipo) |
| `--shadow` | `0 10px 30px rgba(0,0,0,.5)` | sombra do celular (só no protótipo) |

### 1.2 Tipografia
- Fonte: **Plus Jakarta Sans** (400, 500, 600, 700, 800), carregada do Google Fonts. Fallback: `system-ui, -apple-system, Segoe UI, sans-serif`.
- Corpo 15px, `line-height: 1.45`.
- Títulos de etapa (`h1`), subtítulos (`h2`, `h3`), eyebrows em caixa alta pequena. Os tamanhos exatos estão em `design-escuro.css`.

### 1.3 Componentes principais (classes em `design-escuro.css`)
- Celular: largura máx. 400px, bordas 36px de raio no desktop. No celular real ocupa a tela inteira.
- Barra de status, `main.view` rolável (padding 0 16px 24px), toast inferior, menu inferior de 5 abas: **Início, Plano, Aulas, Estúdio IA, Perfil** (a aba Plano é a ativa; as outras mostram o toast “Esta área vem nas próximas telas” no protótipo).
- Botão principal `.btn` (fundo `--brand`), `.btn.ghost` (contorno), `.btn.light`, `.mini` (botão pequeno de link para outro card).
- Opções do quiz `.opt` (raio 18px, borda 2px; selecionada = `.on`).
- Anel de progresso `.ring` (SVG 54px), segmentos de progresso `.qsegs`, barra de etapas `.seq`.
- Cartões `.block`, `.goal`, `.now` (próxima etapa), `.why`, `.helpcard` (aula/suporte), checklist `.chk`, passo `.item` (com `.box` numerado), prints `.print` com círculo vermelho `em.anel`.
- Fases do mapa `.phase`, `.ph-head`, `.step`.

---
## 2. Fluxo geral

`Perguntas (quiz)` → `Montando o plano (6 s)` → `Boas-vindas: 3 vídeos obrigatórios` → `Apresentação na tribo` → `Mapa do plano (home)` → `Card da etapa` (e volta ao mapa). Depois disso, o botão **Mudei de fase** (no mapa) abre uma tela de recálculo.

Notas do próprio protótipo (decisões de produto já tomadas):

**Perguntas** — Regras desta tela

- **Uma pergunta por tela:** Escolha única avança sozinha. Dá para voltar.
- **Condições:** Cada pergunta do momento só aparece se fizer sentido. Ex.: sem conta, não pergunta seguidores nem vitrine.
- **Várias respostas:** Como aparecer, categorias (até 3) e maior trava.
- **Dados:** WhatsApp e renda ficam para a equipe e não mudam o plano. Aceite de uso de dados (LGPD) antes de entrar.

**Gerando seu plano** — Regras desta tela

- **6 segundos:** Um check a cada 1,5 segundo. Sem menu e sem voltar.
- **Falhas:** Se demorar, a barra para em 95%. Se der erro, “Tentar de novo” sem perder as respostas.
- **Depois:** “Ver meu plano” abre as boas-vindas.

**Boas-vindas** — Abre direto depois de “Ver meu plano”

- **Obrigatório:** Três vídeos. O botão só libera quando o vídeo termina (no protótipo dura 3 segundos). Não tem “Pular”.
- **Apresentação:** Exemplo pronto e texto para completar. Publica no canal da comunidade.
- **Para o dev:** Definir onde fica o canal (dentro do app ou fora) antes de publicar de verdade.

**Mapa do plano** — Montado pelas respostas

- **Só o que ela precisa:** Os blocos entram pelas condições do documento. Mude o “Testar caso” para ver.
- **4 caminhos:** Crescer, ativar o Shop, primeira venda, auditar e vender mais. No “crescer”, ela segue o plano normalmente e nada fica bloqueado. A vitrine entra no plano quando ela chega a 1.000 seguidores.
- **Próxima etapa:** Primeiro o que não está feito nem adiado.
- **Já fiz e Fazer depois:** Quando ela edita respostas, o que já fez continua marcado.

**Card da etapa** — Mesmo molde para todas


---
## 3. Quiz (perguntas)

### 3.1 Tela de início (primeira pergunta)

Tela cheia (sem barra de status e sem menu). Elementos, de cima para baixo:
1. Logo “MVF” (quadrado 32px, `--brand`) e à direita “Salvo na sua conta”.
2. Barra de progresso em **5 segmentos** (um por bloco: Sobre você, Seu momento, Seu perfil, Produtos, Sua rotina e meta).
3. Destaque com brilho e “orbe” MVF animado.
4. Título: **Oi, senhora! Vamos montar o *seu plano*.** (“seu plano” em destaque).
5. Texto: “Responda algumas perguntas rápidas e receba um passo a passo só seu. Depois é só aplicar.”
6. Três chips: “Uma pergunta por vez”, “Cerca de 2 minutos”, “Ajuste depois”.
7. Eyebrow “PARA COMEÇAR”, pergunta **Como você quer ser chamada?**, ajuda “Vamos usar o seu nome no app e no seu plano.”, campo de texto (máx. 40 caracteres, placeholder “Seu primeiro nome ou apelido”) e contador “0/40”.
8. Caixa “Seu plano personalizado / Responda para destravar” (com cadeado) e três itens esmaecidos: “Preparar sua conta”, “Escolher seus produtos”, “Gravar seu primeiro vídeo”. Quando a aluna digita o nome, o cadeado vira check e o texto muda para “Plano da {nome}” / “Pronto para ser montado. Falta responder.”
9. Botão “Continuar” (desabilitado até digitar) e, abaixo, “Digite seu nome para continuar” (some quando digita).

### 3.2 Demais perguntas

Tela cheia. Topo: botão “Voltar” (some na primeira) e, à direita, o nome do bloco. Depois, a barra de 5 segmentos (cada segmento enche conforme ela avança dentro do bloco), eyebrow com o nome do bloco, a pergunta (h2), a ajuda opcional e as opções.

- **Escolha única:** ao tocar na opção ela fica marcada e avança sozinha após 320 ms. Se a pergunta tem campo extra (Q15 “Sim”), não avança: mostra o campo e o botão Continuar.
- **Várias respostas:** botão Continuar; limite de 3 em categorias (toast “Escolha até 3”).
- **Texto:** botão Continuar habilitado só com resposta preenchida. Enter também avança.
- **Dica ao avançar (toast):** em algumas respostas aparece um aviso rápido (coluna “Aviso”).
- Perguntas condicionais só aparecem se a condição for verdadeira, e a barra de progresso considera só as visíveis.
- Depois da última pergunta visível, vai para a tela “Montando o plano”.

| Nº | Bloco | Tipo | Pergunta | Ajuda | Opções | Aparece quando | Aviso (toast) |
|---|---|---|---|---|---|---|---|
| 1 | Sobre você | texto curto | Como podemos te chamar? | Vamos usar o seu nome no app e no seu plano. | Seu primeiro nome ou apelido | sempre |  |
| 2 | Sobre você | escolha única | Você mora no Brasil? |  | Sim / Não | sempre | se “Não”: “Seu plano começa com o passo a passo da VPN” |
| 3 | Sobre você | telefone | Qual é o seu número de WhatsApp? |  | (00) 00000-0000 | sempre |  |
| 4 | Sobre você | escolha única | Atualmente você é CLT, autônoma ou se dedica só à internet? |  | CLT / Autônoma / Me dedico só à internet | sempre |  |
| 5 | Sobre você | escolha única | Qual é, mais ou menos, a sua renda mensal hoje? |  | Não possuo renda no momento / Até R$ 1.500 / De R$ 1.501 a R$ 2.500 / De R$ 2.501 a R$ 3.500 / De R$ 3.501 a R$ 5.000 / Acima de R$ 5.000 | sempre |  |
| 6 | Sobre você | texto longo | Qual é o seu principal objetivo ao entrar no TikTok Shop? |  | Escreva do seu jeito | sempre |  |
| 7 | Seu momento | escolha única | Você já tem conta no TikTok? |  | Sim / Não | sempre | se “Não”: “Seu plano começa criando a sua conta do jeito certo” |
| 8 | Seu momento | escolha única | Quantos seguidores você tem? |  | 0 a 999 / 1.000 ou mais | Q7=Sim | se “0 a 999”: “Sua vitrine aparece quando chegar a 1.000 seguidores” |
| 9 | Seu momento | escolha única | Seu TikTok Shop está ativo? |  | Sim / Ainda não / Pedi e não fui aprovada | Q7=Sim E Q8=1.000 ou mais |  |
| 13 | Seu momento | escolha única | Você já tem produtos na vitrine? |  | Sim / Ainda não | caminho≥3 |  |
| 10 | Seu momento | escolha única | Você já está tentando vender? |  | Ainda não postei vídeo de produto / Postei e não vendi / Já vendi | caminho≥3 E Q13=Sim |  |
| 22 | Seu momento | escolha única | Quanto você ganha de comissão por mês hoje? |  | Nada ainda / Até R$ 500 / De R$ 500 a 3 mil / De R$ 3 a 10 mil / Acima de R$ 10 mil | caminho=4 E Q10=Já vendi |  |
| 11 | Seu perfil | escolha única | Você quer aparecer nos vídeos? | Se quiser aparecer, você recebe os formatos Falado, Terceira pessoa e B-roll. Se não quiser, recebe Terceira pessoa, B-roll e o vídeo de IA pronto. | Sim, quero aparecer / Não quero aparecer | sempre |  |
| 15 | Produtos | escolha única | Tem em casa produtos comprados no TikTok que pode usar para vender? |  | Sim / Não · se “Sim”, aparece campo “Quais produtos?” | sempre |  |
| 17 | Produtos | várias | Quais categorias combinam com você? | Escolha até 3. | Beleza / Casa / Moda / Saúde / Cosméticos / Maquiagem / Skincare / Bebê / Pet / Outras (máx. 3) | sempre |  |
| 18 | Sua rotina e meta | escolha única | Quantas horas por semana você pode produzir? |  | 1 a 2 horas / 3 horas / 4 a 6 horas / Mais de 6 horas | sempre |  |
| 19 | Sua rotina e meta | escolha única | Qual o melhor dia para produzir? |  | Segunda / Terça / Quarta / Quinta / Sexta / Sábado / Domingo | sempre |  |
| 20 | Sua rotina e meta | várias | Qual é a sua maior trava hoje? | Pode marcar mais de uma. | Vergonha / Não sei o que falar / Não sei escolher produto / Falta de tempo / Não sei editar / Postei e não vendi | sempre |  |
| 21 | Sua rotina e meta | escolha única | Qual é a sua meta para os próximos 30 dias? |  | Tenho 1.000 seguidores e quero fazer minha primeira venda / Vendi pouco e quero achar meu produto campeão / Quero escalar mais ainda minhas vendas | caminho>1 |  |

Observações: Q3 (WhatsApp), Q4, Q5 (renda), Q6 e Q22 (comissão por mês) **ficam no formulário para o time comercial**. Elas **não mudam o plano**. A ordem de exibição é a ordem da tabela (Q13 vem antes de Q10).

### 3.3 Regra dos “caminhos” (usada para decidir o que perguntar e quais cards entram)

```js
function caminho(a,k){
  if(a[7]!=='Sim'||a[8]!=='1.000 ou mais')return k?2:1;
  if(a[9]!=='Sim')return 2;
  return a[13]==='Sim'&&(a[10]==='Postei e não vendi'||a[10]==='Já vendi')?4:3;
}
```

Em palavras: sem conta ou menos de 1.000 seguidores → **caminho 1**. Com 1.000+ e Shop não ativo (“Ainda não” ou “Pedi e não fui aprovada”) → **caminho 2**. Shop ativo e (sem produto na vitrine, ou ainda sem vender) → **caminho 3**. Shop ativo, vitrine com produto e (“Postei e não vendi” ou “Já vendi”) → **caminho 4**.

---
## 4. Tela “Montando seu plano personalizado…”

Tela cheia, centralizada. Dura **6 segundos** (no app real, deve esperar a geração do plano; se demorar, a barra para em 95%; se der erro, botão “Tentar de novo” sem perder as respostas).

- Orbe: anel de progresso SVG de 176px (trilho `--surface2`, anel `--brand`, traço 10, ponta arredondada) com um arco giratório de 26px em `--accent-text` ao redor. Dentro, a porcentagem (0% → 100%) atualizada a cada 100 ms.
- Título: **Montando seu plano personalizado…**
- Subtítulo: “Feito com as suas respostas. Só poucos segundos.”
- Quatro linhas que ganham um check, uma a cada 1,5 segundo, nesta ordem: (1) Entendendo o seu momento, (2) Tirando o que você já tem pronto, (3) Escolhendo os melhores produtos virais pro seu perfil, (4) Deixando tudo pronto dentro do seu plano pra você aplicar.
- Ao chegar em 100%: o orbe muda para o estado final, o título vira **“Seu plano personalizado está pronto, {nome}”** e o subtítulo “Tudo o que você precisa está aqui dentro. É só seguir e aplicar.”, e aparece o botão **“Ver meu plano”**, que abre as boas-vindas.

---
## 5. Boas-vindas (obrigatório) e apresentação na tribo

Tela cheia, barra de 4 “stories” no topo (3 vídeos + apresentação) e botão Voltar a partir da segunda.

- **Vídeo 1 de 3 — “Como funciona o seu app”** (Vídeo de boas-vindas). Título da tela: “{nome}, antes de começar, assista”. Botão do player “Toque para assistir” (vira “Assistido ✓”). O botão de baixo fica “Assista para continuar” (desabilitado) até o vídeo terminar; depois vira “Próximo vídeo”. Sem “Pular”. Cada vídeo concluído marca o card V1 como feito no plano.
- **Vídeo 2 de 3 — “Tribo das senhoras”** (Conheça a sua comunidade). Título da tela: “Você não está sozinha”. Botão do player “Toque para assistir” (vira “Assistido ✓”). O botão de baixo fica “Assista para continuar” (desabilitado) até o vídeo terminar; depois vira “Próximo vídeo”. Sem “Pular”. Cada vídeo concluído marca o card V2 como feito no plano.
- **Vídeo 3 de 3 — “Como se tornar uma senhora”** (Sua decisão). Título da tela: “Agora é decisão”. Botão do player “Toque para assistir” (vira “Assistido ✓”). O botão de baixo fica “Assista para continuar” (desabilitado) até o vídeo terminar; depois vira “Me apresentar na tribo”. Sem “Pular”. Cada vídeo concluído marca o card V3 como feito no plano.
- **Último passo — “Se apresente para as senhoras 💗”.** Texto: “É assim que começam as amizades aqui dentro.” Mostra um exemplo (“Oi, senhoras! 🩷 Sou a Carla, de Recife, mãe de duas e trabalho como CLT…”) e um campo para a aluna completar o texto-modelo: “Oi, senhoras! 🩷 / Meu nome é {nome} e sou de [sua cidade]. / Hoje eu [o que você faz da vida]. / Entrei porque quero {objetivo da Q6 ou [seu sonho]}. / Quem aqui também [algo seu para puxar conversa]?”. O botão “Publicar no canal da comunidade” só habilita sem nenhum [colchete] e com mais de 20 caracteres. Ao publicar: toast “Apresentação publicada 🎉”, mostra a mensagem publicada e “Publicado no canal de apresentações 🎉 Volte depois para responder as senhoras.” Botão final “Ver meu plano”.
- Para o dev: definir onde publica (canal da comunidade) e como o vídeo reporta o término.

---
## 6. Mapa do plano (home)

Cabeçalho: eyebrow “MEU PLANO”, título “{nome}, esse é o seu plano”, anel com a % de cards concluídos.

De cima para baixo:
1. Caixa “Porque foi feito personalizado, levando em consideração exatamente em qual momento você está.” (ícone de coração).
2. **Sua próxima etapa** (cartão de destaque): título do próximo card pendente, “{etapa} · {tempo} min” e botão “Começar agora”. Cards marcados “Fazer depois” e as metas longas (B07, B37) não contam como próxima etapa. Quando acaba: “Você concluiu o plano 🎉”.
3. **📅 Revisão de métricas da semana** (aparece para todas): “Uma vez por semana, compare com a semana anterior e saia com o que testar.” + botão “Fazer minha revisão”. Depois de feita: “Feita. Na semana que vem, faça de novo e compare com esta.” + “Rever minha revisão”. (Para o dev: o lembrete reinicia toda semana.)
4. **🔄 Mudou alguma coisa para você?** “Toque em “Mudei de fase” para recalcular o seu plano e personalizar para o momento em que você está. O que você já fez continua marcado.” + botão “Mudei de fase” (ver seção 8).
5. **Meta da semana** (só enquanto o Shop não está liberado, isto é, menos de 1.000 seguidores): “Aquecimento, live de crescimento e b-roll todos os dias até chegar a 1.000 seguidores.” + botões “Marcar o que fiz hoje” (abre B37) e “🎉 Cheguei a 1.000 seguidores”.
6. **Fases em sanfona** (accordion), na ordem: 0 Antes de tudo · 1 Conta e perfil · 2 Crescimento · 3 TikTok Shop · 4 Produto · 5 Conteúdo · 6 Métricas · 7 Rotina · 8 Meta · 9 Informações e ferramentas úteis. Cada fase mostra um selo numerado (vira check quando completa), o nome, “X de Y etapas” e uma seta. Só abre sozinha a fase atual. Dentro, uma linha por card: bolinha (play / check), título e, embaixo, “{min} min”, “Feito · toque para rever”, “Para depois”, “Revisão opcional”, “Importante para você” (B29 quando a trava é “Postei e não vendi”) ou a meta do card. Fases sem nenhum card são escondidas.

Botão “Cheguei a 1.000 seguidores”: libera o Shop no plano (marca B07 como feito) e **acrescenta** à frente do plano os cards de conta (B02–B06), B07 e B37 já marcados como concluídos de acordo com as respostas, e abre a vitrine. Toast “🎉 Vitrine liberada no seu plano”.

---
## 7. Card da etapa (molde único)

Ordem dos blocos na tela, de cima para baixo (ver o protótipo para o visual):
1. Topo: botão “Voltar” (para o Mapa, ou para o card de origem quando a aluna veio de um botão-link) e a barra de etapa (um traço por card da mesma fase).
2. Eyebrow “{Fase} · etapa X de Y”, título (h1) e relógio “Cerca de {min} minutos” (ou a meta do card, ex.: “Meta: 7 dias”, “Todos os dias”, “1 vez por semana”).
3. Aviso (só quando menos de 1.000 seguidores): no B12 aparece “⚠️ O carrinho laranja só entra nos seus vídeos a partir de 1.000 seguidores. Aprenda agora o passo a passo para usar quando chegar lá.”
4. Introdução (quando houver).
5. **Passo a passo** (título “Faça este passo a passo”, ou o título próprio do card). Cada passo é um cartão numerado com título, descrição e botões: **“Já fiz”** (vira “Feito ✓”) ou **“Entendi”** (vira “Entendi ✓”) e, quando o passo tem print, **“Quero o passo a passo”** (abre os prints com círculo vermelho e legenda; vira “Fechar”). Passos de formato têm “Quero fazer esse formato”.
6. Bloco extra do card (ferramenta, exemplos, tabela etc.), com título próprio.
7. **Aula sobre este assunto** (cartões de aula: título e “Módulo N · assista se quiser”). No B18 chama-se “Como ser parceira”.
8. **Precisa de ajuda?** → “Falar com o suporte / Tire sua dúvida no chat do app” (abre o chat do app).
9. **Como saber que fiz certo**: checklist do card (caixas de seleção).
10. Rodapé fixo com dois botões: **“Fazer depois”** (guarda e vai para o próximo) e **“Marque o checklist acima” → “Já fiz ✓”** (só habilita com todo o checklist marcado; depois do concluído vira “Feito ✓ Ir para a próxima”). Embaixo: “Depois: {próximo card}”.

Regras: ao concluir, vai direto para o próximo card pendente da fase seguinte na ordem do plano; se acabou, volta ao Mapa. Nada fica bloqueado: não há cadeado (o antigo bloqueio por 1.000 seguidores não existe mais; só aparece o aviso do B12).

---
## 8. Mudei de fase

Botão no mapa. Abre uma tela com o eyebrow “MEU PLANO”, título “Mudei de fase 🔄” e a explicação:

> **O que é isso?** O seu plano foi feito com as suas respostas. Quando a sua situação muda, responda de novo só estas perguntas. O app recalcula o plano, acrescenta os cards do seu novo momento e mantém tudo o que você já marcou como feito.

Mostra, com as respostas atuais já marcadas, só as perguntas de situação que cabem no momento dela (mesmas regras de exibição do quiz): Q7 conta, Q8 seguidores, Q9 Shop ativo, Q13 vitrine, Q10 tentando vender, Q21 meta, Q11 aparecer. Botões “Recalcular meu plano” e “Cancelar”.

Ao recalcular: o plano é refeito com as novas respostas, e a tela de resultado mostra duas listas: **“Entraram no seu plano”** (✅ + nome do card) e **“Saíram do seu plano”**, mais o texto “Tudo o que você já marcou como feito continua marcado.” (ou “Nenhum card mudou…” se nada mudou) e o botão “Ver meu plano”. Para o dev: guardar as respostas atualizadas no perfil da aluna e **nunca apagar** o progresso (feito, fazer depois, checklists). Cards que saem do plano e já foram feitos continuam no histórico.

Além disso, a pergunta de meta (Q21) também pode ser trocada pelo botão **Mudar minha meta** dentro do card “Seu roteiro de 30 dias” (zera só o progresso das 4 semanas).

---
## 9. Regras do plano: quais cards cada aluna recebe

### 9.1 Os 10 perfis

| Perfil | Nome | Respostas que definem o perfil |
|---|---|---|
| 1 | Do zero, Brasil, sem conta | Q7 = Não (sem conta no TikTok) e Q2 = Sim |
| 2 | Do zero, Brasil, já tem conta (<1.000) | Q7 = Sim e Q8 = 0 a 999 |
| 3 | Do zero, fora do Brasil | Q2 = Não (morando fora do Brasil). A VPN (B01) entra em **qualquer** perfil com Q2 = Não. Aqui o perfil é “do zero” |
| 4 | 1.000 seguidores, Shop ainda não ativo | Q7 = Sim, Q8 = 1.000 ou mais, Q9 = Ainda não |
| 5 | 1.000 seguidores, Shop não aprovado | Q9 = Pedi e não fui aprovada |
| 6 | Shop ativo, sem vitrine | Q9 = Sim e Q13 = Ainda não |
| 7 | Shop ativo, vitrine, não postou | Q9 = Sim, Q13 = Sim e Q10 = Ainda não postei vídeo de produto |
| 8 | Shop ativo, postou e não vendeu | Q13 = Sim e Q10 = Postei e não vendi |
| 9 | Shop ativo, vendeu pouco | Q13 = Sim, Q10 = Já vendi, Q21 = Vendi pouco… |
| 10 | Shop ativo, vende e quer escalar | Q13 = Sim, Q10 = Já vendi, Q21 = Quero escalar mais ainda minhas vendas |

Perfis 1 a 3 → caminho 1; 4 e 5 → caminho 2; 6 e 7 → caminho 3; 8, 9 e 10 → caminho 4. Os perfis 9 e 10 recebem os mesmos cards; só o roteiro de 30 dias muda (pela meta).

### 9.2 Cards por perfil

✓ = o card aparece no plano. Ordem dentro de cada fase = ordem desta tabela. Cards de formato dependem de Q11 (seção 9.3).

| Fase | Card | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Antes de tudo | V1 — Assista: Como funciona o seu app | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Antes de tudo | V2 — Assista: Tribo das senhoras | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Antes de tudo | V3 — Assista: Como se tornar uma senhora | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Antes de tudo | PRES — Se apresente na tribo | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Antes de tudo | B01 — Ligue a VPN para vender no Brasil | · | · | ✓ | · | · | · | · | · | · | · |
| Conta e perfil | B02 — Crie a conta do jeito certo | ✓ | · | ✓ | · | ✓ | · | · | · | · | · |
| Conta e perfil | B03 — Confira a conta que você já tem | · | ✓ | · | ✓ | · | · | · | · | · | · |
| Conta e perfil | B04 — Coloque a foto de perfil certa | ✓ | ✓ | ✓ | · | ✓ | · | · | · | · | · |
| Conta e perfil | B05 — Escolha seu nome e @ | ✓ | ✓ | ✓ | · | ✓ | · | · | · | · | · |
| Conta e perfil | B06 — Crie sua bio magnética | ✓ | ✓ | ✓ | · | ✓ | · | · | · | · | · |
| Crescimento | B07 — Chegue a 1.000 seguidores e libere sua vitrine | ✓ | ✓ | ✓ | · | ✓ | · | · | · | · | · |
| Crescimento | B37 — Meu diário rumo aos 1.000 | ✓ | ✓ | ✓ | · | ✓ | · | · | · | · | · |
| TikTok Shop | B39 — Ganhe comissões com o Linkshare antes dos 1.000 | ✓ | ✓ | ✓ | · | ✓ | · | · | · | · | · |
| TikTok Shop | B09 — Faça seu cadastro de afiliada | ✓ | ✓ | ✓ | ✓ | ✓ | · | · | · | · | · |
| TikTok Shop | B10 — Resolva o cadastro não aprovado | · | · | · | · | ✓ | · | · | · | · | · |
| TikTok Shop | B31 — Conheça o painel de creator e o saque | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| TikTok Shop | B35 — O que você já sabe fazer? | · | · | · | · | · | ✓ | ✓ | ✓ | ✓ | ✓ |
| Produto | B11 — Monte sua vitrine | · | · | · | ✓ | ✓ | ✓ | · | · | · | · |
| Produto | B32 — Auditoria da sua vitrine | · | · | · | · | · | · | ✓ | ✓ | ✓ | ✓ |
| Produto | B33 — Auditoria do seu produto | · | · | · | · | · | ✓ | ✓ | ✓ | ✓ | ✓ |
| Produto | B13 — Escolha o produto campeão | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | · | ✓ | ✓ |
| Produto | B16 — Comprar ou pedir amostra | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | · | · | · |
| Produto | B18 — Conheça a NUMI e ganhe mais comissão | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Conteúdo | B28 — Proteja sua conta de punição | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Conteúdo | B19 — Formato: Falado | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Conteúdo | B40 — Formato: B-roll e POV | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Conteúdo | B41 — Método de multiplicação de vídeos | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Conteúdo | B12 — Como colocar o link do produto no vídeo | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Métricas | B29 — Descubra onde está o erro | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Rotina | B23 — Sua rotina 30-30-30 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Rotina | B36 — Revisão de métricas da semana | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Rotina | B24 — Responda comentários que vendem | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Meta | B26 — Seu roteiro de 30 dias | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Informações e ferramentas úteis | B42 — Tomou punição? Veja o que fazer | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Informações e ferramentas úteis | B38 — Edição de vídeo | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |

### 9.3 Variações por respostas

- **Q11 “Você quer aparecer nos vídeos?”**
  - *Sim, quero aparecer:* recebe **B19 Formato: Falado**, **B21 Formato: em terceira pessoa** e **B40 Formato: B-roll e POV**. Foto de perfil comum (B04: “Escolha uma foto sua”).
  - *Não quero aparecer:* recebe **B21**, **B40**, **B22 Formato: avatar de IA** e **B15 Escolha o produto campeão para seu vídeo com IA** (além do B13 normal). O B04 vira o passo a passo da foto gerada no Gemini e o B05 usa o nome da personagem; o B03 usa a conferência de “pessoa real”.
  - O B-roll aparece duas vezes de propósito (um passo dentro de B21 e o card B40).
- **Q2 = Não:** entra o B01 (VPN) em “Antes de tudo”, em qualquer perfil.
- **Q15 = Sim:** entra o B14 “Audite os produtos que você tem em casa” (só nos perfis 1 a 7).
- **Q8 (<1.000):** o B16 vira “Compre o seu produto 📦” (só comprar, sem amostra); com 1.000+ vira “Comprar ou pedir amostra 📦”. O B13 mostra suas categorias da Q17.
- **Q20 (maior trava) e Q18/Q19:** Q19 é usada no B23 (reservar horários); Q17 nas categorias do B13; Q18 (horas por semana) e Q20 hoje não alteram a lista de cards.
- **Q22 e Q5:** não mudam o plano (ficam para o comercial).
- **Cards em todo plano:** V1, V2, V3, PRES, B18, B28, B41, B12, B29, B23, B36, B24, B26, B42, B38 e B31 (painel de creator).

### 9.4 Listas por caminho (código de referência)

Cada item é `id:fase` (índice da fase). O protótipo monta o plano com estas listas e depois aplica os acréscimos do item 9.2. Reproduza a tabela 9.2 (é o resultado final).

```js
const PLANO={
 1:'B02:1 B03:1 B04:1 B05:1 B06:1 B07:2 B37:2 B09:3 B10:3 B39:3 B31:3 B13:4 B14:4 B15:4 B16:4 B18:4 B28:5 B22:5 B21:5 B19:5 B40:5 B41:5 B12:5 B29:6 B23:7 B36:7 B24:7 B26:8 B42:9 B38:9',
 2:'B09:3 B10:3 B31:3 B13:4 B11:4 B14:4 B15:4 B16:4 B18:4 B28:5 B22:5 B21:5 B19:5 B40:5 B41:5 B12:5 B29:6 B23:7 B36:7 B24:7 B26:8 B42:9 B38:9',
 3:'B35:3 B31:3 B13:4 B11:4 B32:4 B33:4 B14:4 B15:4 B16:4 B18:4 B28:5 B22:5 B21:5 B19:5 B40:5 B41:5 B12:5 B29:6 B23:7 B36:7 B24:7 B26:8 B42:9 B38:9',
 4:'B35:3 B31:3 B13:4 B15:4 B32:4 B33:4 B18:4 B28:5 B22:5 B21:5 B19:5 B40:5 B23:7 B36:7 B41:5 B12:5 B29:6 B24:7 B26:8 B42:9 B38:9'};
```

Acréscimos feitos depois, no código: (a) se a aluna toca “Cheguei a 1.000”, entram B02–B06, B07, B37; (b) Q9 = “Pedi e não fui aprovada” acrescenta B02, B04, B05, B06, B07, B37, B39 e B09; (c) Q9 = “Ainda não” (com conta) acrescenta B03.

---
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
## 11. Catálogo de cards (39)

Cada card abaixo traz: fase, tempo, em quais perfis aparece, introdução, passos (com botões e prints), componentes interativos, aulas, checklist e o **texto exato da tela**. Prints: `assets/{chave}.jpg`; o círculo vermelho é `[x%, y%, largura%, altura%]` em relação ao print. Para a aparência pixel a pixel, abra o card no protótipo.

### V1 — Assista: Como funciona o seu app 🎥

- **Fase:** 0 Antes de tudo  ·  **Tempo:** 3 min
- **Aparece:** perfis 1, 2, 3, 4, 5, 6, 7, 8, 9, 10

**Bloco extra:** ver o texto exato da tela abaixo (a ordem e o comportamento estão no protótipo).

**Checklist (“Como saber que fiz certo”):** ☐ Assisti o vídeo até o fim

<details><summary>Texto exato da tela</summary>

```
Voltar
ANTES DE TUDO · ETAPA 1 DE 5
Assista: Como funciona o seu app 🎥
Cerca de 3 minutos
Como funciona o seu app
Toque para assistir
AULA SOBRE ESTE ASSUNTO
Como o curso funciona
Módulo 1 · assista se quiser
PRECISA DE AJUDA?
Falar com o suporte
Tire sua dúvida no chat do app
COMO SABER QUE FIZ CERTO
Assisti o vídeo até o fim
Fazer depois
Marque o checklist acima
Depois: Assista: Tribo das senhoras 🎥
```
</details>

### V2 — Assista: Tribo das senhoras 🎥

- **Fase:** 0 Antes de tudo  ·  **Tempo:** 3 min
- **Aparece:** perfis 1, 2, 3, 4, 5, 6, 7, 8, 9, 10

**Bloco extra:** ver o texto exato da tela abaixo (a ordem e o comportamento estão no protótipo).

**Checklist (“Como saber que fiz certo”):** ☐ Assisti o vídeo até o fim

<details><summary>Texto exato da tela</summary>

```
Voltar
ANTES DE TUDO · ETAPA 2 DE 5
Assista: Tribo das senhoras 🎥
Cerca de 3 minutos
Tribo das senhoras
Toque para assistir
AULA SOBRE ESTE ASSUNTO
Tribo das senhoras
Módulo 1 · assista se quiser
PRECISA DE AJUDA?
Falar com o suporte
Tire sua dúvida no chat do app
COMO SABER QUE FIZ CERTO
Assisti o vídeo até o fim
Fazer depois
Marque o checklist acima
Depois: Assista: Como se tornar uma senhora 🎥
```
</details>

### V3 — Assista: Como se tornar uma senhora 🎥

- **Fase:** 0 Antes de tudo  ·  **Tempo:** 3 min
- **Aparece:** perfis 1, 2, 3, 4, 5, 6, 7, 8, 9, 10

**Bloco extra:** ver o texto exato da tela abaixo (a ordem e o comportamento estão no protótipo).

**Checklist (“Como saber que fiz certo”):** ☐ Assisti o vídeo até o fim

<details><summary>Texto exato da tela</summary>

```
Voltar
ANTES DE TUDO · ETAPA 3 DE 5
Assista: Como se tornar uma senhora 🎥
Cerca de 3 minutos
Como se tornar uma senhora
Toque para assistir
AULA SOBRE ESTE ASSUNTO
Decisão para se tornar uma senhora
Módulo 1 · assista se quiser
PRECISA DE AJUDA?
Falar com o suporte
Tire sua dúvida no chat do app
COMO SABER QUE FIZ CERTO
Assisti o vídeo até o fim
Fazer depois
Marque o checklist acima
Depois: Se apresente na tribo 💗
```
</details>

### PRES — Se apresente na tribo 💗

- **Fase:** 0 Antes de tudo  ·  **Tempo:** 5 min
- **Aparece:** perfis 1, 2, 3, 4, 5, 6, 7, 8, 9, 10

**Bloco extra:** ver o texto exato da tela abaixo (a ordem e o comportamento estão no protótipo).

**Checklist (“Como saber que fiz certo”):** ☐ Publiquei minha apresentação

<details><summary>Texto exato da tela</summary>

```
Voltar
ANTES DE TUDO · ETAPA 4 DE 5
Se apresente na tribo 💗
Cerca de 5 minutos
Exemplo
Oi, senhoras! 🩷 Sou a Carla, de Recife, mãe de duas e trabalho como CLT. Entrei porque quero uma renda a mais e mais tempo com as minhas filhas. Alguma mãe por aqui pra gente se ajudar?
Agora é a sua vez. Troque o que está entre [colchetes]
 Publicar no canal da comunidade
AULA SOBRE ESTE ASSUNTO
Como acessar a comunidade de avisos MVF
Módulo 2 · assista se quiser
PRECISA DE AJUDA?
Falar com o suporte
Tire sua dúvida no chat do app
COMO SABER QUE FIZ CERTO
Publiquei minha apresentação
Fazer depois
Marque o checklist acima
Depois: Ligue a VPN para vender no Brasil 🌎
```
</details>

### B01 — Ligue a VPN para vender no Brasil 🌎

- **Fase:** 0 Antes de tudo  ·  **Tempo:** 10 min
- **Aparece:** perfis 3  ·  Condição: Q2 = Não (qualquer perfil)

**Passos**

1. **Baixe uma VPN no celular** — ProtonVPN ou Windscribe. A versão gratuita funciona.
2. **Ative a VPN e escolha Brasil** — Siga o print da VPN que você baixou.
   - Conteúdo do passo: ProtonVPN: toque em Brazil[PRINT: Tela da ProtonVPN com a lista de países]1 / Windscribe: 1 toque em Locations e escolha Brazil · 2 ligue no botão[PRINT: Tela da Windscribe]12
3. **Com a VPN ligada, abra o TikTok** — Se for criar a conta, selecione Brasil como país.
4. **Ligue a VPN sempre antes de entrar no TikTok**

**Checklist (“Como saber que fiz certo”):** ☐ A VPN está ligada no Brasil

<details><summary>Texto exato da tela</summary>

```
Voltar
ANTES DE TUDO · ETAPA 5 DE 5
Ligue a VPN para vender no Brasil 🌎
Cerca de 10 minutos
FAÇA ESTE PASSO A PASSO
1
Baixe uma VPN no celular
ProtonVPN ou Windscribe. A versão gratuita funciona.
2
Ative a VPN e escolha Brasil
Siga o print da VPN que você baixou.
ProtonVPN: toque em Brazil
1
Windscribe: 1 toque em Locations e escolha Brazil · 2 ligue no botão
1
2
3
Com a VPN ligada, abra o TikTok
Se for criar a conta, selecione Brasil como país.
4
Ligue a VPN sempre antes de entrar no TikTok
AULA SOBRE ESTE ASSUNTO
Como começar estando fora do Brasil
Módulo 5 · assista se quiser
PRECISA DE AJUDA?
Falar com o suporte
Tire sua dúvida no chat do app
COMO SABER QUE FIZ CERTO
A VPN está ligada no Brasil
Fazer depois
Marque o checklist acima
Depois: Crie a conta do jeito certo
```
</details>

### B02 — Crie a conta do jeito certo

- **Fase:** 1 Conta e perfil  ·  **Tempo:** 20 min
- **Aparece:** perfis 1, 3, 5  ·  Condição: sem conta (Q7 = Não) ou Q9 = Pedi e não fui aprovada

**Passos**

1. **Crie um e-mail novo** — Use esse e-mail somente para o trabalho. É por ele que o TikTok vai se comunicar com você, e você não vai querer perder um e-mail.  _(botões: Já fiz + Quero o passo a passo)_
   - Print 1: `assets/g1.jpg` — “Entre em workspace.google.com/intl/pt-BR/gmail e clique em Criar uma conta.” — círculo vermelho `[5, 74, 15, 13]`
   - Print 2: `assets/g2.jpg` — “Clique em Para uso pessoal.” — círculo vermelho `[54, 35, 35, 14]`
   - Print 3: `assets/g3.jpg` — “Coloque seu nome e sobrenome.” — círculo vermelho `[52, 28, 45, 37]`
   - Print 4: `assets/g4.jpg` — “Coloque suas informações básicas.” — círculo vermelho `[52, 28, 45, 33]`
   - Print 5: `assets/g5.jpg` — “Crie um endereço de e-mail.” — círculo vermelho `[52, 46, 45, 25]`
   - Print 6: `assets/g6.jpg` — “Crie sua senha.” — círculo vermelho `[52, 27, 45, 34]`
   - Print 7: `assets/g7.jpg` — “Siga o passo a passo para confirmar a conta.”
2. **Crie a conta do TikTok com esse e-mail** — Jamais use outra rede social para entrar no TikTok.  _(botões: Já fiz + Quero o passo a passo)_
   - Print 1: `assets/c1.jpg` — “Toque em Criar uma conta.” — círculo vermelho `[35, 84, 30, 4]`
   - Print 2: `assets/c2.jpg` — “Coloque a sua data de nascimento.” — círculo vermelho `[8, 32.5, 84, 5]`
   - Print 3: `assets/c3.jpg` — “Toque em Usar e-mail e use o e-mail que você criou.” — círculo vermelho `[4, 43.5, 28, 8]`
   - Print 4: `assets/c4.jpg` — “Crie uma senha forte.” — círculo vermelho `[6, 25, 88, 11]`
   - Print 5: `assets/c5.jpg` — “Coloque o seu nome.” — círculo vermelho `[6, 53, 88, 15]`
3. **Sua conta precisa ser uma conta pessoal** — Como você criou a conta do zero, ela já nasceu como pessoal. Nunca mude para conta comercial.
4. **Ative a verificação de duas etapas** — Proteja sua conta: é ali que o seu dinheiro vai estar armazenado antes de ser transferido para a sua conta bancária. Recomendo ativar pelo menos 2 formas.  _(botões: Já fiz + Quero o passo a passo)_
   - Print 1: `assets/t1.jpg` — “Toque nos 3 risquinhos.” — círculo vermelho `[88, 18, 10, 9]`
   - Print 2: `assets/t2.jpg` — “Toque em Configurações e privacidade.” — círculo vermelho `[19, 57, 79, 5]`
   - Print 3: `assets/t3.jpg` — “Toque em Segurança e permissões.” — círculo vermelho `[3, 76.5, 94, 5]`
   - Print 4: `assets/t5.jpg` — “Toque em Verificação em duas etapas.” — círculo vermelho `[3, 85.5, 94, 9]`
   - Print 5: `assets/t6.jpg` — “Ative pelo menos 2 formas.” — círculo vermelho `[2, 34.5, 96, 43]`
5. **Leia as diretrizes da comunidade** — Não se preocupe, eu resumi pra você (:

**Checklist (“Como saber que fiz certo”):** ☐ A conta é pessoal · ☐ A verificação em duas etapas está ligada

<details><summary>Texto exato da tela</summary>

```
Voltar
CONTA E PERFIL · ETAPA 1 DE 5
Crie a conta do jeito certo
Cerca de 20 minutos
FAÇA ESTE PASSO A PASSO
1
Crie um e-mail novo
Use esse e-mail somente para o trabalho. É por ele que o TikTok vai se comunicar com você, e você não vai querer perder um e-mail.
Já fiz
Quero o passo a passo
2
Crie a conta do TikTok com esse e-mail
Jamais use outra rede social para entrar no TikTok.
Já fiz
Quero o passo a passo
3
Sua conta precisa ser uma conta pessoal
Como você criou a conta do zero, ela já nasceu como pessoal. Nunca mude para conta comercial.
OK
4
Ative a verificação de duas etapas
Proteja sua conta: é ali que o seu dinheiro vai estar armazenado antes de ser transferido para a sua conta bancária. Recomendo ativar pelo menos 2 formas.
Já fiz
Quero o passo a passo
5
Leia as diretrizes da comunidade
Não se preocupe, eu resumi pra você (:
O que eu não posso fazer
Abrir as diretrizes do TikTok ↗
Já fiz
AULA SOBRE ESTE ASSUNTO
Criando sua conta do jeito certo
Módulo 5 · assista se quiser
PRECISA DE AJUDA?
Falar com o suporte
Tire sua dúvida no chat do app
COMO SABER QUE FIZ CERTO
A conta é pessoal
A verificação em duas etapas está ligada
Fazer depois
Marque o checklist acima
Depois: Confira a conta que você já tem
```
</details>

### B03 — Confira a conta que você já tem

- **Fase:** 1 Conta e perfil  ·  **Tempo:** 10 min
- **Aparece:** perfis 2, 4  ·  Condição: tem conta com menos de 1.000, ou Q9 = Ainda não

**Bloco extra:** ver o texto exato da tela abaixo (a ordem e o comportamento estão no protótipo).

**Checklist (“Como saber que fiz certo”):** ☐ Respondi as 4 perguntas · ☐ Conferi foto, nome, @ e bio

<details><summary>Texto exato da tela</summary>

```
Voltar
CONTA E PERFIL · ETAPA 2 DE 5
Confira a conta que você já tem
Cerca de 10 minutos
RESPONDA SOBRE A SUA CONTA
1
A sua conta é pessoal?
Sim
Não
Quero o passo a passo
2
O público dessa conta é o mesmo que vai comprar de você?
Sim
Não
3
A sua conta está pública?
Sim
Não
Quero o passo a passo
4
A verificação em duas etapas está ligada?
Sim
Não
Quero o passo a passo
Prints ilustrativos. Os reais vêm da equipe.
COMPARE COM O SEU PERFIL
✅ CERTO
Danielle
@danireiscreator
Aqui eu indico meus produtos que mais amo ❤️👇🏻
❌ ERRADO
Loja da Ana
@cremesdabeleza
Creme que acaba com a celulite
Foto
Rosto nítido, boa luz, receptiva
Está certo
Ajustar
Nome
Seu nome ou o da personagem
Está certo
Ajustar
@
Simples e neutro, sem produto nem nicho
Está certo
Ajustar
Bio
Curta, sem nome de produto e sem promessa
Está certo
Ajustar
AULA SOBRE ESTE ASSUNTO
Criando sua conta do jeito certo
Módulo 5 · assista se quiser
PRECISA DE AJUDA?
Falar com o suporte
Tire sua dúvida no chat do app
COMO SABER QUE FIZ CERTO
Respondi as 4 perguntas
Conferi foto, nome, @ e bio
Fazer depois
Marque o checklist acima
Depois: Coloque a foto de perfil certa 📸
```
</details>

### B04 — Coloque a foto de perfil certa 📸

- **Fase:** 1 Conta e perfil  ·  **Tempo:** 10 min
- **Aparece:** perfis 1, 2, 3, 5

**Passos**

1. **Escolha uma foto sua** — Bem iluminada e receptiva. Nunca logotipo de produto.
2. **Troque a foto** — Toque no lápis acima do nome e em Alterar foto.  _(botões: Já fiz + Quero o passo a passo)_
   - Print 1: `assets/t1.jpg` — “Toque no lápis, acima do seu nome.” — círculo vermelho `[3.5, 18, 8, 7]`
   - Print 2: `assets/f2.jpg` — “Toque em Alterar Foto.” — círculo vermelho `[35, 28.5, 30, 5]`
   - Print 3: `assets/None.jpg` — “Escolha a nova foto na sua galeria.”

**Bloco extra — Certo e errado:** ver o texto exato da tela abaixo (a ordem e o comportamento estão no protótipo).

**Checklist (“Como saber que fiz certo”):** ☐ Meu rosto está nítido e com boa luz

<details><summary>Texto exato da tela</summary>

```
Voltar
CONTA E PERFIL · ETAPA 3 DE 5
Coloque a foto de perfil certa 📸
Cerca de 10 minutos
FAÇA ESTE PASSO A PASSO
1
Escolha uma foto sua
Bem iluminada e receptiva. Nunca logotipo de produto.
2
Troque a foto
Toque no lápis acima do nome e em Alterar foto.
Já fiz
Quero o passo a passo
CERTO E ERRADO
✅ CERTO
Seu rosto, com boa luz
❌ ERRADO
Logo de loja ou produto
AULA SOBRE ESTE ASSUNTO
Criando sua conta do jeito certo
Módulo 5 · assista se quiser
PRECISA DE AJUDA?
Falar com o suporte
Tire sua dúvida no chat do app
COMO SABER QUE FIZ CERTO
Meu rosto está nítido e com boa luz
Fazer depois
Marque o checklist acima
Depois: Escolha seu nome e @
```
</details>

### B05 — Escolha seu nome e @

- **Fase:** 1 Conta e perfil  ·  **Tempo:** 10 min
- **Aparece:** perfis 1, 2, 3, 5
- **Componentes interativos:** escolha de @. (Comportamento exato no protótipo.)

**Passos**

1. **Escolha um @ simples e neutro** — Sem nome de produto nem de nicho.  _(botões: Já fiz)_
   - Conteúdo do passo: [PRINT: O @ circulado no perfil][círculo vermelho]
2. **No nome do perfil, use o seu nome** — É o nome que aparece em destaque.  _(botões: Já fiz)_
   - Conteúdo do passo: [PRINT: O nome circulado no perfil][círculo vermelho]
3. **Passo a passo para trocar seu nome e @** — Nome de usuário (@): só pode alterar uma vez a cada 30 dias. Nome: só a cada 7 dias.  _(botões: Já fiz + Quero o passo a passo)_
   - Print 1: `assets/t1.jpg` — “Toque no lápis, acima do seu nome.” — círculo vermelho `[3.5, 18, 8, 7]`
   - Print 2: `assets/f2.jpg` — “Para mudar o nome, toque em Nome. Só dá para alterar a cada 7 dias.” — círculo vermelho `[2, 37, 93, 5.5]`
   - Print 3: `assets/f2.jpg` — “Para mudar o @, toque em Nome de usuário. Só dá para alterar a cada 30 dias.” — círculo vermelho `[2, 45, 93, 7.8]`

**Bloco extra — Toque no @ que você gostou:** ver o texto exato da tela abaixo (a ordem e o comportamento estão no protótipo).

**Checklist (“Como saber que fiz certo”):** ☐ Escolhi meu @ · ☐ Coloquei o nome no perfil

<details><summary>Texto exato da tela</summary>

```
Voltar
CONTA E PERFIL · ETAPA 4 DE 5
Escolha seu nome e @
Cerca de 10 minutos
FAÇA ESTE PASSO A PASSO
1
Escolha um @ simples e neutro
Sem nome de produto nem de nicho.
Já fiz
2
No nome do perfil, use o seu nome
É o nome que aparece em destaque.
Já fiz
3
Passo a passo para trocar seu nome e @
Nome de usuário (@): só pode alterar uma vez a cada 30 dias. Nome: só a cada 7 dias.
Já fiz
Quero o passo a passo
TOQUE NO @ QUE VOCÊ GOSTOU
Seu sobrenome (para montar uma das opções)
@ana.dicas
@anasobrenome
@dicasdaana
@ana.daily
@dailydaana
@ana.rotina
@rotinadaana
@anadicasdaily
Não trave aqui. O @ não precisa ser perfeito.
AULA SOBRE ESTE ASSUNTO
Criando sua conta do jeito certo
Módulo 5 · assista se quiser
PRECISA DE AJUDA?
Falar com o suporte
Tire sua dúvida no chat do app
COMO SABER QUE FIZ CERTO
Escolhi meu @
Coloquei o nome no perfil
Fazer depois
Marque o checklist acima
Depois: Crie sua bio magnética ✨
```
</details>

### B06 — Crie sua bio magnética ✨

- **Fase:** 1 Conta e perfil  ·  **Tempo:** 10 min
- **Aparece:** perfis 1, 2, 3, 5

**Passos**

1. **Escolha um modelo** — Toque no que mais combina com você, ajuste com a sua cara e copie. Bio curta, sem nome de produto e sem promessa.  _(botões: Já fiz)_
   - Conteúdo do passo: Modelo 1Mostro os produtos que eu testo e indico só os que eu AMO✨ Veja minha vitrine👇Modelo 2Mostro os produtos que eu uso e que valem a pena (e os que não) Veja meus favoritos 👇Modelo 3Testo e indico só o que funciona de verdade.Modelo 4Só indico o que eu realmente gosto na minha vitrine 👇Modelo 5Amiga que vai te ajudar a encontrar produtos no precinho aqui 👇🩷Modelo 6comprinhas que valem a pena 🩷✨Modelo 7testando coisas do dia a dia que valem muito a pena! ✨Mas eu só indico o que eu AMO MUITO 🩷Modelo 8Coisinhas que eu uso e indico pras amigas 🩷✨Modelo 9descobrindo produtos bons e indicando o que funciona aqui 💛Modelo 10Sua amiga que te indica os melhores produtinhos 💛✨Edite a sua bio aquiMostro os produtos que eu testo e indico só os que eu AMO✨ Veja minha vitrine👇Copiar minha bio
2. **Copie e cole na bio** — Cole no campo Descrição do seu perfil e salve.  _(botões: Já fiz + Quero o passo a passo)_
   - Print 1: `assets/t1.jpg` — “Toque no lápis, acima do seu nome.” — círculo vermelho `[3.5, 18, 8, 7]`
   - Print 2: `assets/f2.jpg` — “Toque em Descrição, cole a bio que você copiou e salve.” — círculo vermelho `[2, 69, 93, 11.8]`

**Checklist (“Como saber que fiz certo”):** ☐ Colei a bio no meu perfil

<details><summary>Texto exato da tela</summary>

```
Voltar
CONTA E PERFIL · ETAPA 5 DE 5
Crie sua bio magnética ✨
Cerca de 10 minutos
FAÇA ESTE PASSO A PASSO
1
Escolha um modelo
Toque no que mais combina com você, ajuste com a sua cara e copie. Bio curta, sem nome de produto e sem promessa.
MODELO 1
Mostro os produtos que eu testo e indico só os que eu AMO✨ Veja minha vitrine👇
MODELO 2
Mostro os produtos que eu uso e que valem a pena (e os que não) Veja meus favoritos 👇
MODELO 3
Testo e indico só o que funciona de verdade.
MODELO 4
Só indico o que eu realmente gosto na minha vitrine 👇
MODELO 5
Amiga que vai te ajudar a encontrar produtos no precinho aqui 👇🩷
MODELO 6
comprinhas que valem a pena 🩷✨
MODELO 7
testando coisas do dia a dia que valem muito a pena! ✨Mas eu só indico o que eu AMO MUITO 🩷
MODELO 8
Coisinhas que eu uso e indico pras amigas 🩷✨
MODELO 9
descobrindo produtos bons e indicando o que funciona aqui 💛
MODELO 10
Sua amiga que te indica os melhores produtinhos 💛✨
Edite a sua bio aqui
Copiar minha bio
Já fiz
2
Copie e cole na bio
Cole no campo Descrição do seu perfil e salve.
Já fiz
Quero o passo a passo
AULA SOBRE ESTE ASSUNTO
Bio magnética
Módulo 5 · assista se quiser
PRECISA DE AJUDA?
Falar com o suporte
Tire sua dúvida no chat do app
COMO SABER QUE FIZ CERTO
Colei a bio no meu perfil
Fazer depois
Marque o checklist acima
Depois: Chegue a 1.000 seguidores e libere sua vitrine 🚀
```
</details>

### B07 — Chegue a 1.000 seguidores e libere sua vitrine 🚀

- **Fase:** 2 Crescimento  ·  **Tempo:** Meta: 7 dias
- **Aparece:** perfis 1, 2, 3, 5

**Passos**

1. **Faça o aquecimento todos os dias** — Siga a sua rotina 30-30-30.  _(botões: Já fiz)_
   - Conteúdo do passo: Ir para a rotina 30-30-30
2. **Entre em lives de crescimento todos os dias** — É o jeito mais rápido de ganhar os primeiros seguidores.  _(botões: Já fiz + Quero o passo a passo)_
   - Print 1: `assets/s1.jpg` — “Clique na lupa.” — círculo vermelho `[89.5, 19, 8, 34]`
   - Print 2: `assets/s2.jpg` — “Busque por "live de crescimento".” — círculo vermelho `[10.5, 1, 77, 5]`
   - Print 3: `assets/s2.jpg` — “Entre na live e siga o que o apresentador está falando para você ganhar seguidores.” — círculo vermelho `[1.5, 12, 48, 37.5]`
3. **Faça b-rolls da trend "garotas apoiam garotas"** — Para atrair pessoas.  _(botões: Já fiz + Quero o passo a passo)_
   - Print 1: `assets/s1.jpg` — “Clique na lupa.” — círculo vermelho `[89.5, 19, 8, 34]`
   - Print 2: `assets/s3.jpg` — “Escreva "garotas apoiam garotas".” — círculo vermelho `[10.5, 3, 77, 47]`
   - Print 3: `assets/s4.jpg` — “Se inspire nos vídeos e crie o seu próprio.”

**Bloco extra:** ver o texto exato da tela abaixo (a ordem e o comportamento estão no protótipo).

**Checklist (“Como saber que fiz certo”):** ☐ Consegui alcançar meus 1.000 seguidores e liberar minha vitrine

<details><summary>Texto exato da tela</summary>

```
Voltar
CRESCIMENTO · ETAPA 1 DE 2
Chegue a 1.000 seguidores e libere sua vitrine 🚀
Meta: 7 dias
FAÇA ESTE PASSO A PASSO
1
Faça o aquecimento todos os dias
Siga a sua rotina 30-30-30.
Ir para a rotina 30-30-30
Já fiz
2
Entre em lives de crescimento todos os dias
É o jeito mais rápido de ganhar os primeiros seguidores.
Já fiz
Quero o passo a passo
3
Faça b-rolls da trend "garotas apoiam garotas"
Para atrair pessoas.
Já fiz
Quero o passo a passo
Seguidor de live não é cliente: ele ajuda a liberar a vitrine, quem compra chega pelo seu conteúdo. O TikTok pode remover seguidores que considerar artificiais, então o prazo varia.
AULA SOBRE ESTE ASSUNTO
Como conseguir seus 2 mil seguidores
Módulo 9 · assista se quiser
A técnica do aquecimento
Módulo 5 · assista se quiser
PRECISA DE AJUDA?
Falar com o suporte
Tire sua dúvida no chat do app
COMO SABER QUE FIZ CERTO
Consegui alcançar meus 1.000 seguidores e liberar minha vitrine
Fazer depois
Marque o checklist acima
Depois: Meu diário rumo aos 1.000 ✅
```
</details>

### B37 — Meu diário rumo aos 1.000 ✅

- **Fase:** 2 Crescimento  ·  **Tempo:** Todos os dias
- **Aparece:** perfis 1, 2, 3, 5
- **Introdução:** Marque o que você fez hoje. Siga o seu plano normalmente e vá somando seguidores para liberar a vitrine.

**Bloco extra:** ver o texto exato da tela abaixo (a ordem e o comportamento estão no protótipo).

**Checklist (“Como saber que fiz certo”):** ☐ Fiz as 3 ações nos 7 dias

<details><summary>Texto exato da tela</summary>

```
Voltar
CRESCIMENTO · ETAPA 2 DE 2
Meu diário rumo aos 1.000 ✅
Todos os dias
Marque o que você fez hoje. Siga o seu plano normalmente e vá somando seguidores para liberar a vitrine.
Dia 1
Dia 2
Dia 3
Dia 4
Dia 5
Dia 6
Dia 7
Fiz o aquecimento de conta
Entrei em uma live de crescimento
Postei um b-roll da trend
0 de 7 dias completos
Quantos seguidores você tem hoje?
Meta: 1.000 seguidores
PRECISA DE AJUDA?
Falar com o suporte
Tire sua dúvida no chat do app
COMO SABER QUE FIZ CERTO
Fiz as 3 ações nos 7 dias
Fazer depois
Marque o checklist acima
Depois: Faça seu cadastro de afiliada
```
</details>

### B09 — Faça seu cadastro de afiliada

- **Fase:** 3 TikTok Shop  ·  **Tempo:** 20 min
- **Aparece:** perfis 1, 2, 3, 4, 5

**Passos**

1. **Separe os documentos** — CPF, documento com foto (RG ou CNH), seu endereço e uma conta bancária ou chave PIX no seu nome.  _(botões: Já fiz)_
2. **Faça a sua inscrição** — Pelo TikTok Studio, no TikTok Shop para criadores. A aprovação é automática.  _(botões: Já fiz + Quero o passo a passo)_
   - Print 1: `assets/r1.jpg` — “Clique nos 3 risquinhos.” — círculo vermelho `[88.5, 4, 9.5, 13]`
   - Print 2: `assets/r2.jpg` — “Toque em TikTok Studio.” — círculo vermelho `[3, 41, 94, 16]`
   - Print 3: `assets/r3.jpg` — “Toque em TikTok Shop para criadores.” — círculo vermelho `[6, 22, 44, 74]`
   - Print 4: `assets/r11.jpg` — “Toque em Apply (inscrever-se).” — círculo vermelho `[14, 90.5, 74, 6.5]`
3. **Verifique sua identidade e seu endereço** — Primeiro a identidade, com nome e CPF. Depois o endereço, que é a única análise: leva de 1 a 3 dias úteis.  _(botões: Já fiz + Quero o passo a passo)_
   - Print 1: `assets/r5.jpg` — “Toque em Verificar.” — círculo vermelho `[4, 92.5, 92, 7]`
   - Print 2: `assets/r6.jpg` — “Preencha nome, sobrenome, data de nascimento e CPF, iguais aos do documento, e toque em Enviar.” — círculo vermelho `[4, 94, 92, 5.5]`
   - Print 3: `assets/r4.jpg` — “Depois, verifique o seu endereço.” — círculo vermelho `[13, 66, 80, 22]`
4. **Cadastre sua conta ou PIX** — No mesmo CPF do cadastro.  _(botões: Já fiz + Quero o passo a passo)_
   - Print 1: `assets/r1.jpg` — “Clique nos 3 risquinhos.” — círculo vermelho `[88.5, 4, 9.5, 13]`
   - Print 2: `assets/r2.jpg` — “Toque em TikTok Studio.” — círculo vermelho `[3, 41, 94, 16]`
   - Print 3: `assets/r3.jpg` — “Toque em TikTok Shop para criadores.” — círculo vermelho `[6, 22, 44, 74]`
   - Print 4: `assets/r10.jpg` — “Toque em Receita.” — círculo vermelho `[48, 32, 18, 60]`
   - Print 5: `assets/r7.jpg` — “Toque em Definir.” — círculo vermelho `[10, 70, 15, 13]`
   - Print 6: `assets/r8.jpg` — “Toque em Adicionar método de retirada.” — círculo vermelho `[17, 79, 66, 17]`
   - Print 7: `assets/r9.jpg` — “Cadastre sua conta bancária ou seu PIX.” — círculo vermelho `[2, 49, 96, 49]`

**Bloco extra:** ver o texto exato da tela abaixo (a ordem e o comportamento estão no protótipo).

**Checklist (“Como saber que fiz certo”):** ☐ Fiz todo meu cadastro

<details><summary>Texto exato da tela</summary>

```
Voltar
TIKTOK SHOP · ETAPA 1 DE 5
Faça seu cadastro de afiliada
Cerca de 20 minutos
FAÇA ESTE PASSO A PASSO
1
Separe os documentos
CPF, documento com foto (RG ou CNH), seu endereço e uma conta bancária ou chave PIX no seu nome.
Já fiz
2
Faça a sua inscrição
Pelo TikTok Studio, no TikTok Shop para criadores. A aprovação é automática.
Já fiz
Quero o passo a passo
3
Verifique sua identidade e seu endereço
Primeiro a identidade, com nome e CPF. Depois o endereço, que é a única análise: leva de 1 a 3 dias úteis.
Já fiz
Quero o passo a passo
4
Cadastre sua conta ou PIX
No mesmo CPF do cadastro.
Já fiz
Quero o passo a passo
Meu cadastro não foi aprovado
AULA SOBRE ESTE ASSUNTO
Como se cadastrar no TikTok Shop
Módulo 9 · assista se quiser
PRECISA DE AJUDA?
Falar com o suporte
Tire sua dúvida no chat do app
COMO SABER QUE FIZ CERTO
Fiz todo meu cadastro
Fazer depois
Marque o checklist acima
Depois: Resolva o cadastro não aprovado
```
</details>

### B10 — Resolva o cadastro não aprovado

- **Fase:** 3 TikTok Shop  ·  **Tempo:** 10 min
- **Aparece:** perfis 5

**Passos**

1. **Leia o motivo informado pelo TikTok**  _(botões: Já fiz)_
2. **Se tiver opção, corrija e envie de novo**  _(botões: Já fiz)_
3. **Não tem opção de tentar novamente?** — Recomendamos criar uma conta do zero, porque provavelmente a sua conta está com restrição.  _(botões: Já fiz)_
   - Conteúdo do passo: Ver o passo a passo para criar a conta

**Checklist (“Como saber que fiz certo”):** ☐ Reenviei ou vou criar uma nova conta

<details><summary>Texto exato da tela</summary>

```
Voltar
TIKTOK SHOP · ETAPA 2 DE 5
Resolva o cadastro não aprovado
Cerca de 10 minutos
FAÇA ESTE PASSO A PASSO
1
Leia o motivo informado pelo TikTok
Já fiz
2
Se tiver opção, corrija e envie de novo
Já fiz
3
Não tem opção de tentar novamente?
Recomendamos criar uma conta do zero, porque provavelmente a sua conta está com restrição.
Ver o passo a passo para criar a conta
Já fiz
AULA SOBRE ESTE ASSUNTO
Como se cadastrar no TikTok Shop
Módulo 9 · assista se quiser
PRECISA DE AJUDA?
Falar com o suporte
Tire sua dúvida no chat do app
COMO SABER QUE FIZ CERTO
Reenviei ou vou criar uma nova conta
Fazer depois
Marque o checklist acima
Depois: Conheça o painel de creator e o saque 💰
```
</details>

### B31 — Conheça o painel de creator e o saque 💰

- **Fase:** 3 TikTok Shop  ·  **Tempo:** 10 min
- **Aparece:** perfis 1, 2, 3, 4, 5, 6, 7, 8, 9, 10

**Passos**

1. **Abra a Central de Criadores** — 3 risquinhos, TikTok Studio, TikTok Shop para criadores.  _(botões: Já fiz + Quero o passo a passo)_
   - Print 1: `assets/r1.jpg` — “Clique nos 3 risquinhos.” — círculo vermelho `[88.5, 4, 9.5, 13]`
   - Print 2: `assets/r2.jpg` — “Toque em TikTok Studio.” — círculo vermelho `[3, 41, 94, 16]`
   - Print 3: `assets/r3.jpg` — “Toque em TikTok Shop para criadores (Central do Criador).” — círculo vermelho `[6, 22, 44, 74]`
2. **Veja a saúde da sua conta** — Na parte de cima aparece a sua conta e o status dela. O ideal é aparecer Íntegra.  _(botões: Já fiz)_
   - Conteúdo do passo: [PRINT: Status da conta no topo do painel][círculo vermelho]
3. **Acompanhe o seu nível** — Fica logo abaixo. Conforme você sobe de nível, aparece ali.  _(botões: Já fiz)_
   - Conteúdo do passo: [PRINT: Nível no painel][círculo vermelho]
4. **Veja as suas vendas** — Em GMV atribuído, itens vendidos e comissão estimada.  _(botões: Já fiz)_
   - Conteúdo do passo: [PRINT: Vendas no painel][círculo vermelho]
5. **Conheça o kit de ferramentas** — Ali você gerencia a vitrine e os produtos, entra no mercado de produtos, vê a sua receita e troca a conta bancária, vê os convites de colaboração das marcas e acessa desafios, academia e seus benefícios.  _(botões: Já fiz)_
   - Conteúdo do passo: [PRINT: Kit de ferramentas TikTok Shop]
6. **Veja o saque** — Fica dentro de Receita. O TikTok transfere às quartas-feiras.  _(botões: Já fiz + Quero o passo a passo)_
   - Print 1: `assets/r10.jpg` — “No kit de ferramentas, toque em Receita.” — círculo vermelho `[48, 32, 18, 60]`
   - Print 2: `assets/v7.jpg` — “Aqui você vê o seu saldo e o histórico de ganhos.” — círculo vermelho `[3, 3, 94, 57]`
   - Print 3: `assets/r7.jpg` — “Para cadastrar ou trocar a conta, toque em Definir.” — círculo vermelho `[10, 70, 15, 13]`
   - Print 4: `assets/r8.jpg` — “Toque em Adicionar método de retirada.” — círculo vermelho `[17, 79, 66, 17]`
   - Print 5: `assets/r9.jpg` — “Cadastre sua conta bancária ou seu PIX.” — círculo vermelho `[2, 49, 96, 49]`

**Checklist (“Como saber que fiz certo”):** ☐ Entendi como usar o painel

<details><summary>Texto exato da tela</summary>

```
Voltar
TIKTOK SHOP · ETAPA 3 DE 5
Conheça o painel de creator e o saque 💰
Cerca de 10 minutos
FAÇA ESTE PASSO A PASSO
1
Abra a Central de Criadores
3 risquinhos, TikTok Studio, TikTok Shop para criadores.
Já fiz
Quero o passo a passo
2
Veja a saúde da sua conta
Na parte de cima aparece a sua conta e o status dela. O ideal é aparecer Íntegra.
OK
3
Acompanhe o seu nível
Fica logo abaixo. Conforme você sobe de nível, aparece ali.
OK
4
Veja as suas vendas
Em GMV atribuído, itens vendidos e comissão estimada.
OK
5
Conheça o kit de ferramentas
Ali você gerencia a vitrine e os produtos, entra no mercado de produtos, vê a sua receita e troca a conta bancária, vê os convites de colaboração das marcas e acessa desafios, academia e seus benefícios.
OK
6
Veja o saque
Fica dentro de Receita. O TikTok transfere às quartas-feiras.
Já fiz
Quero o passo a passo
PRECISA DE AJUDA?
Falar com o suporte
Tire sua dúvida no chat do app
COMO SABER QUE FIZ CERTO
Entendi como usar o painel
Fazer depois
Marque o checklist acima
Depois: O que você já sabe fazer?
```
</details>

### B35 — O que você já sabe fazer?

- **Fase:** 3 TikTok Shop  ·  **Tempo:** 5 min
- **Aparece:** perfis 6, 7, 8, 9, 10
- **Introdução:** Marque o que você já sabe. No que não souber, toque em “Quero o passo a passo”.
- **Componentes interativos:** checklist. (Comportamento exato no protótipo.)

**Bloco extra:** ver o texto exato da tela abaixo (a ordem e o comportamento estão no protótipo).

**Checklist (“Como saber que fiz certo”):** ☐ Sei fazer tudo desta lista

<details><summary>Texto exato da tela</summary>

```
Voltar
TIKTOK SHOP · ETAPA 4 DE 5
O que você já sabe fazer?
Cerca de 5 minutos
Marque o que você já sabe. No que não souber, toque em “Quero o passo a passo”.
1
Mexer no painel de creator
Já sei Quero o passo a passo
2
Montar a vitrine
Já sei Quero o passo a passo
3
Colocar o link do produto no vídeo
Já sei Quero o passo a passo
4
Pedir amostra reembolsável ou gratuita
Já sei Quero o passo a passo
5
Ver as métricas
Já sei Quero o passo a passo
6
Sacar o dinheiro
Já sei Quero o passo a passo
PRECISA DE AJUDA?
Falar com o suporte
Tire sua dúvida no chat do app
COMO SABER QUE FIZ CERTO
Sei fazer tudo desta lista
Fazer depois
Marque o checklist acima
Depois: Ganhe comissões com o Linkshare antes dos 1.000 seguidores 🔗
```
</details>

### B39 — Ganhe comissões com o Linkshare antes dos 1.000 seguidores 🔗

- **Fase:** 3 TikTok Shop  ·  **Tempo:** 10 min
- **Aparece:** perfis 1, 2, 3, 5
- **Introdução:** O Linkshare é um link de produto ligado à sua conta. Você envia no WhatsApp, Instagram, Facebook ou TikTok e ganha comissão quando a compra vem por ele.

**Passos**

1. **Faça a verificação de idade** — Sem ela aprovada, o link funciona como um link comum e não paga comissão. Se já tinha gerado um link, gere de novo depois da aprovação.  _(botões: Já fiz + Quero o passo a passo)_
   - Print 1: `assets/r12.jpg` — “Toque em Verificar.” — círculo vermelho `[16, 67, 68, 8]`
2. **Escolha o produto certo** — Escolha pelas métricas antes de divulgar. É também o próximo passo do seu plano.  _(botões: Já fiz)_
   - Conteúdo do passo: Ir para a escolha do produto
3. **Gere e compartilhe o seu link** — Em Perfil, Central do Criador, escolha o produto que quer recomendar.  _(botões: Já fiz + Quero o passo a passo)_
   - Print 1: `assets/r1.jpg` — “Clique nos 3 risquinhos.” — círculo vermelho `[88.5, 4, 9.5, 13]`
   - Print 2: `assets/r2.jpg` — “Toque em TikTok Studio.” — círculo vermelho `[3, 41, 94, 16]`
   - Print 3: `assets/r3.jpg` — “Toque em TikTok Shop para criadores (Central do Criador).” — círculo vermelho `[6, 22, 44, 74]`
   - Print 4: `assets/v1.jpg` — “Clique em Mercado de produtos.” — círculo vermelho `[48, 32, 18, 52]`
   - Print 5: `assets/v2.jpg` — “Selecione o produto.” — círculo vermelho `[3, 69, 94, 30]`
   - Print 6: `assets/v3.jpg` — “Clique em Compartilhar.” — círculo vermelho `[3, 90.5, 46, 8.5]`
   - Print 7: `assets/v4.jpg` — “Clique em Copiar link. O produto vai direto para a sua vitrine.” — círculo vermelho `[3, 80.5, 16, 16]`
4. **No vídeo, peça o comentário** — Quando criar conteúdo desse produto, na chamada para ação, peça para a pessoa comentar que você envia o link de compra no direct.  _(botões: Já fiz)_
5. **Veja os seus produtos** — Dentro de Mercado de produtos, em Gerenciar.  _(botões: Já fiz + Quero o passo a passo)_
   - Print 1: `assets/r1.jpg` — “Clique nos 3 risquinhos.” — círculo vermelho `[88.5, 4, 9.5, 13]`
   - Print 2: `assets/r2.jpg` — “Toque em TikTok Studio.” — círculo vermelho `[3, 41, 94, 16]`
   - Print 3: `assets/r3.jpg` — “Toque em TikTok Shop para criadores (Central do Criador).” — círculo vermelho `[6, 22, 44, 74]`
   - Print 4: `assets/v1.jpg` — “Clique em Mercado de produtos.” — círculo vermelho `[48, 32, 18, 52]`
   - Print 5: `assets/v5.jpg` — “Clique em Gerenciar.” — círculo vermelho `[51, 7, 22, 13]`
   - Print 6: `assets/v6.jpg` — “Aqui ficam os seus produtos.” — círculo vermelho `[3, 69, 94, 30]`
6. **Acompanhe os resultados** — Na Central do Criador você vê pedidos, produtos vendidos e comissão estimada.  _(botões: Já fiz)_

**Bloco extra — Como a comissão é calculada:** ver o texto exato da tela abaixo (a ordem e o comportamento estão no protótipo).

**Checklist (“Como saber que fiz certo”):** ☐ Fiz a verificação e compartilhei meu primeiro link

<details><summary>Texto exato da tela</summary>

```
Voltar
TIKTOK SHOP · ETAPA 5 DE 5
Ganhe comissões com o Linkshare antes dos 1.000 seguidores 🔗
Cerca de 10 minutos
O Linkshare é um link de produto ligado à sua conta. Você envia no WhatsApp, Instagram, Facebook ou TikTok e ganha comissão quando a compra vem por ele.
FAÇA ESTE PASSO A PASSO
1
Faça a verificação de idade
Sem ela aprovada, o link funciona como um link comum e não paga comissão. Se já tinha gerado um link, gere de novo depois da aprovação.
Já fiz
Quero o passo a passo
2
Escolha o produto certo
Escolha pelas métricas antes de divulgar. É também o próximo passo do seu plano.
Ir para a escolha do produto
Já fiz
3
Gere e compartilhe o seu link
Em Perfil, Central do Criador, escolha o produto que quer recomendar.
Já fiz
Quero o passo a passo
4
No vídeo, peça o comentário
Quando criar conteúdo desse produto, na chamada para ação, peça para a pessoa comentar que você envia o link de compra no direct.
Já fiz
5
Veja os seus produtos
Dentro de Mercado de produtos, em Gerenciar.
Já fiz
Quero o passo a passo
6
Acompanhe os resultados
Na Central do Criador você vê pedidos, produtos vendidos e comissão estimada.
Já fiz
COMO A COMISSÃO É CALCULADA
Comprou o produto que você enviou: em geral, 100% da comissão
Comprou outro produto pelo seu link: em geral, cerca de 50%
Vale para compras em até 14 dias depois do clique
Só conta pedido concluído, sem cancelamento ou reembolso
Cada link vale por até 100 dias
Ler o guia oficial do TikTok ↗
PRECISA DE AJUDA?
Falar com o suporte
Tire sua dúvida no chat do app
COMO SABER QUE FIZ CERTO
Fiz a verificação e compartilhei meu primeiro link
Fazer depois
Marque o checklist acima
Depois: Monte sua vitrine 🛒
```
</details>

### B11 — Monte sua vitrine 🛒

- **Fase:** 4 Produto  ·  **Tempo:** 10 min
- **Aparece:** perfis 4, 5, 6
- **Introdução:** A vitrine é a sua loja dentro do TikTok: é onde ficam os produtos que você vende.

**Passos**

1. **Escolha o produto certo** — Escolha pelas métricas antes de colocar na vitrine.  _(botões: Já fiz)_
   - Conteúdo do passo: Ir para a escolha do produto
2. **Adicione à vitrine** — Pelo TikTok Shop para criadores, no Mercado de produtos.  _(botões: Já fiz + Quero o passo a passo)_
   - Print 1: `assets/r1.jpg` — “Clique nos 3 risquinhos.” — círculo vermelho `[88.5, 4, 9.5, 13]`
   - Print 2: `assets/r2.jpg` — “Toque em TikTok Studio.” — círculo vermelho `[3, 41, 94, 16]`
   - Print 3: `assets/r3.jpg` — “Abra o TikTok Shop para criadores.” — círculo vermelho `[6, 22, 44, 74]`
   - Print 4: `assets/v1.jpg` — “Entre no Mercado de produtos.” — círculo vermelho `[48, 32, 18, 52]`
   - Print 5: `assets/v5.jpg` — “Pesquise o produto escolhido.” — círculo vermelho `[3, 26, 94, 17]`
   - Print 6: `assets/w1.jpg` — “Quando escolher o produto, clique em Adicionar. Ele vai direto para a vitrine.” — círculo vermelho `[3, 93, 48, 6]`
3. **Confira a sua vitrine** — Pelo botão Vitrine no seu perfil.  _(botões: Já fiz + Quero o passo a passo)_
   - Print 1: `assets/w2.jpg` — “No seu perfil, clique em Vitrine.” — círculo vermelho `[66, 66, 22, 14]`

**Checklist (“Como saber que fiz certo”):** ☐ O produto está na minha vitrine

<details><summary>Texto exato da tela</summary>

```
Voltar
PRODUTO · ETAPA 1 DE 8
Monte sua vitrine 🛒
Cerca de 10 minutos
A vitrine é a sua loja dentro do TikTok: é onde ficam os produtos que você vende.
FAÇA ESTE PASSO A PASSO
1
Escolha o produto certo
Escolha pelas métricas antes de colocar na vitrine.
Ir para a escolha do produto
Já fiz
2
Adicione à vitrine
Pelo TikTok Shop para criadores, no Mercado de produtos.
Já fiz
Quero o passo a passo
3
Confira a sua vitrine
Pelo botão Vitrine no seu perfil.
Já fiz
Quero o passo a passo
AULA SOBRE ESTE ASSUNTO
Como criar sua vitrine no perfil e adicionar produtos
Módulo 9 · assista se quiser
PRECISA DE AJUDA?
Falar com o suporte
Tire sua dúvida no chat do app
COMO SABER QUE FIZ CERTO
O produto está na minha vitrine
Fazer depois
Marque o checklist acima
Depois: Escolha o produto campeão 🏆
```
</details>

### B13 — Escolha o produto campeão 🏆

- **Fase:** 4 Produto  ·  **Tempo:** 10 min
- **Aparece:** perfis 1, 2, 3, 4, 5, 6, 7, 9, 10
- **Introdução:** Se você está começando, escolha no máximo 3 produtos. Grave pelo menos 20 vídeos de um produto antes de trocar.

**Passos**

1. **Veja a sua categoria** — É nela que você vai pesquisar.  _(botões: Já fiz)_
   - Conteúdo do passo: Você marcou: Beleza, Casa. No Kalodata, busque categorias relacionadas com isso.
2. **Crie sua conta no Kalodata** — Na conta gratuita você tem 10 pesquisas por dia.  _(botões: Já fiz + Quero o passo a passo)_
   - Print 1: `assets/k1.jpg` — “Baixe o app Kalodata no seu celular.”
   - Print 2: `assets/k2.jpg` — “Cadastre-se com o seu e-mail.” — círculo vermelho `[5, 77, 90, 20]`
3. **Veja os 10 que mais venderam na semana** — De graça, você vê os 10 top produtos da categoria nos últimos 7 dias.  _(botões: Já fiz + Quero o passo a passo)_
   - Print 1: `assets/k3.jpg` — “Ao lado de Top produtos, toque em Mais. Confira se no topo está Brasil.” — círculo vermelho `[81, 63, 16, 8]`
   - Print 2: `assets/k4.jpg` — “Toque em Categorias.” — círculo vermelho `[28, 43, 26, 7]`
   - Print 3: `assets/k5.jpg` — “Selecione a sua categoria.”
   - Print 4: `assets/k4.jpg` — “Agora toque em Últimos 30 dias.” — círculo vermelho `[55, 43, 33, 7]`
   - Print 5: `assets/k6.jpg` — “Mude para Últimos 7 dias.” — círculo vermelho `[2, 45, 96, 12]`
4. **Filtre pela afinidade** — Desses 10, qual você se identifica em divulgar e qual o seu público teria mais chance de comprar?  _(botões: Já fiz)_
   - Conteúdo do passo: 💡ExemploPode aparecer roupa íntima, tapa peito ou sutiã que não faz sentido para você divulgar, ou que o seu público não compraria.
5. **Veja se tem valor agregado** — Parece mais caro do que custa? Está mais barato no TikTok do que na loja? Pergunte isso para cada produto.  _(botões: Já fiz)_
6. **Pesquise o nome no TikTok Shop** — Anote o nome do produto que viu no Kalodata e pesquise por ele.  _(botões: Já fiz)_
   - Conteúdo do passo: [PRINT: Busca no mercado de produtos][círculo vermelho]
7. **Escolha a melhor loja** — O mesmo produto pode ter vários fornecedores. Fique com a loja com mais avaliações, estoque e entregas. Menos de 50 vendas e nenhuma avaliação, não afilie.  _(botões: Já fiz + Quero o passo a passo)_
   - Print 1: `assets/k7.jpg` — “No produto, olhe a nota, as avaliações e quantos foram vendidos.” — círculo vermelho `[3, 85, 64, 11]`
   - Print 2: `assets/k8.jpg` — “Em Avaliações, role até a loja e veja as vendas e as entregas.” — círculo vermelho `[3, 10, 94, 82]`
8. **Confira as métricas do produto** — Estoque e números ficam nos detalhes da promoção.  _(botões: Já fiz + Quero o passo a passo)_
   - Print 1: `assets/k9.jpg` — “No produto, toque nas duas setinhas, onde aparece Ganhe por venda.” — círculo vermelho `[2, 62, 96, 28]`
   - Print 2: `assets/k10.jpg` — “Veja quantos produtos a loja tem em estoque.” — círculo vermelho `[68, 13, 26, 39]`
   - Print 3: `assets/k11.jpg` — “Role e veja as métricas do produto nos últimos 7 dias.” — círculo vermelho `[2, 29, 95, 68]`
9. **Na dúvida, qual link colocar?** — Teste o mais barato. Se a loja ou as métricas forem ruins, teste o que está anunciado e depois o da loja mais forte.  _(botões: Já fiz)_

**Bloco extra — Ferramenta: confira os números (últimos 7 dias):** ver o texto exato da tela abaixo (a ordem e o comportamento estão no protótipo).

**Checklist (“Como saber que fiz certo”):** ☐ Passei o produto pelos critérios

<details><summary>Texto exato da tela</summary>

```
Voltar
PRODUTO · ETAPA 2 DE 8
Escolha o produto campeão 🏆
Cerca de 10 minutos
Se você está começando, escolha no máximo 3 produtos. Grave pelo menos 20 vídeos de um produto antes de trocar.
FAÇA ESTE PASSO A PASSO
1
Veja a sua categoria
É nela que você vai pesquisar.
Você marcou: Beleza, Casa. No Kalodata, busque categorias relacionadas com isso.
Já fiz
2
Crie sua conta no Kalodata
Na conta gratuita você tem 10 pesquisas por dia.
Já fiz
Quero o passo a passo
3
Veja os 10 que mais venderam na semana
De graça, você vê os 10 top produtos da categoria nos últimos 7 dias.
Já fiz
Quero o passo a passo
4
Filtre pela afinidade
Desses 10, qual você se identifica em divulgar e qual o seu público teria mais chance de comprar?
💡
Exemplo
Pode aparecer roupa íntima, tapa peito ou sutiã que não faz sentido para você divulgar, ou que o seu público não compraria.
Já fiz
5
Veja se tem valor agregado
Parece mais caro do que custa? Está mais barato no TikTok do que na loja? Pergunte isso para cada produto.
Já fiz
6
Pesquise o nome no TikTok Shop
Anote o nome do produto que viu no Kalodata e pesquise por ele.
Já fiz
7
Escolha a melhor loja
O mesmo produto pode ter vários fornecedores. Fique com a loja com mais avaliações, estoque e entregas. Menos de 50 vendas e nenhuma avaliação, não afilie.
Já fiz
Quero o passo a passo
8
Confira as métricas do produto
Estoque e números ficam nos detalhes da promoção.
Já fiz
Quero o passo a passo
9
Na dúvida, qual link colocar?
Teste o mais barato. Se a loja ou as métricas forem ruins, teste o que está anunciado e depois o da loja mais forte.
Já fiz
FERRAMENTA: CONFIRA OS NÚMEROS (ÚLTIMOS 7 DIAS)
CTR (%)
Conversão (%)
Criadores vendendo
Conversão = quem comprou dividido por quem pôs no carrinho. No TikTok, divida Pedidos por Usuários que adicionaram ao carrinho. Nenhuma métrica decide sozinha: olhe o conjunto.
AULA SOBRE ESTE ASSUNTO
Como buscar produtos campeões
Módulo 9 · assista se quiser
Critérios para escolher seu produto
Módulo 3 · assista se quiser
PRECISA DE AJUDA?
Falar com o suporte
Tire sua dúvida no chat do app
COMO SABER QUE FIZ CERTO
Passei o produto pelos critérios
Fazer depois
Marque o checklist acima
Depois: Audite os produtos que você tem em casa 🏠
```
</details>

### B14 — Audite os produtos que você tem em casa 🏠

- **Fase:** 4 Produto  ·  **Tempo:** 10 min
- **Aparece:** Q15 = Sim (perfis 1 a 7)
- **Introdução:** Só vale para produto que você realmente tem em casa.

**Passos**

1. **Procure o mesmo produto no TikTok Shop** — Não importa que seja de loja diferente, mas precisa ser exatamente o mesmo produto, senão você vai tomar restrição.  _(botões: Já fiz + Quero o passo a passo)_
   - Print 1: `assets/r1.jpg` — “Clique nos 3 risquinhos.” — círculo vermelho `[88.5, 4, 9.5, 13]`
   - Print 2: `assets/r2.jpg` — “Toque em TikTok Studio.” — círculo vermelho `[3, 41, 94, 16]`
   - Print 3: `assets/r3.jpg` — “Abra o TikTok Shop para criadores.” — círculo vermelho `[6, 22, 44, 74]`
   - Print 4: `assets/v1.jpg` — “Entre no Mercado de produtos.” — círculo vermelho `[48, 32, 18, 52]`
   - Print 5: `assets/v5.jpg` — “Pesquise o produto escolhido.” — círculo vermelho `[3, 26, 94, 17]`
2. **Passe o produto pelo filtro** — Veja afinidade, valor agregado, loja e métricas.  _(botões: Já fiz)_
   - Conteúdo do passo: Ver o filtro do produto campeão
3. **Se passou no filtro, você pode usar** — Se não passou, escolha outro pelo produto campeão.  _(botões: Já fiz)_

**Checklist (“Como saber que fiz certo”):** ☐ Escolhi meu primeiro produto

<details><summary>Texto exato da tela</summary>

```
Voltar
PRODUTO · ETAPA 3 DE 8
Audite os produtos que você tem em casa 🏠
Cerca de 10 minutos
Só vale para produto que você realmente tem em casa.
FAÇA ESTE PASSO A PASSO
1
Procure o mesmo produto no TikTok Shop
Não importa que seja de loja diferente, mas precisa ser exatamente o mesmo produto, senão você vai tomar restrição.
Já fiz
Quero o passo a passo
2
Passe o produto pelo filtro
Veja afinidade, valor agregado, loja e métricas.
Ver o filtro do produto campeão
Já fiz
3
Se passou no filtro, você pode usar
Se não passou, escolha outro pelo produto campeão.
Já fiz
AULA SOBRE ESTE ASSUNTO
Critérios para escolher seu produto
Módulo 3 · assista se quiser
PRECISA DE AJUDA?
Falar com o suporte
Tire sua dúvida no chat do app
COMO SABER QUE FIZ CERTO
Escolhi meu primeiro produto
Fazer depois
Marque o checklist acima
Depois: Escolha o produto campeão para seu vídeo com IA 👗
```
</details>

### B15 — Escolha o produto campeão para seu vídeo com IA 👗

- **Fase:** 4 Produto  ·  **Tempo:** 10 min
- **Aparece:** Q11 = Não quero aparecer (além do B13)
- **Introdução:** Recomendo escolher somente roupas e moda feminina. Se você está começando, no máximo 3 produtos.

**Passos**

1. **Escolha roupas e moda feminina** — No Kalodata, busque categorias relacionadas a isso.  _(botões: Já fiz)_
   - Conteúdo do passo: 💡Por que roupa?Os vídeos de IA que mais vendem e entregam no TikTok são os que não falam e mostram a roupa sendo usada.
2. **Crie sua conta no Kalodata** — Na conta gratuita você tem 10 pesquisas por dia.  _(botões: Já fiz + Quero o passo a passo)_
   - Print 1: `assets/k1.jpg` — “Baixe o app Kalodata no seu celular.”
   - Print 2: `assets/k2.jpg` — “Cadastre-se com o seu e-mail.” — círculo vermelho `[5, 77, 90, 20]`
3. **Veja os 10 que mais venderam na semana** — De graça, você vê os 10 top produtos da categoria nos últimos 7 dias.  _(botões: Já fiz + Quero o passo a passo)_
   - Print 1: `assets/k3.jpg` — “Ao lado de Top produtos, toque em Mais. Confira se no topo está Brasil.” — círculo vermelho `[81, 63, 16, 8]`
   - Print 2: `assets/k4.jpg` — “Toque em Categorias.” — círculo vermelho `[28, 43, 26, 7]`
   - Print 3: `assets/k5.jpg` — “Selecione a sua categoria.”
   - Print 4: `assets/k4.jpg` — “Agora toque em Últimos 30 dias.” — círculo vermelho `[55, 43, 33, 7]`
   - Print 5: `assets/k6.jpg` — “Mude para Últimos 7 dias.” — círculo vermelho `[2, 45, 96, 12]`
4. **Filtre pela afinidade** — Desses 10, qual você se identifica em divulgar e qual o seu público teria mais chance de comprar?  _(botões: Já fiz)_
   - Conteúdo do passo: 💡ExemploPode aparecer roupa íntima, tapa peito ou sutiã que não faz sentido para você divulgar, ou que o seu público não compraria.
5. **Veja se tem valor agregado** — Parece mais caro do que custa? Está mais barato no TikTok do que na loja? Pergunte isso para cada produto.  _(botões: Já fiz)_
6. **Pesquise o nome no TikTok Shop** — Anote o nome do produto que viu no Kalodata e pesquise por ele.  _(botões: Já fiz)_
   - Conteúdo do passo: [PRINT: Busca no mercado de produtos][círculo vermelho]
7. **Escolha a melhor loja** — O mesmo produto pode ter vários fornecedores. Fique com a loja com mais avaliações, estoque e entregas. Menos de 50 vendas e nenhuma avaliação, não afilie.  _(botões: Já fiz + Quero o passo a passo)_
   - Print 1: `assets/k7.jpg` — “No produto, olhe a nota, as avaliações e quantos foram vendidos.” — círculo vermelho `[3, 85, 64, 11]`
   - Print 2: `assets/k8.jpg` — “Em Avaliações, role até a loja e veja as vendas e as entregas.” — círculo vermelho `[3, 10, 94, 82]`
8. **Confira as métricas do produto** — Estoque e números ficam nos detalhes da promoção.  _(botões: Já fiz + Quero o passo a passo)_
   - Print 1: `assets/k9.jpg` — “No produto, toque nas duas setinhas, onde aparece Ganhe por venda.” — círculo vermelho `[2, 62, 96, 28]`
   - Print 2: `assets/k10.jpg` — “Veja quantos produtos a loja tem em estoque.” — círculo vermelho `[68, 13, 26, 39]`
   - Print 3: `assets/k11.jpg` — “Role e veja as métricas do produto nos últimos 7 dias.” — círculo vermelho `[2, 29, 95, 68]`
9. **Na dúvida, qual link colocar?** — Teste o mais barato. Se a loja ou as métricas forem ruins, teste o que está anunciado e depois o da loja mais forte.  _(botões: Já fiz)_
10. **Salve as fotos do produto** — Use as fotos que a marca disponibilizou no próprio produto. Elas vão criar o seu vídeo.  _(botões: Já fiz)_
   - Conteúdo do passo: [PRINT: Fotos da marca na página do produto]
11. **Crie o seu vídeo** — Com as fotos salvas, é só ir para a PostIQ.  _(botões: Já fiz)_
   - Conteúdo do passo: Criar meu vídeo de IA influencer em 5 cliques <https://www.postiq.com.br>

**Bloco extra — Ferramenta: confira os números (últimos 7 dias):** ver o texto exato da tela abaixo (a ordem e o comportamento estão no protótipo).

**Checklist (“Como saber que fiz certo”):** ☐ Escolhi meu produto e salvei as fotos

<details><summary>Texto exato da tela</summary>

```
Voltar
PRODUTO · ETAPA 4 DE 8
Escolha o produto campeão para seu vídeo com IA 👗
Cerca de 10 minutos
Recomendo escolher somente roupas e moda feminina. Se você está começando, no máximo 3 produtos.
FAÇA ESTE PASSO A PASSO
1
Escolha roupas e moda feminina
No Kalodata, busque categorias relacionadas a isso.
💡
Por que roupa?
Os vídeos de IA que mais vendem e entregam no TikTok são os que não falam e mostram a roupa sendo usada.
Já fiz
2
Crie sua conta no Kalodata
Na conta gratuita você tem 10 pesquisas por dia.
Já fiz
Quero o passo a passo
3
Veja os 10 que mais venderam na semana
De graça, você vê os 10 top produtos da categoria nos últimos 7 dias.
Já fiz
Quero o passo a passo
4
Filtre pela afinidade
Desses 10, qual você se identifica em divulgar e qual o seu público teria mais chance de comprar?
💡
Exemplo
Pode aparecer roupa íntima, tapa peito ou sutiã que não faz sentido para você divulgar, ou que o seu público não compraria.
Já fiz
5
Veja se tem valor agregado
Parece mais caro do que custa? Está mais barato no TikTok do que na loja? Pergunte isso para cada produto.
Já fiz
6
Pesquise o nome no TikTok Shop
Anote o nome do produto que viu no Kalodata e pesquise por ele.
Já fiz
7
Escolha a melhor loja
O mesmo produto pode ter vários fornecedores. Fique com a loja com mais avaliações, estoque e entregas. Menos de 50 vendas e nenhuma avaliação, não afilie.
Já fiz
Quero o passo a passo
8
Confira as métricas do produto
Estoque e números ficam nos detalhes da promoção.
Já fiz
Quero o passo a passo
9
Na dúvida, qual link colocar?
Teste o mais barato. Se a loja ou as métricas forem ruins, teste o que está anunciado e depois o da loja mais forte.
Já fiz
10
Salve as fotos do produto
Use as fotos que a marca disponibilizou no próprio produto. Elas vão criar o seu vídeo.
Já fiz
11
Crie o seu vídeo
Com as fotos salvas, é só ir para a PostIQ.
Criar meu vídeo de IA influencer em 5 cliques
Já fiz
FERRAMENTA: CONFIRA OS NÚMEROS (ÚLTIMOS 7 DIAS)
CTR (%)
Conversão (%)
Criadores vendendo
Conversão = quem comprou dividido por quem pôs no carrinho. No TikTok, divida Pedidos por Usuários que adicionaram ao carrinho. Nenhuma métrica decide sozinha: olhe o conjunto.
PRECISA DE AJUDA?
Falar com o suporte
Tire sua dúvida no chat do app
COMO SABER QUE FIZ CERTO
Escolhi meu produto e salvei as fotos
Fazer depois
Marque o checklist acima
Depois: Comprar ou pedir amostra 📦
```
</details>

### B16 — Comprar ou pedir amostra 📦

- **Fase:** 4 Produto  ·  **Tempo:** 10 min
- **Aparece:** perfis 1, 2, 3, 4, 5, 6, 7
- **Introdução:** Escolha um caminho: comprar o produto ou pedir amostra.

**Passos**

1. **Se for comprar** — Compre uma unidade de um produto que passou no filtro.  _(botões: Entendi)_
2. **Se for pedir amostra reembolsável** — Você paga, cria o conteúdo, bate a meta da marca e recebe o dinheiro de volta.  _(botões: Entendi)_
3. **Se for pedir amostra gratuita** — Geralmente dão a partir do nível 1, ou seja, você precisa já ter faturado alguma coisa.  _(botões: Entendi)_
4. **Antes de pedir, leia as condições** — Recebeu a amostra, tem que postar, ou você pode ser punida.  _(botões: Entendi)_

**Checklist (“Como saber que fiz certo”):** ☐ Pedi ou comprei o produto

<details><summary>Texto exato da tela</summary>

```
Voltar
PRODUTO · ETAPA 5 DE 8
Comprar ou pedir amostra 📦
Cerca de 10 minutos
Escolha um caminho: comprar o produto ou pedir amostra.
FAÇA ESTE PASSO A PASSO
1
Se for comprar
Compre uma unidade de um produto que passou no filtro.
Entendi
2
Se for pedir amostra reembolsável
Você paga, cria o conteúdo, bate a meta da marca e recebe o dinheiro de volta.
Entendi
3
Se for pedir amostra gratuita
Geralmente dão a partir do nível 1, ou seja, você precisa já ter faturado alguma coisa.
Entendi
4
Antes de pedir, leia as condições
Recebeu a amostra, tem que postar, ou você pode ser punida.
Entendi
AULA SOBRE ESTE ASSUNTO
Amostras reembolsáveis e gratuita
Módulo 9 · assista se quiser
Como pedir suas amostras na prática
Módulo 9 · assista se quiser
PRECISA DE AJUDA?
Falar com o suporte
Tire sua dúvida no chat do app
COMO SABER QUE FIZ CERTO
Pedi ou comprei o produto
Fazer depois
Marque o checklist acima
Depois: Conheça a NUMI e ganhe mais comissão como parceira 🩷
```
</details>

### B18 — Conheça a NUMI e ganhe mais comissão como parceira 🩷

- **Fase:** 4 Produto  ·  **Tempo:** 5 min
- **Aparece:** perfis 1, 2, 3, 4, 5, 6, 7, 8, 9, 10
- **Introdução:** A NUMI é uma marca exclusiva MVF. Nossas alunas e mentoradas ganham mais comissão, premiações e plano de carreira.
- **Componentes interativos:** seletor aluna/mentorada (desconto NUMI). (Comportamento exato no protótipo.)

**Passos**

1. **Pegue o seu desconto** — Você tem 20% de desconto como aluna. Use o código no site www.usenumi.com.br.  _(botões: Já fiz)_
   - Conteúdo do passo: ALUNA20Copiar códigoUsar no site usenumi.com.br <https://www.usenumi.com.br>Só no protótipo, para testar. No app, o sistema identifica sozinho:AlunaMentorada
2. **Venda no Instagram** — Use o seu link direto de parceira, da Kiwify.  _(botões: Já fiz)_
   - Conteúdo do passo: Ver como pegar meu link de parceira
3. **Venda no TikTok Shop** — A NUMI também está no TikTok Shop. Pesquise por NUMI e adicione à sua vitrine.  _(botões: Já fiz + Quero o passo a passo)_
   - Print 1: `assets/r1.jpg` — “Clique nos 3 risquinhos.” — círculo vermelho `[88.5, 4, 9.5, 13]`
   - Print 2: `assets/r2.jpg` — “Toque em TikTok Studio.” — círculo vermelho `[3, 41, 94, 16]`
   - Print 3: `assets/r3.jpg` — “Abra o TikTok Shop para criadores.” — círculo vermelho `[6, 22, 44, 74]`
   - Print 4: `assets/v1.jpg` — “Entre no Mercado de produtos.” — círculo vermelho `[48, 32, 18, 52]`
   - Print 5: `assets/v5.jpg` — “Pesquise o produto escolhido.” — círculo vermelho `[3, 26, 94, 17]`
   - Print 6: `assets/w1.jpg` — “Quando escolher o produto, clique em Adicionar. Ele vai direto para a vitrine.” — círculo vermelho `[3, 93, 48, 6]`

**Checklist (“Como saber que fiz certo”):** ☐ Sei como ser parceira da NUMI

<details><summary>Texto exato da tela</summary>

```
Voltar
PRODUTO · ETAPA 6 DE 8
Conheça a NUMI e ganhe mais comissão como parceira 🩷
Cerca de 5 minutos
A NUMI é uma marca exclusiva MVF. Nossas alunas e mentoradas ganham mais comissão, premiações e plano de carreira.
FAÇA ESTE PASSO A PASSO
1
Pegue o seu desconto
Você tem 20% de desconto como aluna. Use o código no site www.usenumi.com.br.
ALUNA20
Copiar código
Usar no site usenumi.com.br
Só no protótipo, para testar. No app, o sistema identifica sozinho:
Aluna
Mentorada
Já fiz
2
Venda no Instagram
Use o seu link direto de parceira, da Kiwify.
Ver como pegar meu link de parceira
Já fiz
3
Venda no TikTok Shop
A NUMI também está no TikTok Shop. Pesquise por NUMI e adicione à sua vitrine.
Já fiz
Quero o passo a passo
COMO SER PARCEIRA
Como pegar seu link de parceira NUMI
Vídeo · 3 min
Seu desconto exclusivo
Material
Materiais para parceiras NUMI
Material
SAC da NUMI
Vídeo · 1 min
PRECISA DE AJUDA?
Falar com o suporte
Tire sua dúvida no chat do app
COMO SABER QUE FIZ CERTO
Sei como ser parceira da NUMI
Fazer depois
Marque o checklist acima
Depois: Auditoria da sua vitrine 🔍
```
</details>

### B32 — Auditoria da sua vitrine 🔍

- **Fase:** 4 Produto  ·  **Tempo:** 15 min
- **Aparece:** perfis 7, 8, 9, 10
- **Introdução:** Deixe na vitrine só o que você está divulgando. Confira produto por produto.

**Passos**

1. **Abra o Gerenciar vitrine** — Pelo TikTok Studio, no TikTok Shop para criadores.  _(botões: Já fiz + Quero o passo a passo)_
   - Print 1: `assets/r1.jpg` — “Clique nos 3 risquinhos.” — círculo vermelho `[88.5, 4, 9.5, 13]`
   - Print 2: `assets/r2.jpg` — “Toque em TikTok Studio.” — círculo vermelho `[3, 41, 94, 16]`
   - Print 3: `assets/r3.jpg` — “Abra o TikTok Shop para criadores.” — círculo vermelho `[6, 22, 44, 74]`
   - Print 4: `assets/k13.jpg` — “Toque em Gerenciar vitrine.” — círculo vermelho `[3, 30, 19, 64]`
2. **Veja a afinidade** — Você se identifica em divulgar? O seu público compraria? Se não, tire.  _(botões: Já fiz)_
3. **Veja o valor agregado** — Parece mais caro do que custa? Se não, tire.  _(botões: Já fiz)_
4. **Confira a loja** — Avaliações, estoque e entregas. Se a loja for ruim, troque o link pelo de uma loja melhor com o mesmo produto.  _(botões: Já fiz + Quero o passo a passo)_
   - Print 1: `assets/k7.jpg` — “No produto, olhe a nota, as avaliações e quantos foram vendidos.” — círculo vermelho `[3, 85, 64, 11]`
   - Print 2: `assets/k8.jpg` — “Em Avaliações, role até a loja e veja as vendas e as entregas.” — círculo vermelho `[3, 10, 94, 82]`
5. **Confira as métricas dos últimos 7 dias** — Se estiverem ruins, troque o link.  _(botões: Já fiz + Quero o passo a passo)_
   - Print 1: `assets/k9.jpg` — “No produto, toque nas duas setinhas, onde aparece Ganhe por venda.” — círculo vermelho `[2, 62, 96, 28]`
   - Print 2: `assets/k10.jpg` — “Veja quantos produtos a loja tem em estoque.” — círculo vermelho `[68, 13, 26, 39]`
   - Print 3: `assets/k11.jpg` — “Role e veja as métricas do produto nos últimos 7 dias.” — círculo vermelho `[2, 29, 95, 68]`
6. **Passou nas métricas e não vende?** — Se você está testando muito um produto que passou nas métricas e ele não vende, talvez o problema seja o conteúdo.  _(botões: Já fiz)_
   - Conteúdo do passo: Descubra onde está o erro
7. **Remova o que não passou** — Não existe limite, mas evite colocar tudo na vitrine sem necessidade. Se parar de divulgar um produto, pode deixar.  _(botões: Já fiz + Quero o passo a passo)_
   - Print 1: `assets/k14.jpg` — “Em Gerenciar, toque nos 3 pontinhos ao lado do produto.” — círculo vermelho `[87, 55, 10, 8]`
   - Print 2: `assets/k15.jpg` — “Toque em Remover.” — círculo vermelho `[2, 84, 38, 11]`

**Bloco extra — Ferramenta: confira os números (últimos 7 dias):** ver o texto exato da tela abaixo (a ordem e o comportamento estão no protótipo).

**Checklist (“Como saber que fiz certo”):** ☐ Auditei minha vitrine e deixei só o que passou

<details><summary>Texto exato da tela</summary>

```
Voltar
PRODUTO · ETAPA 7 DE 8
Auditoria da sua vitrine 🔍
Cerca de 15 minutos
Deixe na vitrine só o que você está divulgando. Confira produto por produto.
FAÇA ESTE PASSO A PASSO
1
Abra o Gerenciar vitrine
Pelo TikTok Studio, no TikTok Shop para criadores.
Já fiz
Quero o passo a passo
2
Veja a afinidade
Você se identifica em divulgar? O seu público compraria? Se não, tire.
Já fiz
3
Veja o valor agregado
Parece mais caro do que custa? Se não, tire.
Já fiz
4
Confira a loja
Avaliações, estoque e entregas. Se a loja for ruim, troque o link pelo de uma loja melhor com o mesmo produto.
Já fiz
Quero o passo a passo
5
Confira as métricas dos últimos 7 dias
Se estiverem ruins, troque o link.
Já fiz
Quero o passo a passo
6
Passou nas métricas e não vende?
Se você está testando muito um produto que passou nas métricas e ele não vende, talvez o problema seja o conteúdo.
Descubra onde está o erro
Já fiz
7
Remova o que não passou
Não existe limite, mas evite colocar tudo na vitrine sem necessidade. Se parar de divulgar um produto, pode deixar.
Já fiz
Quero o passo a passo
FERRAMENTA: CONFIRA OS NÚMEROS (ÚLTIMOS 7 DIAS)
CTR (%)
Conversão (%)
Criadores vendendo
Conversão = quem comprou dividido por quem pôs no carrinho. No TikTok, divida Pedidos por Usuários que adicionaram ao carrinho. Nenhuma métrica decide sozinha: olhe o conjunto.
PRECISA DE AJUDA?
Falar com o suporte
Tire sua dúvida no chat do app
COMO SABER QUE FIZ CERTO
Auditei minha vitrine e deixei só o que passou
Fazer depois
Marque o checklist acima
Depois: Auditoria do seu produto 🔍
```
</details>

### B33 — Auditoria do seu produto 🔍

- **Fase:** 4 Produto  ·  **Tempo:** 10 min
- **Aparece:** perfis 6, 7, 8, 9, 10
- **Introdução:** Um produto mostra que é campeão quando começa a vender todos os dias.

**Passos**

1. **Você testou o suficiente?** — Grave mais de 20 vídeos desse produto, feitos da maneira certa.  _(botões: Já fiz)_
   - Conteúdo do passo: Como gravar um vídeo que vende
2. **Veja as suas vendas** — Ele está vendendo todos os dias?  _(botões: Já fiz + Quero o passo a passo)_
   - Print 1: `assets/r1.jpg` — “Clique nos 3 risquinhos.” — círculo vermelho `[88.5, 4, 9.5, 13]`
   - Print 2: `assets/r2.jpg` — “Toque em TikTok Studio.” — círculo vermelho `[3, 41, 94, 16]`
   - Print 3: `assets/r3.jpg` — “Abra o TikTok Shop para criadores.” — círculo vermelho `[6, 22, 44, 74]`
   - Print 4: `assets/v9.jpg` — “Veja os itens vendidos e a comissão. Toque em Últimos 7 dias para ver a semana.” — círculo vermelho `[2, 38, 96, 60]`
3. **Confira a loja** — Estoque, avaliações e entregas. Se a loja for ruim, troque o link.  _(botões: Já fiz + Quero o passo a passo)_
   - Print 1: `assets/k7.jpg` — “No produto, olhe a nota, as avaliações e quantos foram vendidos.” — círculo vermelho `[3, 85, 64, 11]`
   - Print 2: `assets/k8.jpg` — “Em Avaliações, role até a loja e veja as vendas e as entregas.” — círculo vermelho `[3, 10, 94, 82]`
4. **Confira as métricas do produto** — Olhe os últimos 7 dias.  _(botões: Já fiz + Quero o passo a passo)_
   - Print 1: `assets/k9.jpg` — “No produto, toque nas duas setinhas, onde aparece Ganhe por venda.” — círculo vermelho `[2, 62, 96, 28]`
   - Print 2: `assets/k10.jpg` — “Veja quantos produtos a loja tem em estoque.” — círculo vermelho `[68, 13, 26, 39]`
   - Print 3: `assets/k11.jpg` — “Role e veja as métricas do produto nos últimos 7 dias.” — círculo vermelho `[2, 29, 95, 68]`
5. **Decida o que fazer** — Veja em qual caso o seu produto está.  _(botões: Já fiz)_
   - Conteúdo do passo: 🏆Vende todos os diasÉ um produto campeão. Continue com ele.🎬Ainda não completou 20 vídeosContinue testando antes de decidir.🔁Mais de 20 vídeos feitos da maneira certa e nenhum sinal de vendaTroque de produto.Escolher outro produto

**Bloco extra — Ferramenta: confira os números (últimos 7 dias):** ver o texto exato da tela abaixo (a ordem e o comportamento estão no protótipo).

**Checklist (“Como saber que fiz certo”):** ☐ Auditei o produto que estou divulgando

<details><summary>Texto exato da tela</summary>

```
Voltar
PRODUTO · ETAPA 8 DE 8
Auditoria do seu produto 🔍
Cerca de 10 minutos
Um produto mostra que é campeão quando começa a vender todos os dias.
FAÇA ESTE PASSO A PASSO
1
Você testou o suficiente?
Grave mais de 20 vídeos desse produto, feitos da maneira certa.
Como gravar um vídeo que vende
Já fiz
2
Veja as suas vendas
Ele está vendendo todos os dias?
Já fiz
Quero o passo a passo
3
Confira a loja
Estoque, avaliações e entregas. Se a loja for ruim, troque o link.
Já fiz
Quero o passo a passo
4
Confira as métricas do produto
Olhe os últimos 7 dias.
Já fiz
Quero o passo a passo
5
Decida o que fazer
Veja em qual caso o seu produto está.
🏆
Vende todos os dias
É um produto campeão. Continue com ele.
🎬
Ainda não completou 20 vídeos
Continue testando antes de decidir.
🔁
Mais de 20 vídeos feitos da maneira certa e nenhum sinal de venda
Troque de produto.
Escolher outro produto
Já fiz
FERRAMENTA: CONFIRA OS NÚMEROS (ÚLTIMOS 7 DIAS)
CTR (%)
Conversão (%)
Criadores vendendo
Conversão = quem comprou dividido por quem pôs no carrinho. No TikTok, divida Pedidos por Usuários que adicionaram ao carrinho. Nenhuma métrica decide sozinha: olhe o conjunto.
PRECISA DE AJUDA?
Falar com o suporte
Tire sua dúvida no chat do app
COMO SABER QUE FIZ CERTO
Auditei o produto que estou divulgando
Fazer depois
Marque o checklist acima
Depois: Como colocar o link do produto no seu vídeo 🛒
```
</details>

### B12 — Como colocar o link do produto no seu vídeo 🛒

- **Fase:** 5 Conteúdo  ·  **Tempo:** 10 min
- **Aparece:** perfis 1, 2, 3, 4, 5, 6, 7, 8, 9, 10
- **Componentes interativos:** lista que revela problema/solução. (Comportamento exato no protótipo.)

**Passos**

1. **Clique no + para adicionar o seu vídeo**  _(botões: Já fiz + Quero o passo a passo)_
   - Print 1: `assets/lv1i.jpg` — “Toque no + para adicionar o seu vídeo.” — círculo vermelho `[43, 8, 14, 72]`
2. **Adicione o vídeo e clique em Avançar**  _(botões: Já fiz + Quero o passo a passo)_
   - Print 1: `assets/lv2i.jpg` — “Adicione o vídeo e toque em Avançar.” — círculo vermelho `[50, 69, 48, 20]`
3. **Coloque a legenda e clique em Adicionar link**  _(botões: Já fiz + Quero o passo a passo)_
   - Print 1: `assets/lv3i.jpg` — “Escreva a legenda e toque em Adicionar link.” — círculo vermelho `[2, 46, 96, 12]`
4. **Clique em Produto**  _(botões: Já fiz + Quero o passo a passo)_
   - Print 1: `assets/lv4i.jpg` — “Toque em Produto.” — círculo vermelho `[4, 25, 92, 16]`
5. **Escolha um produto e clique em Adicionar** — Para adicionar um produto ao vídeo, ele precisa estar na sua vitrine.  _(botões: Já fiz + Quero o passo a passo)_
   - Print 1: `assets/lv5i.jpg` — “Escolha o produto e toque em Adicionar. Só dá para escolher produtos que estão na sua vitrine.” — círculo vermelho `[68, 60, 27, 12]`
6. **Confirme que o vídeo é do produto** — Certifique-se de que o vídeo é realmente do produto que você está colocando o link e clique em Adicionar.  _(botões: Já fiz + Quero o passo a passo)_
   - Print 1: `assets/lv6i.jpg` — “Confirme que o vídeo é mesmo desse produto e toque em Adicionar.” — círculo vermelho `[15, 64, 69, 18]`
7. **Renomeie o produto, se quiser** — Você pode mudar como o nome dele vai aparecer no vídeo.  _(botões: Já fiz + Quero o passo a passo)_
   - Print 1: `assets/lv7i.jpg` — “Se quiser, renomeie o produto para como ele vai aparecer no vídeo.” — círculo vermelho `[2, 20, 96, 48]`
8. **Publique o vídeo** — O produto fica anexado ao seu vídeo, e a pessoa compra direto nele.  _(botões: Já fiz + Quero o passo a passo)_
   - Print 1: `assets/lv8i.jpg` — “Toque em Publicar. O produto fica anexado ao vídeo.” — círculo vermelho `[50, 83, 48, 14]`

**Checklist (“Como saber que fiz certo”):** ☐ Publiquei o vídeo com o produto anexado

<details><summary>Texto exato da tela</summary>

```
Voltar
CONTEÚDO · ETAPA 1 DE 7
Como colocar o link do produto no seu vídeo 🛒
Cerca de 10 minutos
FAÇA ESTE PASSO A PASSO
1
Clique no + para adicionar o seu vídeo
Já fiz
Quero o passo a passo
2
Adicione o vídeo e clique em Avançar
Já fiz
Quero o passo a passo
3
Coloque a legenda e clique em Adicionar link
Já fiz
Quero o passo a passo
4
Clique em Produto
Já fiz
Quero o passo a passo
5
Escolha um produto e clique em Adicionar
Para adicionar um produto ao vídeo, ele precisa estar na sua vitrine.
Já fiz
Quero o passo a passo
6
Confirme que o vídeo é do produto
Certifique-se de que o vídeo é realmente do produto que você está colocando o link e clique em Adicionar.
Já fiz
Quero o passo a passo
7
Renomeie o produto, se quiser
Você pode mudar como o nome dele vai aparecer no vídeo.
Já fiz
Quero o passo a passo
8
Publique o vídeo
O produto fica anexado ao seu vídeo, e a pessoa compra direto nele.
Já fiz
Quero o passo a passo
AULA SOBRE ESTE ASSUNTO
Como colocar o link do produto no seu vídeo
Módulo 9 · assista se quiser
PRECISA DE AJUDA?
Falar com o suporte
Tire sua dúvida no chat do app
COMO SABER QUE FIZ CERTO
Publiquei o vídeo com o produto anexado
Fazer depois
Marque o checklist acima
Depois: Formato: Falado 🗣️
```
</details>

### B19 — Formato: Falado 🗣️

- **Fase:** 5 Conteúdo  ·  **Tempo:** 20 min
- **Aparece:** perfis 1, 2, 3, 4, 5, 6, 7, 8, 9, 10  ·  Condição: Q11 = Sim, quero aparecer
- **Introdução:** Tarefa extra: grave um vídeo de 15 segundos com o produto, sem compromisso de postar.

**Passos**

1. **Gancho** — Vá na lupa do For You, pesquise o nome do produto e veja os vídeos que mais estão bombando. Modele o gancho e o que está escrito na tela.  _(botões: Entendi)_
2. **Conteúdo** — Fale como uma amiga indicando o produto, olhando para a câmera, perto de uma janela, com o produto visível.  _(botões: Entendi)_
3. **Chamada para ação** — Gosto que tenha urgência. Exemplos: “Toca no carrinho laranja e vê se ainda tem disponível” ou “Entrou em promo, então toca no carrinho laranja pra ver se ainda tem em estoque.”  _(botões: Entendi)_
4. **Escreva a legenda** — Como mensagem para uma amiga. Seu perfil não pode parecer catálogo.  _(botões: Entendi)_

**Bloco extra — Meus vídeos de exemplo:** ver o texto exato da tela abaixo (a ordem e o comportamento estão no protótipo).

**Checklist (“Como saber que fiz certo”):** ☐ Gravei meu vídeo

<details><summary>Texto exato da tela</summary>

```
Voltar
CONTEÚDO · ETAPA 2 DE 7
Formato: Falado 🗣️
Cerca de 20 minutos
Tarefa extra: grave um vídeo de 15 segundos com o produto, sem compromisso de postar.
FAÇA ESTE PASSO A PASSO
1
Gancho
Vá na lupa do For You, pesquise o nome do produto e veja os vídeos que mais estão bombando. Modele o gancho e o que está escrito na tela.
Entendi
2
Conteúdo
Fale como uma amiga indicando o produto, olhando para a câmera, perto de uma janela, com o produto visível.
Entendi
3
Chamada para ação
Gosto que tenha urgência. Exemplos: “Toca no carrinho laranja e vê se ainda tem disponível” ou “Entrou em promo, então toca no carrinho laranja pra ver se ainda tem em estoque.”
Entendi
4
Escreva a legenda
Como mensagem para uma amiga. Seu perfil não pode parecer catálogo.
Entendi
MEUS VÍDEOS DE EXEMPLO
▶ Ver exemplo 1 ↗
▶ Ver exemplo 2 ↗
▶ Ver exemplo 3 ↗
▶ Ver exemplo 4 ↗
AULA SOBRE ESTE ASSUNTO
Vídeo falado na prática
Vídeo · 6 min · assista se quiser
PRECISA DE AJUDA?
Falar com o suporte
Tire sua dúvida no chat do app
COMO SABER QUE FIZ CERTO
Gravei meu vídeo
Fazer depois
Marque o checklist acima
Depois: Formato: em terceira pessoa 🤲
```
</details>

### B21 — Formato: em terceira pessoa 🤲

- **Fase:** 5 Conteúdo  ·  **Tempo:** 10 min
- **Aparece:** sempre (Q11 sim ou não)
- **Título do bloco de passos:** Escolha seu formato

**Passos**

1. **Falado em terceira pessoa** — Nesse formato usamos a estrutura de gancho, conteúdo e chamada para ação. A câmera está virada para o produto e você conduz mexendo no produto com suas mãos.  _(botões: Já fiz)_
   - Ao abrir “Quero fazer esse formato”: 🔎GanchoVá na lupa do For You, pesquise o nome do produto e veja os vídeos que mais estão bombando. Modele o gancho e o que está escrito na tela.💬ConteúdoÉ você falando e indicando o produto como uma amiga.🛒Chamada para açãoGosto que tenha urgência. Exemplos: “Toca no carrinho laranja e vê se ainda tem disponível” ou “Entrou em promo, então toca no carrinho laranja pra ver se ainda tem em estoque.”Meus vídeos de exemplo▶ Ver exemplo 1 ↗ <https://www.tiktok.com/@danireiscreator/video/7708951930550111506>▶ Ver exemplo 2 ↗ <https://www.tiktok.com/@danireiscreator/video/7708879306423848200>▶ Ver exemplo 3 ↗ <https://www.tiktok.com/@danireiscreator/video/7708878358360100104>
2. **B-roll ou POV** — Só o vídeo, com uma música e um gancho na tela.  _(botões: Já fiz)_
   - Ao abrir “Quero fazer esse formato”: 🔎GanchoVá na lupa do For You, pesquise o nome do produto e veja os vídeos que mais estão bombando. Modele o gancho e o que está escrito na tela.Meus vídeos de exemplo▶ Ver exemplo 1 ↗ <https://www.tiktok.com/@danireiscreator/video/7716736056120429831>▶ Ver exemplo 2 ↗ <https://www.tiktok.com/@danireiscreator/video/7715582760198376712>▶ Ver exemplo 3 ↗ <https://www.tiktok.com/@danireiscreator/video/7715582669928598791>▶ Ver exemplo 4 ↗ <https://www.tiktok.com/@danireiscreator/video/7712619865231691015>▶ Ver exemplo 5 ↗ <https://www.tiktok.com/@danireiscreator/video/7708954534596316423>▶ Ver exemplo 6 ↗ <https://www.tiktok.com/@danireiscreator/video/7708537132016569618>

**Checklist (“Como saber que fiz certo”):** ☐ Gravei meu vídeo sem aparecer

<details><summary>Texto exato da tela</summary>

```
Voltar
CONTEÚDO · ETAPA 3 DE 7
Formato: em terceira pessoa 🤲
Cerca de 10 minutos
ESCOLHA SEU FORMATO
1
Falado em terceira pessoa
Nesse formato usamos a estrutura de gancho, conteúdo e chamada para ação. A câmera está virada para o produto e você conduz mexendo no produto com suas mãos.
Quero fazer esse formato
2
B-roll ou POV
Só o vídeo, com uma música e um gancho na tela.
Quero fazer esse formato
AULA SOBRE ESTE ASSUNTO
Como criar takes sem mostrar o rosto
Vídeo · 8 min · assista se quiser
Falado sem mostrar o rosto na prática
Vídeo · 3 min · assista se quiser
PRECISA DE AJUDA?
Falar com o suporte
Tire sua dúvida no chat do app
COMO SABER QUE FIZ CERTO
Gravei meu vídeo sem aparecer
Fazer depois
Marque o checklist acima
Depois: Formato: avatar de IA 🤖
```
</details>

### B22 — Formato: avatar de IA 🤖

- **Fase:** 5 Conteúdo  ·  **Tempo:** 10 min
- **Aparece:** Q11 = Não quero aparecer
- **Título do bloco de passos:** Suas opções

**Passos**

1. **Opção 1: PostIQ, o jeito mais fácil** — Em 5 cliques o vídeo sai pronto.  _(botões: Já fiz)_
   - Conteúdo do passo: Criar meu vídeo na PostIQ <https://www.postiq.com.br>
2. **Opção 2: nosso Estúdio de IA** — Te damos o prompt pronto para você criar o seu avatar e animar o seu avatar usando o Google Flow, com base no seu produto escolhido.  _(botões: Já fiz)_
   - Conteúdo do passo: Abrir o Estúdio IA

**Checklist (“Como saber que fiz certo”):** ☐ Verifiquei que o vídeo está sem erros · ☐ O aviso de conteúdo gerado por IA está ligado

<details><summary>Texto exato da tela</summary>

```
Voltar
CONTEÚDO · ETAPA 4 DE 7
Formato: avatar de IA 🤖
Cerca de 10 minutos
SUAS OPÇÕES
1
Opção 1: PostIQ, o jeito mais fácil
Em 5 cliques o vídeo sai pronto.
Criar meu vídeo na PostIQ
Já fiz
2
Opção 2: nosso Estúdio de IA
Te damos o prompt pronto para você criar o seu avatar e animar o seu avatar usando o Google Flow, com base no seu produto escolhido.
Abrir o Estúdio IA
Já fiz
AULA SOBRE ESTE ASSUNTO
Como criar vídeos usando IA
Vídeo · 7 min
PostIQ: cadastro, plano e configurações
Vídeo · 3 min
PostIQ: como adicionar créditos avulsos
Vídeo · 2 min
PostIQ: vídeo IA UGC com produto na mão
Vídeo · 9 min
PostIQ: vídeo IA UGC vestindo o produto
Vídeo · 4 min
PostIQ: vídeo IA UGC sem produto nenhum (B-roll)
Vídeo · 4 min
PostIQ: vídeo IA UGC com produto na mesa
Vídeo · 4 min
PostIQ: histórico e download de vídeos antigos
Vídeo · 1 min
Google Flow: criando uma imagem e vídeo POV
Vídeo · 11 min
Google Flow: criando vídeo POV
Vídeo · 8 min
PRECISA DE AJUDA?
Falar com o suporte
Tire sua dúvida no chat do app
COMO SABER QUE FIZ CERTO
Verifiquei que o vídeo está sem erros
O aviso de conteúdo gerado por IA está ligado
Fazer depois
Marque o checklist acima
Depois: Proteja sua conta de punição 🛡️
```
</details>

### B28 — Proteja sua conta de punição 🛡️

- **Fase:** 5 Conteúdo  ·  **Tempo:** 10 min
- **Aparece:** perfis 1, 2, 3, 4, 5, 6, 7, 8, 9, 10
- **Introdução:** Leia antes de gravar o seu primeiro vídeo de venda. Assim você evita punição na sua conta.

**Passos**

1. **✅ Mostre o produto de verdade no vídeo** — O produto do vídeo precisa ser o mesmo do carrinho. Não use só foto de catálogo ou imagem de IA sem mostrar o produto.  _(botões: Entendi)_
2. **❌ Não prometa resultado garantido nem prazo** — Evite frases como “perde X kg em X dias”. Não diga que o produto cura, trata ou previne doença.  _(botões: Entendi)_
3. **❌ Não fale mal de outra marca nem use marca alheia sem autorização**  _(botões: Entendi)_
4. **✅ Recebeu amostra gratuita? Você precisa postar no tempo estipulado pelo TikTok** — O prazo é de 14 dias depois que a amostra chega. Confira o prazo no pedido da amostra.  _(botões: Entendi)_

**Checklist (“Como saber que fiz certo”):** ☐ Li as regras antes de postar

<details><summary>Texto exato da tela</summary>

```
Voltar
CONTEÚDO · ETAPA 5 DE 7
Proteja sua conta de punição 🛡️
Cerca de 10 minutos
Leia antes de gravar o seu primeiro vídeo de venda. Assim você evita punição na sua conta.
FAÇA ESTE PASSO A PASSO
1
✅ Mostre o produto de verdade no vídeo
O produto do vídeo precisa ser o mesmo do carrinho. Não use só foto de catálogo ou imagem de IA sem mostrar o produto.
Entendi
2
❌ Não prometa resultado garantido nem prazo
Evite frases como “perde X kg em X dias”. Não diga que o produto cura, trata ou previne doença.
Entendi
3
❌ Não fale mal de outra marca nem use marca alheia sem autorização
Entendi
4
✅ Recebeu amostra gratuita? Você precisa postar no tempo estipulado pelo TikTok
O prazo é de 14 dias depois que a amostra chega. Confira o prazo no pedido da amostra.
Entendi
AULA SOBRE ESTE ASSUNTO
Como não tomar punição no TikTok Shop
Módulo 9 · assista se quiser
PRECISA DE AJUDA?
Falar com o suporte
Tire sua dúvida no chat do app
COMO SABER QUE FIZ CERTO
Li as regras antes de postar
Fazer depois
Marque o checklist acima
Depois: Formato: B-roll e POV 🎞️
```
</details>

### B40 — Formato: B-roll e POV 🎞️

- **Fase:** 5 Conteúdo  ·  **Tempo:** 20 min
- **Aparece:** perfis 1, 2, 3, 4, 5, 6, 7, 8, 9, 10  ·  Condição: sempre (Q11 sim ou não)

**Passos**

1. **Gancho na tela** — Vá na lupa do For You, pesquise o nome do produto e veja os vídeos que mais estão bombando. Modele o gancho e o que está escrito na tela.  _(botões: Entendi)_
2. **Grave sem falar** — Takes de 5 a 7 segundos de você com o produto: da dor ou desejo e do uso. Coloque o texto na tela e uma música.  _(botões: Entendi)_
3. **Escreva a legenda** — Como mensagem para uma amiga. Seu perfil não pode parecer catálogo.  _(botões: Entendi)_

**Bloco extra — Meus vídeos de exemplo:** ver o texto exato da tela abaixo (a ordem e o comportamento estão no protótipo).

**Checklist (“Como saber que fiz certo”):** ☐ Gravei meu vídeo

<details><summary>Texto exato da tela</summary>

```
Voltar
CONTEÚDO · ETAPA 6 DE 7
Formato: B-roll e POV 🎞️
Cerca de 20 minutos
FAÇA ESTE PASSO A PASSO
1
Gancho na tela
Vá na lupa do For You, pesquise o nome do produto e veja os vídeos que mais estão bombando. Modele o gancho e o que está escrito na tela.
Entendi
2
Grave sem falar
Takes de 5 a 7 segundos de você com o produto: da dor ou desejo e do uso. Coloque o texto na tela e uma música.
Entendi
3
Escreva a legenda
Como mensagem para uma amiga. Seu perfil não pode parecer catálogo.
Entendi
MEUS VÍDEOS DE EXEMPLO
▶ Ver exemplo 1 ↗
▶ Ver exemplo 2 ↗
▶ Ver exemplo 3 ↗
▶ Ver exemplo 4 ↗
AULA SOBRE ESTE ASSUNTO
B-roll e POV na prática
Vídeo · 4 min · assista se quiser
PRECISA DE AJUDA?
Falar com o suporte
Tire sua dúvida no chat do app
COMO SABER QUE FIZ CERTO
Gravei meu vídeo
Fazer depois
Marque o checklist acima
Depois: Método de multiplicação de vídeos 🎬
```
</details>

### B41 — Método de multiplicação de vídeos 🎬

- **Fase:** 5 Conteúdo  ·  **Tempo:** 30 min
- **Aparece:** perfis 1, 2, 3, 4, 5, 6, 7, 8, 9, 10
- **Introdução:** Você não grava vídeo por vídeo. Grava pedaços e combina na edição.

**Passos**

1. **Escolha o produto do seu bloco** — Cada bloco de vídeos é de um produto só.  _(botões: Entendi)_
   - Conteúdo do passo: Escolher o produto campeão
2. **Grave 5 ganchos separados** — Cada gancho tem de 10 a 16 segundos e precisa ter fala + ação. A frase mais impactante aparece nos primeiros 3 segundos.  _(botões: Entendi)_
3. **Grave 3 desenvolvimentos com a chamada para ação no final** — O desenvolvimento é você falando sobre o produto com as suas próprias palavras. Termine com a chamada para ação de forma natural e, de preferência, usando um gatilho de urgência.  _(botões: Entendi)_
4. **Grave 1 vídeo livre e 2 B-rolls** — Esses vídeos complementam o bloco. O vídeo livre pode ser em terceira pessoa ou falado.  _(botões: Entendi)_
5. **Mude o gancho escrito na tela em cada vídeo** — Assim cada combinação vira um vídeo diferente.  _(botões: Entendi)_
6. **Escolha quantos vídeos vai postar por dia** — Escolha abaixo. Você pode mudar quando quiser.  _(botões: Entendi)_

**Bloco extra — Como funciona um bloco:** ver o texto exato da tela abaixo (a ordem e o comportamento estão no protótipo).

**Checklist (“Como saber que fiz certo”):** ☐ Gravei os pedaços do meu primeiro bloco · ☐ Escolhi quantos vídeos vou postar

<details><summary>Texto exato da tela</summary>

```
Voltar
CONTEÚDO · ETAPA 7 DE 7
Método de multiplicação de vídeos 🎬
Cerca de 30 minutos
Você não grava vídeo por vídeo. Grava pedaços e combina na edição.
FAÇA ESTE PASSO A PASSO
1
Escolha o produto do seu bloco
Cada bloco de vídeos é de um produto só.
Escolher o produto campeão
Entendi
2
Grave 5 ganchos separados
Cada gancho tem de 10 a 16 segundos e precisa ter fala + ação. A frase mais impactante aparece nos primeiros 3 segundos.
Entendi
3
Grave 3 desenvolvimentos com a chamada para ação no final
O desenvolvimento é você falando sobre o produto com as suas próprias palavras. Termine com a chamada para ação de forma natural e, de preferência, usando um gatilho de urgência.
Entendi
4
Grave 1 vídeo livre e 2 B-rolls
Esses vídeos complementam o bloco. O vídeo livre pode ser em terceira pessoa ou falado.
Entendi
5
Mude o gancho escrito na tela em cada vídeo
Assim cada combinação vira um vídeo diferente.
Entendi
6
Escolha quantos vídeos vai postar por dia
Escolha abaixo. Você pode mudar quando quiser.
Entendi
COMO FUNCIONA UM BLOCO
🎣 Gancho
Fala + ação. De 10 a 16 segundos.
+
🎬 Desenvolvimento
Você fala do produto com suas palavras e termina com a chamada para ação.
=
▶ 1 vídeo
Gancho + desenvolvimento.
Desenv. 1
Desenv. 2
Desenv. 3
Gancho 1
▶
▶
▶
Gancho 2
▶
▶
▶
Gancho 3
▶
▶
▶
Gancho 4
▶
▶
▶
Gancho 5
▶
▶
▶
5 ganchos x 3 desenvolvimentos = 15 vídeos
+ 1 vídeo livre + 2 B-rolls = 18 vídeos por bloco
Você grava 11 pedaços: 5 ganchos, 3 desenvolvimentos, 1 vídeo livre e 2 B-rolls.
Exemplo: protetor solar em bastão
Toque em cada pedaço para ver.
1. Os 5 ganchos
🎣 Gancho 1: Ele não gruda nada
🎣 Gancho 2: Maquiagem intacta e pele protegida
🎣 Gancho 3: Você ainda usa base durante o dia?
🎣 Gancho 4: Isso não é uma base
🎣 Gancho 5: Parece base, mas é protetor solar
2. Os 3 desenvolvimentos, cada um com a chamada no final
🎬 Desenvolvimento A: Metade do rosto com, metade sem (com a chamada no final)
🎬 Desenvolvimento B: O teste da pele oleosa (com a chamada no final)
🎬 Desenvolvimento C: A praticidade de dois produtos em um (com a chamada no final)
3. Os complementos
1 vídeo livre, em terceira pessoa ou falado, e 2 B-rolls (só o texto da tela).
🎞️ B-roll 1: Cobertura de base
🎞️ B-roll 2: Não vivo sem
4. Juntando tudo
Cada gancho combina com cada desenvolvimento:
	Desenv. A	Desenv. B	Desenv. C
Gancho 1	Gancho 1 + A	Gancho 1 + B	Gancho 1 + C
Gancho 2	Gancho 2 + A	Gancho 2 + B	Gancho 2 + C
Gancho 3	Gancho 3 + A	Gancho 3 + B	Gancho 3 + C
Gancho 4	Gancho 4 + A	Gancho 4 + B	Gancho 4 + C
Gancho 5	Gancho 5 + A	Gancho 5 + B	Gancho 5 + C
Complementos	Vídeo livre	B-roll 1	B-roll 2
15 combinações + 3 complementos = 18 vídeos.
Trocando só o gancho ou o desenvolvimento, e mudando o texto na tela, você tem outro vídeo.
Quantos vídeos por dia?
1
2
3
5
10
20
30
40
14 vídeos por semana
Um bloco rende 18 vídeos.
Seu bloco dura cerca de 9 dias.
Você marcou 3 horas por semana para produzir.
AULA SOBRE ESTE ASSUNTO
Como planejar uma semana de conteúdo em um dia
Módulo 6 · assista se quiser
PRECISA DE AJUDA?
Falar com o suporte
Tire sua dúvida no chat do app
COMO SABER QUE FIZ CERTO
Gravei os pedaços do meu primeiro bloco
Escolhi quantos vídeos vou postar
Fazer depois
Marque o checklist acima
Depois: Descubra onde está o erro 🔎
```
</details>

### B29 — Descubra onde está o erro 🔎

- **Fase:** 6 Métricas  ·  **Tempo:** 10 min
- **Aparece:** perfis 1, 2, 3, 4, 5, 6, 7, 8, 9, 10
- **Introdução:** Se o vídeo não vendeu ou não cresceu, veja onde está o problema.
- **Título do bloco de passos:** Veja o que está acontecendo

**Passos**

1. **Abra os números do vídeo** — Veja o tempo assistido, as visualizações e os novos seguidores do vídeo.  _(botões: Entendi + Quero o passo a passo)_
   - Print 1: `assets/r1.jpg` — “Clique nos 3 risquinhos.” — círculo vermelho `[88.5, 4, 9.5, 13]`
   - Print 2: `assets/r2.jpg` — “Toque em TikTok Studio.” — círculo vermelho `[3, 41, 94, 16]`
   - Print 3: `assets/an87.jpg` — “Toque em Análises.” — círculo vermelho `[3, 33, 94, 57]`
   - Print 4: `assets/an89.jpg` — “Toque em Conteúdo e escolha um vídeo para analisar.” — círculo vermelho `[2, 54, 96, 19]`
   - Print 5: `assets/an90.jpg` — “Veja as visualizações, os novos seguidores e o tempo assistido daquele vídeo.” — círculo vermelho `[5, 65.6, 90, 33]`
2. **Abra os números do produto** — No TikTok Shop para criadores, veja os cliques no produto e os itens vendidos.  _(botões: Entendi + Quero o passo a passo)_
   - Print 1: `assets/r1.jpg` — “Clique nos 3 risquinhos.” — círculo vermelho `[88.5, 4, 9.5, 13]`
   - Print 2: `assets/r2.jpg` — “Toque em TikTok Studio.” — círculo vermelho `[3, 41, 94, 16]`
   - Print 3: `assets/r3.jpg` — “Abra o TikTok Shop para criadores.” — círculo vermelho `[6, 22, 44, 74]`
   - Print 4: `assets/an91.jpg` — “Toque onde está o GMV atribuído.” — círculo vermelho `[2, 20, 96, 75]`
   - Print 5: `assets/an92.jpg` — “Veja o desempenho geral do faturamento.” — círculo vermelho `[3, 1, 94, 38]`
   - Print 6: `assets/an92.jpg` — “E o desempenho de cada produto, para achar o campeão.” — círculo vermelho `[3, 74, 94, 26]`

**Bloco extra — O que está acontecendo no seu vídeo?:** ver o texto exato da tela abaixo (a ordem e o comportamento estão no protótipo).

**Checklist (“Como saber que fiz certo”):** ☐ Sei o que ajustar no próximo vídeo

<details><summary>Texto exato da tela</summary>

```
Voltar
MÉTRICAS · ETAPA 1 DE 1
Descubra onde está o erro 🔎
Cerca de 10 minutos
Se o vídeo não vendeu ou não cresceu, veja onde está o problema.
VEJA O QUE ESTÁ ACONTECENDO
1
Abra os números do vídeo
Veja o tempo assistido, as visualizações e os novos seguidores do vídeo.
Entendi
Quero o passo a passo
2
Abra os números do produto
No TikTok Shop para criadores, veja os cliques no produto e os itens vendidos.
Entendi
Quero o passo a passo
O QUE ESTÁ ACONTECENDO NO SEU VÍDEO?
Saem logo no começo
Muita visualização e poucos cliques no produto
Muitos cliques e poucas vendas
Poucos cliques, mas quem clica compra
Mais de 20 vídeos feitos do jeito certo e nenhum sinal de venda
Produto campeão é o que vende todo dia, não o que teve um vídeo viral.
AULA SOBRE ESTE ASSUNTO
Quais métricas importam e por quê
Módulo 9 · assista se quiser
Como ver suas métricas na prática
Módulo 9 · assista se quiser
PRECISA DE AJUDA?
Falar com o suporte
Tire sua dúvida no chat do app
COMO SABER QUE FIZ CERTO
Sei o que ajustar no próximo vídeo
Fazer depois
Marque o checklist acima
Depois: Sua rotina 30-30-30 ⏱️
```
</details>

### B23 — Sua rotina 30-30-30 ⏱️

- **Fase:** 7 Rotina  ·  **Tempo:** 10 min
- **Aparece:** perfis 1, 2, 3, 4, 5, 6, 7, 8, 9, 10
- **Introdução:** 30-30-30 é o nome do método da Dani. Sua semana tem três momentos: manhã, dia de gravação e noite.

**Passos**

1. **Reserve seus horários** — De manhã, 30 minutos. Dia de gravação: Sábado. À noite, 30 minutos.  _(botões: Entendi)_
2. **De manhã, 30 minutos: pesquise e interaja** — Pesquise o que seu público consome, assista até o final, salve o link, comente algo de verdade e curta.  _(botões: Entendi)_
3. **No dia de gravação: grave seus pedaços** — Separe por produto, modele ganchos do seu jeito e deixe tudo nos rascunhos.  _(botões: Entendi)_
   - Conteúdo do passo: Abrir o método de multiplicação de vídeos
4. **À noite, 30 minutos: responda os comentários** — Pergunta nos comentários vira vídeo novo.  _(botões: Entendi)_
   - Conteúdo do passo: Abrir responda comentários que vendem

**Checklist (“Como saber que fiz certo”):** ☐ Reservei os horários

<details><summary>Texto exato da tela</summary>

```
Voltar
ROTINA · ETAPA 1 DE 3
Sua rotina 30-30-30 ⏱️
Cerca de 10 minutos
30-30-30 é o nome do método da Dani. Sua semana tem três momentos: manhã, dia de gravação e noite.
FAÇA ESTE PASSO A PASSO
1
Reserve seus horários
De manhã, 30 minutos. Dia de gravação: Sábado. À noite, 30 minutos.
Entendi
2
De manhã, 30 minutos: pesquise e interaja
Pesquise o que seu público consome, assista até o final, salve o link, comente algo de verdade e curta.
Entendi
3
No dia de gravação: grave seus pedaços
Separe por produto, modele ganchos do seu jeito e deixe tudo nos rascunhos.
Abrir o método de multiplicação de vídeos
Entendi
4
À noite, 30 minutos: responda os comentários
Pergunta nos comentários vira vídeo novo.
Abrir responda comentários que vendem
Entendi
AULA SOBRE ESTE ASSUNTO
Plano de execução: Método 30-30-30
Módulo 6 · assista se quiser
PRECISA DE AJUDA?
Falar com o suporte
Tire sua dúvida no chat do app
COMO SABER QUE FIZ CERTO
Reservei os horários
Fazer depois
Marque o checklist acima
Depois: Responda comentários que vendem 💬
```
</details>

### B24 — Responda comentários que vendem 💬

- **Fase:** 7 Rotina  ·  **Tempo:** 10 min
- **Aparece:** perfis 1, 2, 3, 4, 5, 6, 7, 8, 9, 10
- **Introdução:** Responda um comentário em vídeo quando ele puder atrair mais gente para comprar. Quem pergunta “onde compra?” já quer comprar.

**Passos**

1. **Abra os comentários do vídeo**  _(botões: Entendi + Quero o passo a passo)_
   - Print 1: `assets/cm1.jpg` — “Abra os comentários do vídeo e procure um comentário que pode atrair mais gente para comprar.” — círculo vermelho `[2, 63, 96, 35]`
2. **Segure em cima do comentário e toque em Responder com vídeo** — Vai abrir um menu.  _(botões: Entendi + Quero o passo a passo)_
   - Print 1: `assets/cm1.jpg` — “Segure em cima do comentário até abrir um menu.” — círculo vermelho `[2, 63, 96, 35]`
   - Print 2: `assets/cm2.jpg` — “Toque em Responder com vídeo.” — círculo vermelho `[3, 52, 94, 19]`
3. **Grave o vídeo falado respondendo ao comentário**  _(botões: Entendi + Quero o passo a passo)_
   - Print 1: `assets/cm3.jpg` — “O comentário aparece na tela do seu vídeo.” — círculo vermelho `[7, 8, 50, 82]`
   - Print 2: `assets/cm4.jpg` — “Grave o vídeo falado, respondendo ao comentário.” — círculo vermelho `[38, 35, 24, 55]`
4. **Marque o produto de que você está falando no carrinho** — O produto precisa estar na sua vitrine.  _(botões: Entendi + Quero o passo a passo)_
   - Print 1: `assets/lv3i.jpg` — “Escreva a legenda e toque em Adicionar link.” — círculo vermelho `[2, 46, 96, 12]`
   - Print 2: `assets/lv4i.jpg` — “Toque em Produto.” — círculo vermelho `[4, 25, 92, 16]`
   - Print 3: `assets/lv5i.jpg` — “Escolha o produto e toque em Adicionar. Só dá para escolher produtos que estão na sua vitrine.” — círculo vermelho `[68, 60, 27, 12]`

**Bloco extra — Responda todo mundo que pergunta:** ver o texto exato da tela abaixo (a ordem e o comportamento estão no protótipo).

**Checklist (“Como saber que fiz certo”):** ☐ Respondi um comentário em vídeo · ☐ Respondi por texto quem perguntou

<details><summary>Texto exato da tela</summary>

```
Voltar
ROTINA · ETAPA 2 DE 3
Responda comentários que vendem 💬
Cerca de 10 minutos
Responda um comentário em vídeo quando ele puder atrair mais gente para comprar. Quem pergunta “onde compra?” já quer comprar.
FAÇA ESTE PASSO A PASSO
1
Abra os comentários do vídeo
Entendi
Quero o passo a passo
2
Segure em cima do comentário e toque em Responder com vídeo
Vai abrir um menu.
Entendi
Quero o passo a passo
3
Grave o vídeo falado respondendo ao comentário
Entendi
Quero o passo a passo
4
Marque o produto de que você está falando no carrinho
O produto precisa estar na sua vitrine.
Entendi
Quero o passo a passo
RESPONDA TODO MUNDO QUE PERGUNTA
💬
Não responda só em vídeo.
Responda os comentários de todo mundo que pergunta. A pessoa está interessada e a um passo de comprar.
Ganchos para se inspirar
Não são para copiar. São para inspirar o começo do seu vídeo.
Essa pergunta aparece muito aqui...
Eu também achei que não ia funcionar no começo...
Muita gente que me segue me pergunta isso...
AULA SOBRE ESTE ASSUNTO
Respondendo comentários que vendem
Módulo 8 · assista se quiser
PRECISA DE AJUDA?
Falar com o suporte
Tire sua dúvida no chat do app
COMO SABER QUE FIZ CERTO
Respondi um comentário em vídeo
Respondi por texto quem perguntou
Fazer depois
Marque o checklist acima
Depois: Revisão de métricas da semana 📅
```
</details>

### B36 — Revisão de métricas da semana 📅

- **Fase:** 7 Rotina  ·  **Tempo:** 1 vez por semana
- **Aparece:** perfis 1, 2, 3, 4, 5, 6, 7, 8, 9, 10
- **Introdução:** Uma vez por semana, sempre comparando com a semana anterior.

**Passos**

1. **Abra suas Análises** — Veja como foi a sua semana, comparando com a semana anterior.  _(botões: Já fiz + Quero o passo a passo)_
   - Print 1: `assets/r1.jpg` — “Clique nos 3 risquinhos.” — círculo vermelho `[88.5, 4, 9.5, 13]`
   - Print 2: `assets/r2.jpg` — “Toque em TikTok Studio.” — círculo vermelho `[3, 41, 94, 16]`
   - Print 3: `assets/an87.jpg` — “Toque em Análises.” — círculo vermelho `[3, 33, 94, 57]`
   - Print 4: `assets/an88.jpg` — “Veja como foi a sua semana. Em 7 dias, compare com a semana anterior.” — círculo vermelho `[4, 41, 92, 56]`
2. **Se você tem menos de 1.000 seguidores, veja o crescimento do perfil** — Para quem tem menos de 1.000 seguidores, é importante ver como o perfil está crescendo. Anote os seguidores líquidos da semana e veja quais vídeos atraíram mais seguidores: os vídeos de atrair, como a trend “garotas apoiam garotas”, e os vídeos de produto no Linkshare.  _(botões: Já fiz + Quero o passo a passo)_
   - Print 1: `assets/r1.jpg` — “Clique nos 3 risquinhos.” — círculo vermelho `[88.5, 4, 9.5, 13]`
   - Print 2: `assets/r2.jpg` — “Toque em TikTok Studio.” — círculo vermelho `[3, 41, 94, 16]`
   - Print 3: `assets/an87.jpg` — “Toque em Análises.” — círculo vermelho `[3, 33, 94, 57]`
   - Print 4: `assets/an89.jpg` — “Toque em Conteúdo. Depois toque em “A maioria dos novos seguidores” para ver os vídeos que trouxeram seguidores.” — círculo vermelho `[5, 41, 90, 8]`
3. **Veja o produto que trouxe mais cliques e vendas** — No TikTok Shop para criadores, veja o desempenho geral do faturamento e o de cada produto. O que trouxe mais cliques e vendas é o seu campeão.  _(botões: Já fiz + Quero o passo a passo)_
   - Print 1: `assets/r1.jpg` — “Clique nos 3 risquinhos.” — círculo vermelho `[88.5, 4, 9.5, 13]`
   - Print 2: `assets/r2.jpg` — “Toque em TikTok Studio.” — círculo vermelho `[3, 41, 94, 16]`
   - Print 3: `assets/r3.jpg` — “Abra o TikTok Shop para criadores.” — círculo vermelho `[6, 22, 44, 74]`
   - Print 4: `assets/an91.jpg` — “Toque onde está o GMV atribuído.” — círculo vermelho `[2, 20, 96, 75]`
   - Print 5: `assets/an92.jpg` — “Veja o desempenho geral do faturamento.” — círculo vermelho `[3, 1, 94, 38]`
   - Print 6: `assets/an92.jpg` — “E o desempenho de cada produto, para achar o campeão.” — círculo vermelho `[3, 74, 94, 26]`
4. **Veja quais vídeos venderam** — Na mesma tela, em Desempenho do conteúdo, veja exatamente quais vídeos venderam. Veja qual gancho, qual formato e qual forma de falar deram mais certo. Esse é o conteúdo para replicar.  _(botões: Já fiz + Quero o passo a passo)_
   - Print 1: `assets/r1.jpg` — “Clique nos 3 risquinhos.” — círculo vermelho `[88.5, 4, 9.5, 13]`
   - Print 2: `assets/r2.jpg` — “Toque em TikTok Studio.” — círculo vermelho `[3, 41, 94, 16]`
   - Print 3: `assets/r3.jpg` — “Abra o TikTok Shop para criadores.” — círculo vermelho `[6, 22, 44, 74]`
   - Print 4: `assets/an91.jpg` — “Toque onde está o GMV atribuído.” — círculo vermelho `[2, 20, 96, 75]`
   - Print 5: `assets/an93.jpg` — “Na mesma tela, em Desempenho do conteúdo, veja exatamente quais vídeos venderam.” — círculo vermelho `[3, 49, 94, 24]`
5. **Decida o que fazer com cada produto** — Campeão: faça mais vídeos dele, com ganchos diferentes. Muitos cliques e poucas vendas: revise o produto e a loja.  _(botões: Já fiz)_
   - Conteúdo do passo: Abrir a auditoria do produto
6. **Saia com hipóteses para testar** — Escreva 1 ou 2 ideias para a próxima semana. Replique o que deu certo e mude uma coisa por vez, como o gancho.  _(botões: Já fiz)_

**Checklist (“Como saber que fiz certo”):** ☐ Fiz a revisão desta semana

<details><summary>Texto exato da tela</summary>

```
Voltar
ROTINA · ETAPA 3 DE 3
Revisão de métricas da semana 📅
1 vez por semana
Uma vez por semana, sempre comparando com a semana anterior.
FAÇA ESTE PASSO A PASSO
1
Abra suas Análises
Veja como foi a sua semana, comparando com a semana anterior.
Já fiz
Quero o passo a passo
2
Se você tem menos de 1.000 seguidores, veja o crescimento do perfil
Para quem tem menos de 1.000 seguidores, é importante ver como o perfil está crescendo. Anote os seguidores líquidos da semana e veja quais vídeos atraíram mais seguidores: os vídeos de atrair, como a trend “garotas apoiam garotas”, e os vídeos de produto no Linkshare.
Já fiz
Quero o passo a passo
3
Veja o produto que trouxe mais cliques e vendas
No TikTok Shop para criadores, veja o desempenho geral do faturamento e o de cada produto. O que trouxe mais cliques e vendas é o seu campeão.
Já fiz
Quero o passo a passo
4
Veja quais vídeos venderam
Na mesma tela, em Desempenho do conteúdo, veja exatamente quais vídeos venderam. Veja qual gancho, qual formato e qual forma de falar deram mais certo. Esse é o conteúdo para replicar.
Já fiz
Quero o passo a passo
5
Decida o que fazer com cada produto
Campeão: faça mais vídeos dele, com ganchos diferentes. Muitos cliques e poucas vendas: revise o produto e a loja.
Abrir a auditoria do produto
Já fiz
6
Saia com hipóteses para testar
Escreva 1 ou 2 ideias para a próxima semana. Replique o que deu certo e mude uma coisa por vez, como o gancho.
Já fiz
AULA SOBRE ESTE ASSUNTO
Quais métricas importam · Como ver suas métricas na prática
Módulo 9 · assista se quiser
PRECISA DE AJUDA?
Falar com o suporte
Tire sua dúvida no chat do app
COMO SABER QUE FIZ CERTO
Fiz a revisão desta semana
Fazer depois
Marque o checklist acima
Depois: Seu roteiro de 30 dias 🗓️
```
</details>

### B26 — Seu roteiro de 30 dias 🗓️

- **Fase:** 8 Meta  ·  **Tempo:** 10 min
- **Aparece:** perfis 1, 2, 3, 4, 5, 6, 7, 8, 9, 10
- **Introdução:** Sua meta: Tenho 1.000 seguidores e quero fazer minha primeira venda
- **Componentes interativos:** botão Mudar minha meta; escolha de meta; checklist da semana do roteiro. (Comportamento exato no protótipo.)

**Bloco extra:** ver o texto exato da tela abaixo (a ordem e o comportamento estão no protótipo).

**Checklist (“Como saber que fiz certo”):** ☐ Sei o que fazer na semana 1

<details><summary>Texto exato da tela</summary>

```
Voltar
META · ETAPA 1 DE 1
Seu roteiro de 30 dias 🗓️
Cerca de 10 minutos
Sua meta: Tenho 1.000 seguidores e quero fazer minha primeira venda
Mudar minha meta
1
Semana 1
Perfil e produto
Escolher o produto campeão
Montar a vitrine
2
Semana 2
20 vídeos em andamento
Formato do vídeo
Colocar o link no vídeo
3
Semana 3
Completar 20 e ler os números
Revisão de métricas da semana
4
Semana 4
Repetir o que funcionou ou ver o que precisa mudar
Descubra onde está o erro
PRECISA DE AJUDA?
Falar com o suporte
Tire sua dúvida no chat do app
COMO SABER QUE FIZ CERTO
Sei o que fazer na semana 1
Fazer depois
Marque o checklist acima
Depois: Edição de vídeo ✂️
```
</details>

### B38 — Edição de vídeo ✂️

- **Fase:** 9 Informações e ferramentas úteis  ·  **Tempo:** 10 min
- **Aparece:** perfis 1, 2, 3, 4, 5, 6, 7, 8, 9, 10
- **Introdução:** Você pode editar o seu vídeo no TikTok ou no CapCut. Veja as aulas e escolha o que for mais fácil para você.

**Checklist (“Como saber que fiz certo”):** ☐ Aprendi a editar meu vídeo

<details><summary>Texto exato da tela</summary>

```
Voltar
INFORMAÇÕES E FERRAMENTAS ÚTEIS · ETAPA 1 DE 2
Edição de vídeo ✂️
Cerca de 10 minutos
Você pode editar o seu vídeo no TikTok ou no CapCut. Veja as aulas e escolha o que for mais fácil para você.
AULA SOBRE ESTE ASSUNTO
Edição de vídeo no TikTok
· assista se quiser
Edição de vídeo no CapCut
· assista se quiser
PRECISA DE AJUDA?
Falar com o suporte
Tire sua dúvida no chat do app
COMO SABER QUE FIZ CERTO
Aprendi a editar meu vídeo
Fazer depois
Marque o checklist acima
Depois: Tomou punição? Veja o que fazer 🚨
```
</details>

### B42 — Tomou punição? Veja o que fazer 🚨

- **Fase:** 9 Informações e ferramentas úteis  ·  **Tempo:** 10 min
- **Aparece:** perfis 1, 2, 3, 4, 5, 6, 7, 8, 9, 10
- **Introdução:** Se você tomou punição, não pare de postar. Siga estes passos.

**Passos**

1. **Leia o motivo da punição**  _(botões: Entendi)_
2. **Junte fotos do produto e prints** — Mostre que o produto do vídeo é o mesmo do carrinho.  _(botões: Entendi)_
3. **Peça revisão manual**  _(botões: Entendi)_
4. **Continue postando**  _(botões: Entendi)_

**Checklist (“Como saber que fiz certo”):** ☐ Sei o que fazer se tomar punição

<details><summary>Texto exato da tela</summary>

```
Voltar
INFORMAÇÕES E FERRAMENTAS ÚTEIS · ETAPA 2 DE 2
Tomou punição? Veja o que fazer 🚨
Cerca de 10 minutos
Se você tomou punição, não pare de postar. Siga estes passos.
FAÇA ESTE PASSO A PASSO
1
Leia o motivo da punição
Entendi
2
Junte fotos do produto e prints
Mostre que o produto do vídeo é o mesmo do carrinho.
Entendi
3
Peça revisão manual
Entendi
4
Continue postando
Entendi
AULA SOBRE ESTE ASSUNTO
O que fazer se eu tomar uma punição?
Módulo 9 · assista se quiser
PRECISA DE AJUDA?
Falar com o suporte
Tire sua dúvida no chat do app
COMO SABER QUE FIZ CERTO
Sei o que fazer se tomar punição
Fazer depois
Marque o checklist acima
```
</details>

### Variações de tela quando Q11 = “Não quero aparecer”

<details><summary>B03 — Confira a conta que você já tem</summary>

```
Voltar
CONTA E PERFIL · ETAPA 2 DE 5
Confira a conta que você já tem
Cerca de 10 minutos
RESPONDA SOBRE A SUA CONTA
1
A sua conta é pessoal?
Sim
Não
Quero o passo a passo
2
O público dessa conta é o mesmo que vai comprar de você?
Sim
Não
3
A sua conta está pública?
Sim
Não
Quero o passo a passo
4
A verificação em duas etapas está ligada?
Sim
Não
Quero o passo a passo
Prints ilustrativos. Os reais vêm da equipe.
COMPARE COM O SEU PERFIL
✅ CERTO
Danielle
@danireiscreator
Aqui eu indico meus produtos que mais amo ❤️👇🏻
❌ ERRADO
Loja da Ana
@cremesdabeleza
Creme que acaba com a celulite
Foto
Parece uma pessoa real
Está certo
Ajustar
Nome
Seu nome ou o da personagem
Está certo
Ajustar
@
Simples e neutro, sem produto nem nicho
Está certo
Ajustar
Bio
Curta, sem nome de produto e sem promessa
Está certo
Ajustar
AULA SOBRE ESTE ASSUNTO
Criando sua conta do jeito certo
Módulo 5 · assista se quiser
PRECISA DE AJUDA?
Falar com o suporte
Tire sua dúvida no chat do app
COMO SABER QUE FIZ CERTO
Respondi as 4 perguntas
Conferi foto, nome, @ e bio
Fazer depois
Marque o checklist acima
Depois: Coloque a foto de perfil certa 📸
```
</details>

<details><summary>B04 — Coloque a foto de perfil certa 📸</summary>

```
Voltar
CONTA E PERFIL · ETAPA 3 DE 5
Coloque a foto de perfil certa 📸
Cerca de 10 minutos
FAÇA ESTE PASSO A PASSO
1
Escolha uma foto sua
Bem iluminada e receptiva. Nunca logotipo de produto.
2
Troque a foto
Toque no lápis acima do nome e em Alterar foto.
Já fiz
Quero o passo a passo
CERTO E ERRADO
✅ CERTO
Seu rosto, com boa luz
❌ ERRADO
Logo de loja ou produto
AULA SOBRE ESTE ASSUNTO
Criando sua conta do jeito certo
Módulo 5 · assista se quiser
PRECISA DE AJUDA?
Falar com o suporte
Tire sua dúvida no chat do app
COMO SABER QUE FIZ CERTO
Meu rosto está nítido e com boa luz
Fazer depois
Marque o checklist acima
Depois: Escolha seu nome e @
```
</details>

<details><summary>B05 — Escolha seu nome e @</summary>

```
Voltar
CONTA E PERFIL · ETAPA 4 DE 5
Escolha seu nome e @
Cerca de 10 minutos
FAÇA ESTE PASSO A PASSO
1
Escolha um @ simples e neutro
Sem nome de produto nem de nicho.
Já fiz
2
No nome do perfil, use o seu nome
É o nome que aparece em destaque.
Já fiz
3
Passo a passo para trocar seu nome e @
Nome de usuário (@): só pode alterar uma vez a cada 30 dias. Nome: só a cada 7 dias.
Já fiz
Quero o passo a passo
TOQUE NO @ QUE VOCÊ GOSTOU
Seu sobrenome (para montar uma das opções)
@ana.dicas
@anasobrenome
@dicasdaana
@ana.daily
@dailydaana
@ana.rotina
@rotinadaana
@anadicasdaily
Não trave aqui. O @ não precisa ser perfeito.
AULA SOBRE ESTE ASSUNTO
Criando sua conta do jeito certo
Módulo 5 · assista se quiser
PRECISA DE AJUDA?
Falar com o suporte
Tire sua dúvida no chat do app
COMO SABER QUE FIZ CERTO
Escolhi meu @
Coloquei o nome no perfil
Fazer depois
Marque o checklist acima
Depois: Crie sua bio magnética ✨
```
</details>

<details><summary>B15 — Escolha o produto campeão para seu vídeo com IA 👗</summary>

```
Voltar
PRODUTO · ETAPA 4 DE 8
Escolha o produto campeão para seu vídeo com IA 👗
Cerca de 10 minutos
Recomendo escolher somente roupas e moda feminina. Se você está começando, no máximo 3 produtos.
FAÇA ESTE PASSO A PASSO
1
Escolha roupas e moda feminina
No Kalodata, busque categorias relacionadas a isso.
💡
Por que roupa?
Os vídeos de IA que mais vendem e entregam no TikTok são os que não falam e mostram a roupa sendo usada.
Já fiz
2
Crie sua conta no Kalodata
Na conta gratuita você tem 10 pesquisas por dia.
Já fiz
Quero o passo a passo
3
Veja os 10 que mais venderam na semana
De graça, você vê os 10 top produtos da categoria nos últimos 7 dias.
Já fiz
Quero o passo a passo
4
Filtre pela afinidade
Desses 10, qual você se identifica em divulgar e qual o seu público teria mais chance de comprar?
💡
Exemplo
Pode aparecer roupa íntima, tapa peito ou sutiã que não faz sentido para você divulgar, ou que o seu público não compraria.
Já fiz
5
Veja se tem valor agregado
Parece mais caro do que custa? Está mais barato no TikTok do que na loja? Pergunte isso para cada produto.
Já fiz
6
Pesquise o nome no TikTok Shop
Anote o nome do produto que viu no Kalodata e pesquise por ele.
Já fiz
7
Escolha a melhor loja
O mesmo produto pode ter vários fornecedores. Fique com a loja com mais avaliações, estoque e entregas. Menos de 50 vendas e nenhuma avaliação, não afilie.
Já fiz
Quero o passo a passo
8
Confira as métricas do produto
Estoque e números ficam nos detalhes da promoção.
Já fiz
Quero o passo a passo
9
Na dúvida, qual link colocar?
Teste o mais barato. Se a loja ou as métricas forem ruins, teste o que está anunciado e depois o da loja mais forte.
Já fiz
10
Salve as fotos do produto
Use as fotos que a marca disponibilizou no próprio produto. Elas vão criar o seu vídeo.
Já fiz
11
Crie o seu vídeo
Com as fotos salvas, é só ir para a PostIQ.
Criar meu vídeo de IA influencer em 5 cliques
Já fiz
FERRAMENTA: CONFIRA OS NÚMEROS (ÚLTIMOS 7 DIAS)
CTR (%)
Conversão (%)
Criadores vendendo
Conversão = quem comprou dividido por quem pôs no carrinho. No TikTok, divida Pedidos por Usuários que adicionaram ao carrinho. Nenhuma métrica decide sozinha: olhe o conjunto.
PRECISA DE AJUDA?
Falar com o suporte
Tire sua dúvida no chat do app
COMO SABER QUE FIZ CERTO
Escolhi meu produto e salvei as fotos
Fazer depois
Marque o checklist acima
Depois: Comprar ou pedir amostra 📦
```
</details>

<details><summary>B22 — Formato: avatar de IA 🤖</summary>

```
Voltar
CONTEÚDO · ETAPA 4 DE 7
Formato: avatar de IA 🤖
Cerca de 10 minutos
SUAS OPÇÕES
1
Opção 1: PostIQ, o jeito mais fácil
Em 5 cliques o vídeo sai pronto.
Criar meu vídeo na PostIQ
Já fiz
2
Opção 2: nosso Estúdio de IA
Te damos o prompt pronto para você criar o seu avatar e animar o seu avatar usando o Google Flow, com base no seu produto escolhido.
Abrir o Estúdio IA
Já fiz
AULA SOBRE ESTE ASSUNTO
Como criar vídeos usando IA
Vídeo · 7 min
PostIQ: cadastro, plano e configurações
Vídeo · 3 min
PostIQ: como adicionar créditos avulsos
Vídeo · 2 min
PostIQ: vídeo IA UGC com produto na mão
Vídeo · 9 min
PostIQ: vídeo IA UGC vestindo o produto
Vídeo · 4 min
PostIQ: vídeo IA UGC sem produto nenhum (B-roll)
Vídeo · 4 min
PostIQ: vídeo IA UGC com produto na mesa
Vídeo · 4 min
PostIQ: histórico e download de vídeos antigos
Vídeo · 1 min
Google Flow: criando uma imagem e vídeo POV
Vídeo · 11 min
Google Flow: criando vídeo POV
Vídeo · 8 min
PRECISA DE AJUDA?
Falar com o suporte
Tire sua dúvida no chat do app
COMO SABER QUE FIZ CERTO
Verifiquei que o vídeo está sem erros
O aviso de conteúdo gerado por IA está ligado
Fazer depois
Marque o checklist acima
Depois: Proteja sua conta de punição 🛡️
```
</details>

---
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
## 13. Pendências e decisões em aberto (para alinhar com a Dani)

- **Estúdio IA:** o botão “Abrir o Estúdio IA” (B22) leva ao Estúdio de IA da aba do app. No protótipo não leva a lugar nenhum.
- **Link de parceira NUMI (Kiwify):** a URL ainda não foi informada (B18).
- **PostIQ:** link e botão a receber da equipe.
- **Prazo da amostra grátis (B28):** “14 dias depois que a amostra chega”. Vem de fontes não oficiais dos EUA; confirmar a regra oficial do TikTok Shop Brasil.
- **Print do cadastro do Kalodata** (B13): o print mostra um erro vermelho no campo de e-mail; trocar por um print limpo.
- **Lembrete semanal e metas:** reinício semanal do lembrete da Revisão de métricas, persistência da meta no perfil e troca automática de meta ao chegar a 1.000 seguidores precisam de regra no backend.
- **Atualização automática de fase** (ler seguidores e vendas do TikTok) é uma fase futura; hoje é manual pelo botão Mudei de fase.
- **Comercial:** as respostas Q3 a Q6 e Q22 vão para o time comercial e não mudam o plano.
- **Textos sugeridos por mim e ainda não confirmados pela Dani:** check do B12 “Publiquei o vídeo com o produto anexado”, do B18 “Sei como ser parceira da NUMI”, segundo check do B24 e nomes das aulas de edição.
- **Perfis:** Q18 (horas por semana) e Q20 (maior trava) hoje não alteram nenhum card.

---
## 14. Código de referência (extrato do protótipo)

Para consulta; o arquivo completo é `prototipo-plano-mvf.html`.

```js
const QS=[
 {id:1,b:0,type:'text',t:'Como podemos te chamar?',h:'Vamos usar o seu nome no app e no seu plano.',ph:'Seu primeiro nome ou apelido'},
 {id:2,b:0,type:'one',t:'Você mora no Brasil?',o:['Sim','Não'],tip:v=>v==='Não'?'Seu plano começa com o passo a passo da VPN':''},
 {id:3,b:0,type:'tel',t:'Qual é o seu número de WhatsApp?',ph:'(00) 00000-0000'},
 {id:4,b:0,type:'one',t:'Atualmente você é CLT, autônoma ou se dedica só à internet?',o:['CLT','Autônoma','Me dedico só à internet']},
 {id:5,b:0,type:'one',t:'Qual é, mais ou menos, a sua renda mensal hoje?',o:['Não possuo renda no momento','Até R$ 1.500','De R$ 1.501 a R$ 2.500','De R$ 2.501 a R$ 3.500','De R$ 3.501 a R$ 5.000','Acima de R$ 5.000']},
 {id:6,b:0,type:'long',t:'Qual é o seu principal objetivo ao entrar no TikTok Shop?',ph:'Escreva do seu jeito'},
 {id:7,b:1,type:'one',t:'Você já tem conta no TikTok?',o:['Sim','Não'],tip:v=>v==='Não'?'Seu plano começa criando a sua conta do jeito certo':''},
 {id:8,b:1,type:'one',t:'Quantos seguidores você tem?',o:['0 a 999','1.000 ou mais'],show:a=>a[7]==='Sim',tip:v=>v==='0 a 999'?'Sua vitrine aparece quando chegar a 1.000 seguidores':''},
 {id:9,b:1,type:'one',t:'Seu TikTok Shop está ativo?',o:['Sim','Ainda não','Pedi e não fui aprovada'],show:a=>a[7]==='Sim'&&a[8]==='1.000 ou mais'},
 {id:13,b:1,type:'one',t:'Você já tem produtos na vitrine?',o:['Sim','Ainda não'],show:a=>caminho(a)>=3},
 {id:10,b:1,type:'one',t:'Você já está tentando vender?',o:['Ainda não postei vídeo de produto','Postei e não vendi','Já vendi'],show:a=>caminho(a)>=3&&a[13]==='Sim'},
 {id:22,b:1,type:'one',t:'Quanto você ganha de comissão por mês hoje?',o:['Nada ainda','Até R$ 500','De R$ 500 a 3 mil','De R$ 3 a 10 mil','Acima de R$ 10 mil'],show:a=>caminho(a)===4&&a[10]==='Já vendi'},
 {id:11,b:2,type:'one',t:'Você quer aparecer nos vídeos?',h:'Se quiser aparecer, você recebe os formatos Falado, Terceira pessoa e B-roll. Se não quiser, recebe Terceira pessoa, B-roll e o vídeo de IA pronto.',o:['Sim, quero aparecer','Não quero aparecer']},
 {id:15,b:3,type:'one',t:'Tem em casa produtos comprados no TikTok que pode usar para vender?',o:['Sim','Não'],more:'Sim',moreph:'Quais produtos?',show:noIA},
 {id:17,b:3,type:'many',max:3,t:'Quais categorias combinam com você?',h:'Escolha até 3.',o:['Beleza','Casa','Moda','Saúde','Cosméticos','Maquiagem','Skincare','Bebê','Pet','Outras'],show:noIA},
 {id:18,b:4,type:'one',t:'Quantas horas por semana você pode produzir?',o:['1 a 2 horas','3 horas','4 a 6 horas','Mais de 6 horas']},
 {id:19,b:4,type:'one',t:'Qual o melhor dia para produzir?',o:['Segunda','Terça','Quarta','Quinta','Sexta','Sábado','Domingo']},
 {id:20,b:4,type:'many',t:'Qual é a sua maior trava hoje?',h:'Pode marcar mais de uma.',o:['Vergonha','Não sei o que falar','Não sei escolher produto','Falta de tempo','Não sei editar','Postei e não vendi']},
 {id:21,b:4,type:'one',t:'Qual é a sua meta para os próximos 30 dias?',o:['Tenho 1.000 seguidores e quero fazer minha primeira venda','Vendi pouco e quero achar meu produto campeão','Quero escalar mais ainda minhas vendas'],show:a=>caminho(a)>1}
];
```


---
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
