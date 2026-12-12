# MVF — ETAPA 02/06: Novo quiz, geração do plano, três vídeos obrigatórios e apresentação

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

Implemente as seções 3, 4 e 5, consultando a seção 14 e o código completo do protótipo. Substitua a triagem antiga no novo fluxo; não reaproveite a numeração antiga como se tivesse o mesmo significado. Use a ordem real da tabela/QS, não a ordem numérica. Reproduza a tela inicial, orbe, chips, contador 40, cinco segmentos, avanço de 320 ms, voltar, campo adicional, limites, validação, condições, textos e toasts exatamente como aparecem no HTML. Respeite Q13 antes de Q10, a Q22 condicional e os campos do comercial. Aplique a persistência de respostas do Anexo A.1, com acesso restrito conforme o sistema real; mantenha os controles de privacidade.

Implemente a tela de seis segundos, os quatro checks na ordem e o estado de 95%/erro/retry, esperando a geração real. Integre o contrato do motor da seção 9 com dados reais (o motor completo será concluído na etapa 03), sem simular plano salvo. Após “Ver meu plano”, implemente as três boas-vindas obrigatórias, stories, textos, estados e bloqueio de avanço até término real, sem “Pular”. O tempo de 3 segundos do protótipo não vale como prova de vídeo assistido no real. Procure correspondência exata no catálogo de aulas/R2, sem inventar ou substituir vídeos; marque V1/V2/V3 apenas quando assistidos. Implemente a apresentação e publicação PRES com o texto, validação e estado publicados da fonte. Use um canal real já definido se existir; se faltar definição, preserve a pendência da seção 13/5 e não simule publicação. Persistir retomada do quiz, vídeo e apresentação.

Valide todas as ramificações e os controles. Não marque a jornada como pronta se houver mídia ou canal não definido. Os trechos originais anexos são as seções 3–5 e 14. A.1 e seção 9 são referências transversais no arquivo completo.


---

# Trechos originais da especificação (sem alterações)


<!-- Fonte literal: PROMPT-PARA-O-CLAUDE-DO-DEV.md, linhas 112–196 -->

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



<!-- Fonte literal: PROMPT-PARA-O-CLAUDE-DO-DEV.md, linhas 3279–3308 -->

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


