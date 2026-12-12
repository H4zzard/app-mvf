# MVF — ETAPA 01/06: Fundação, auditoria inicial, design escuro global e navegação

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

Primeiro cumpra a instrução 1 original: leia o repositório, descreva em 10 linhas framework, rotas, estado, aulas, suporte e login, apresente o plano de implementação nas seis etapas desta entrega e aguarde minha confirmação antes de editar. Quando eu confirmar, conclua esta etapa (não inicie a etapa 02).

Nesta etapa implemente os tokens, tipografia, componentes base e estrutura de navegação. Use o CSS original e o HTML como referência para dimensões, raios, bordas, sombras, ícones, espaçamentos, toasts, animações, foco, estados selecionados e desabilitados. Remova o tema claro, alternadores e dependência de `prefers-color-scheme`; aplique `color-scheme: dark` e os tokens em todas as telas existentes, inclusive login, aulas, estúdio, perfil, suporte e gestão, sem alterar o conteúdo/fluxo dessas áreas que não foi especificado. Ajuste a cor do PWA conforme o tema, preservando sua atualização e instalação. No celular real, nada de moldura de telefone, painel de notas, seletor de caso ou tela Todos os cards. Respeite Início, Plano, Aulas, Estúdio IA, Perfil, na ordem da fonte. Não copie os toasts de áreas ainda não desenhadas no protótipo como substitutos para rotas reais.

Confirme a cobertura dos 39 cards, as duas coleções de imagens embutidas (`IMG` e `PRINTS`), a matriz dos 10 perfis e o Anexo A. Identifique as diferenças entre os campos do modelo anterior e os novos sem converter dados por suposição. Planeje a persistência e integração para as próximas etapas, sem antecipar o quiz ou o motor. Entregue a fundação escura validada em mobile e desktop. A referência literal desta etapa inclui as instruções originais e as seções 0, 1 e 2.


---

# Trechos originais da especificação (sem alterações)


<!-- Fonte literal: PROMPT-PARA-O-CLAUDE-DO-DEV.md, linhas 1–111 -->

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


