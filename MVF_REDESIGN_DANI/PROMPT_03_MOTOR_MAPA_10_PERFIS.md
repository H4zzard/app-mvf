# MVF — ETAPA 03/06: Motor de regras, quatro caminhos e mapa personalizado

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

Implemente o motor determinístico das seções 3.3 e 9, com a matriz de `plano-por-perfil.html` e a função `blocks()`/`PLANO` do protótipo como referências. São quatro caminhos e dez perfis; não use o motor antigo para substituir a lógica nova. Inclua todas as condições e acréscimos, Q11 nas duas variantes, Q2, Q15, Q17, Q19, Q8/Q9 e o estado de 1.000 seguidores. Respeite o que NÃO muda o plano. Reproduza as listas na ordem efetiva do protótipo. Compare com a matriz; se houver discrepância, siga o HTML e registre para a Dani, sem corrigir por conta própria.

Implemente o mapa da seção 6: cabeçalho, anel, justificativa, próxima etapa, revisão semanal, Mudei de fase (tela concluída na etapa 05), meta da semana, accordion das dez fases, estados e transição de 1.000 seguidores. Não reintroduza bloqueios por seguidores. B07/B37, Fazer depois, revisões opcionais e B12 seguem o critério exato do protótipo de próxima etapa, inclusive fallback quando aplicável. Conserve feitos, adiados, checks e histórico pelo ID estável novo, isolados de registros antigos sem equivalência confirmada.

Para alimentar o mapa, use desde já os metadados reais dos 39 cards da seção 11 (ID, fase, título, tempo, regra, meta), sem inventar conteúdo. A implementação integral do molde e do catálogo fica na etapa 04. Use a fonte completa para os estados variáveis. Teste a lista e ordem de cards dos dez perfis com as duas respostas de Q11, além das variações condicionais. Entregue o mapa real integrado às respostas e à persistência; não declare cards completos antes da etapa 04.


---

# Trechos originais da especificação (sem alterações)


<!-- Fonte literal: PROMPT-PARA-O-CLAUDE-DO-DEV.md, linhas 197–211 -->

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



<!-- Fonte literal: PROMPT-PARA-O-CLAUDE-DO-DEV.md, linhas 242–330 -->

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


