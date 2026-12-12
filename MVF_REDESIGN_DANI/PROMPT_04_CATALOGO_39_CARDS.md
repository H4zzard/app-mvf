# MVF — ETAPA 04/06: Molde único e catálogo integral dos 39 cards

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

Implemente o molde da seção 7 e cada um dos 39 cards da seção 11, incluindo todas as variações de Q11. A seção 11 é transcrita integralmente abaixo: cada título, introdução, ajuda, passo, legenda, imagem, botão, exemplo, aviso, aula, checklist, ordem, emoji e texto deve aparecer como na referência. Reproduza o estado inicial e os estados de expansão e conclusão do HTML. Use os arquivos em `assets/` por chave original, posições/tamanhos de círculos e marcações, sem substituir imagens. Leia também a seção 12 (aulas e dados auxiliares) e o Anexo A (a implementação aprofundada das ferramentas e ações dinâmicas continua na etapa 05).

Estruture os 39 cards como dados, com os IDs originais, sem criar Bxx faltantes por sequência numérica nem omitir cards porque não apareciam na metodologia antiga. Reproduza V1, V2, V3, PRES e todas as variações sem aparecer. Faça o molde com navegação de retorno, barra de etapa, avisos, passo a passo, extras, aulas e suporte, checklist e rodapé conforme a fonte. “Fazer depois” e “Já fiz” têm estados persistentes; nada de bloqueios novos. Preserve as transições e o retorno ao card de origem.

Use as aulas reais e o chat já implementados no App MVF; não atribua um vídeo de nome parecido sem confirmação. Links e mídias que a fonte deixa pendentes devem continuar pendentes, não inventados. Compare cada card no protótipo em modo escuro pelo seletor de casos e pela tela de revisão Todos os cards (apenas como ferramentas de QA, não como tela do aplicativo). Entregue uma conferência 39/39 por ID, com variações e checklist de conteúdo. O catálogo abaixo não é um resumo: implemente tudo.


---

# Trechos originais da especificação (sem alterações)


<!-- Fonte literal: PROMPT-PARA-O-CLAUDE-DO-DEV.md, linhas 212–228 -->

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



<!-- Fonte literal: PROMPT-PARA-O-CLAUDE-DO-DEV.md, linhas 366–3202 -->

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


