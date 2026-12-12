# MVF — ETAPA 06/06: Validação integral e preparação da publicação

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

Não iniciar novo design nem inventar melhorias. Esta etapa verifica e corrige exclusivamente divergências em relação às cinco fontes originais. Leia integralmente todos os documentos e o HTML, inclusive Anexo A e a seção 13 abaixo.

Valide lado a lado o protótipo em modo escuro e o app real: quiz (cada pergunta visível, avanço, back, validação e toasts), geração (6 s, 95%, erro/retry), boas-vindas (3 vídeos, término real, apresentação), mapa (dez fases e estados), 39 cards e variantes, todas as interações, metas e recálculo. Execute os 10 perfis × as duas opções de Q11, total mínimo de 20 combinações, comparando sequência e presença de cards com a matriz e o HTML. Teste também as condições adicionais não cobertas por essas combinações (Q2, Q15, meta, transição de 1.000, múltiplas travas, adiamento e retorno). Registre as diferenças entre fontes usando a regra de precedência original, sem alterar a fonte. Nenhum texto, emoji, ícone, imagem, ordem, token ou estado pode ser trocado por uma versão “equivalente”.

Verifique o escuro único em todas as rotas, mesmo com o sistema operacional em modo claro; sem controles de demonstração; menu de cinco abas conforme fonte; mobile responsivo e sem perda de ações existentes. Valide regressão de login, acessos comprados/manuais/equipe, aulas privadas R2, progresso, gestão/reset autorizado, Nina e atualização PWA. Verifique dados persistidos e isolamento de alunas, sem apagar históricos. Confirme que a nova lógica do plano não interpreta respostas antigas como novas. Teste falhas, retomada e proteção de credenciais. Execute `npm test`, `npm run lint`, `npm run build` e testes de navegador disponíveis; informe separadamente o que ainda exige iPhone/Android físicos ou conta real.

Liste as pendências da seção 13 literalmente e o estado de cada uma, incluindo a definição de canal e vídeos da seção 5. Não apresente como aprovadas as pendências que não estão confirmadas pela Dani. Não faça recomendações de produto. Entregue uma matriz final de conformidade com seções, cards, perfis, Anexo A, telas, cores e estados, indicando apenas comprovado/pendente/divergência. Informe os arquivos e migrations necessários para a publicação, dependências e comandos exatos. Não publique automaticamente. PARE e aguarde autorização específica para qualquer alteração remota.


---

# Trechos originais da especificação (sem alterações)


<!-- Fonte literal: PROMPT-PARA-O-CLAUDE-DO-DEV.md, linhas 3265–3278 -->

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


