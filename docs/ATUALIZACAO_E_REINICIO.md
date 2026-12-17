# Atualização do app e reinício controlado da triagem

Situação em 10/12/2026 (D178–D181). Escrito para quem opera o app: equipe técnica e responsável.

## 1. Por que a expert não viu a triagem nova (diagnóstico)

Causas investigadas uma a uma, a partir do código e do repositório:

| Possível causa | O que foi encontrado | Conclusão |
|---|---|---|
| Código antigo em produção | Produção = `d117eab` (D175). D176/D177 e esta entrega estão só na máquina local, sem commit. | **Confirmada** para os textos novos. |
| Portão SCALE desligado | `lancamento` é impossível enquanto `privacyNotice` estiver pendente. Só `homologacao` liga a SCALE, e apenas para contas do grupo (`scale_rollout`). Fora disso a aluna vai ao `/onboarding` antigo. | **Causa mais provável.** Sem `MVF_SCALE_MODE=homologacao` + conta no grupo, ninguém vê a triagem nova. |
| Migration SCALE ausente | O operador confirmou que `20261208120000_scale_persistencia.sql` já está aplicada e verificada em produção. | Descartada para produção. Não reaplicar. |
| Conta classificada como antiga | Conta com plano anterior válido continua no plano anterior (D175/D176). | Possível se a expert usou a conta dela. Use uma conta de teste separada (§4). |
| Triagem antiga gravada no Supabase | Só existe se a migration e o portão estiverem ligados. Não havia como reiniciar. | Resolvido pelo “Reiniciar triagem” (§2). |
| Service worker velho | Não existia service worker, manifest nem Cache Storage no app (antes desta entrega). | **Descartada.** |
| Dados velhos no navegador | Sem localStorage nem IndexedDB; sessionStorage só na demo local. | **Descartada.** |
| Cache da Vercel ou do Next | Páginas privadas saem com `private, no-store` (Supabase SSR). Sem `use cache` com dado da aluna. | **Descartada.** |

Antes desta entrega o “app instalado” era só um atalho (sem manifest). Agora há manifesto e instalação (§6).

## 2. Reiniciar triagem (Gestão → Alunas → aluna)

Como funciona:
- Só aparece para quem tem papel **admin**, e só em **contas de teste** (lista `scale_test_accounts`, mantida pelo CLI).
- O card mostra:
  - a conta;
  - a situação da triagem e o número de respostas;
  - se existe plano SCALE e se existe plano anterior;
  - quantas vezes a conta já foi reiniciada;
  - o que será reiniciado e o que fica preservado.
- Para executar, escreva o motivo e marque a confirmação.
- O banco faz tudo numa transação:
  1. confere o papel admin e se a conta é de teste;
  2. trava a conta;
  3. confere se nada mudou desde a prévia (senão: “mudou, abra de novo”);
  4. arquiva a jornada em `scale_journey_archive`;
  5. reinicia a triagem no lugar e apaga o plano SCALE e as perguntas 3–6;
  6. registra a ação em `admin_audit_log` (`scale.reset`).
- Fica preservado:
  - conta de login e compra;
  - papéis e grupo;
  - plano anterior;
  - histórico de planos SCALE;
  - conversas da Nina;
  - outras funcionalidades e outras alunas.
- Depois do reinício, a conta volta ao início do primeiro acesso:
  1. vídeo de boas-vindas e vídeo da Tribo;
  2. aviso de dados, com nova ciência;
  3. todas as perguntas aplicáveis e a estruturação do perfil;
  4. geração do plano e Início personalizado.
- Aparelho antigo:
  - o rascunho antigo não é regravado, porque a revisão só cresce;
  - “Já fiz” com o plano antigo é recusado, e a tela recebe o estado atual;
  - a aba aberta descarta o que tinha ao ver a marca de reinício.
- Recuperar uma jornada arquivada é feito só por SQL, pela administração: `select * from public.scale_journey_archive where user_id = '<uuid>' order by archived_at desc;`

## 3. Migration do reinício: nome, dependências e verificação

- **Nome exato:** `supabase/migrations/20261210120000_scale_reinicio_triagem.sql`.
- **Depende de:**
  - `20261208120000_scale_persistencia.sql`, que já está aplicada e verificada em produção e **não deve ser
    reaplicada**. Dela vêm `scale_triage`, `scale_records`, `scale_team_answers`, `scale_plan_history`,
    `scale_rollout` e `private.has_staff_role`;
  - `20261121120000_mvf_acesso_e_persistencia.sql`, a base. Dela vêm `profiles`, `user_plan_snapshots`,
    `admin_audit_log` e `private.has_active_access`.
- **O que muda:**
  - acrescenta duas colunas, com valor padrão 0;
  - cria duas tabelas sem acesso pela API;
  - cria duas funções só para admin;
  - redefine `scale_save_record` com a MESMA assinatura. A única diferença é que o primeiro plano depois de um
    reinício começa acima do plano arquivado.
- **Riscos:**
  - não apaga dados, é idempotente e não muda `scale_schema_version`;
  - o app publicado hoje continua funcionando com ela;
  - o app novo funciona sem ela (há teste disso). Nesse caso, o reinício só fica indisponível.
- **Não use `supabase db push`:** ele empurraria também as propostas pendentes, `20261127150000` e `20261129120000`.

**Verificação SOMENTE LEITURA:** cole `supabase/checks/scale_estado_somente_leitura.sql` no SQL Editor. É um único
SELECT, sem dados de alunas. Compare as linhas:

| Linha | Antes | Depois |
|---|---|---|
| 1 projeto | confira o ref na URL do painel | igual |
| 3 versão do esquema SCALE | `1` | `1` |
| 6 políticas nas scale_* | `0` | `0` |
| 7 tabelas legíveis por anon/authenticated | `nenhuma` | `nenhuma` |
| 8 funções executáveis por anon | `nenhuma` | `nenhuma` |
| 9 funções executáveis por authenticated | `scale_admin_detail`, `scale_admin_list`, `has_staff_role` | as mesmas, mais `scale_admin_reset_preview(uuid)` e `scale_admin_reset_triage(uuid,integer,integer,text)` |
| 10 SECURITY DEFINER sem search_path | `nenhuma` | `nenhuma` |
| 15 reinício de contas de teste | `ausente (migration 20261210120000 não aplicada)` | `0 / 0` |
| 16 migration 20261210120000 registrada | `0` | `0` pelo SQL Editor; `1` se registrada com `supabase migration repair --status applied 20261210120000` |
| 17 colunas de proteção do reinício | `0 de 2` | `2 de 2` |

Se a linha 3 não disser `1` **antes**, pare: o projeto aberto não é o que tem a SCALE.

## 4. Conta de teste da expert: comandos completos

Os comandos rodam na sua máquina, contra o projeto Supabase do deploy que a expert vai abrir. Cada um primeiro
mostra uma prévia (sem `--execute`); depois, o mesmo comando com `--execute` grava e registra auditoria.

Preencha as quatro variáveis abaixo com os valores reais. Elas são as únicas entradas.
- **`MVF_ENV_FILE`:** o arquivo de ambiente com as chaves do projeto certo. O nome do arquivo não prova o
  ambiente: confira o ref, como na linha 1 da verificação.
- **`MVF_TESTE_EMAIL`:** um e-mail só de teste, cuja caixa de entrada a expert acesse. O login é por link enviado
  a esse e-mail.
- **`MVF_ADMIN_EMAIL`:** o e-mail com que VOCÊ entra no app para reiniciar.
- **`MVF_OPERADOR`:** o seu nome, que vai para a auditoria.

```bash
cd "/Users/lucaslopes/Documents/app mvf"
export PATH="$HOME/.local/node/bin:$PATH"
export MVF_ENV_FILE=".env.homolog"
export MVF_TESTE_EMAIL="COLOQUE_AQUI_O_EMAIL_DE_TESTE_DA_EXPERT"
export MVF_ADMIN_EMAIL="COLOQUE_AQUI_O_SEU_EMAIL_DE_ADMIN"
export MVF_OPERADOR="COLOQUE_AQUI_O_SEU_NOME"
alias mvfnode='node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --env-file="$MVF_ENV_FILE"'

# 1. Acesso de aluna para a conta de teste (cria a conta Auth sem enviar e-mail e dá acesso manual)
mvfnode scripts/access.ts grant --email "$MVF_TESTE_EMAIL" --actor "$MVF_OPERADOR" --reason "conta de teste da expert"
mvfnode scripts/access.ts grant --email "$MVF_TESTE_EMAIL" --actor "$MVF_OPERADOR" --reason "conta de teste da expert" --execute

# 2. Grupo controlado (só quem está no grupo vê a SCALE com MVF_SCALE_MODE=homologacao)
mvfnode scripts/scale-rollout.ts add --email "$MVF_TESTE_EMAIL" --cohort homologacao --actor "$MVF_OPERADOR"
mvfnode scripts/scale-rollout.ts add --email "$MVF_TESTE_EMAIL" --cohort homologacao --actor "$MVF_OPERADOR" --execute

# 3. Lista de contas de teste (sem isto, o banco recusa o reinício)
mvfnode scripts/scale-test-account.ts add --email "$MVF_TESTE_EMAIL" --label expert --actor "$MVF_OPERADOR"
mvfnode scripts/scale-test-account.ts add --email "$MVF_TESTE_EMAIL" --label expert --actor "$MVF_OPERADOR" --execute

# 4. Papel admin para quem vai reiniciar (pule se você já é admin)
mvfnode scripts/admin-role.ts grant --email "$MVF_ADMIN_EMAIL" --role admin --actor "$MVF_OPERADOR"
mvfnode scripts/admin-role.ts grant --email "$MVF_ADMIN_EMAIL" --role admin --actor "$MVF_OPERADOR" --execute

# 5. Conferência (só contagens, sem e-mails)
mvfnode scripts/scale-rollout.ts list
mvfnode scripts/scale-test-account.ts list
```

- **Se o seu e-mail de admin ainda não tem conta no app:** acrescente `--create-user` ao comando 4 com `--execute`.
- **Ao terminar a validação** (desliga, não apaga):

```bash
mvfnode scripts/scale-test-account.ts remove --email "$MVF_TESTE_EMAIL" --actor "$MVF_OPERADOR" --execute
mvfnode scripts/scale-rollout.ts remove --email "$MVF_TESTE_EMAIL" --actor "$MVF_OPERADOR" --execute
mvfnode scripts/access.ts revoke --email "$MVF_TESTE_EMAIL" --actor "$MVF_OPERADOR" --execute
```

Variáveis do deploy que a expert vai abrir (Vercel → Settings → Environment Variables, no ambiente desse deploy):
- **`MVF_SCALE_MODE=homologacao`:** só contas do grupo veem a SCALE; as demais continuam no fluxo atual.
- **`MVF_GESTAO_MODE=real`:** liga Gestão → Alunas, onde fica “Reiniciar triagem”.
- **Não use `MVF_ADMIN_DEMO` junto:** é proibido.

## 5. Atualização automática do app

- **Versão:**
  - cada publicação tem um id;
  - Perfil → “Sobre o aplicativo” mostra a data e o commit;
  - `/api/versao` informa o build e as versões de triagem, metodologia, motor e aviso, sem cache;
  - a versão do app é separada das versões de dados.
- **Quando o app confere:**
  - ao abrir;
  - ao voltar do segundo plano;
  - quando a internet volta;
  - a cada 10 minutos;
  - no botão “Verificar atualizações”.
- **Quando aplica:**
  - ao abrir, ao trocar de tela, com o app em segundo plano, ou quando a aluna toca em “Atualizar”;
  - com a aluna em uso, só aparece “Nova atualização disponível”.
- **Antes de aplicar, espera terminar:**
  - rascunho da triagem não salvo e gravações em andamento;
  - geração do plano e comandos do plano;
  - envio para a Nina e texto digitado;
  - vídeo tocando em player nativo (vídeo dentro de iframe não é detectável).
- **Como aplica:**
  1. ativa o service worker novo;
  2. recarrega uma vez;
  3. mantém a mesma rota, os cookies e a sessão;
  4. mostra “App atualizado”.
- **Proteções:**
  - **Sem laço:** se a versão não “pegou”, o app para e pede para fechar e abrir.
  - **Falha de arquivo (ChunkLoadError):** recarrega no máximo uma vez a cada 5 minutos.
  - **Sem internet:** aparece um aviso no app. Ao abrir sem rede, uma página curta recarrega sozinha quando a conexão volta. Não há sincronização offline, e o app não promete isso.
- **Cache:**
  - só arquivos `/_next/static/*`, por versão;
  - nunca páginas, API, RSC, triagem, plano, Gestão ou Nina;
  - na atualização, apaga só os caches `mvf-*` antigos;
  - nunca mexe em cookies nem no armazenamento do site.
- **Desligar o service worker em emergência:** `MVF_SW=desligado` + redeploy. O SW se remove dos aparelhos na
  próxima visita.

## 6. Instalação (PWA) e compatibilidade

- **Manifesto (`/manifest.webmanifest`, fonte `src/config/pwa.ts`):**
  - nome “App MVF”, nome curto “MVF”;
  - `id` e `scope` `/`, fixos: trocar o id faria o celular ver outro app;
  - abre em `/inicio`, em modo `standalone`;
  - tema e fundo `#150a0e` (fundo escuro da Dani, D184).
- **Ícones (D197):** monograma do app, NUNCA a logo da NUMI. Quadrado inteiro no vinho `#b3173b` (`--brand`), opaco e sem
  borda, com “MVF” em branco (Plus Jakarta Sans 800) no centro, dentro da área segura; declarados `any` e `maskable`:
  - `public/pwa/mvf-icon-192.png` (192×192);
  - `public/pwa/mvf-icon-512.png` (512×512);
  - `public/pwa/mvf-apple-touch-icon.png` (180×180);
  - `src/app/favicon.ico` (16, 32 e 48 px, mesmo desenho).
- **Quem já instalou:** o Android troca o ícone e a tela de abertura sozinho quando o Chrome confere o manifesto de novo
  (pode levar até cerca de um dia). No iPhone o ícone da tela inicial não se atualiza: é preciso remover o atalho e
  adicionar de novo pelo Safari (Compartilhar → Adicionar à Tela de Início).
- **iPhone:**
  - o app abre em tela cheia;
  - a barra de status fica em `default`: o conteúdo começa abaixo dela e o layout não muda;
  - a área segura inferior continua com `env(safe-area-inset-*)`;
  - o Next 16 emite `mobile-web-app-capable`, e o iOS lê `display: standalone` do manifesto.
- **Cor da barra durante o uso:** com o app aberto, vale a cor da página, que é off-white como hoje. O borgonha do
  manifesto aparece na abertura e no seletor de apps.
- **Autenticação:** `/inicio` é privada. Sem sessão, o Proxy leva ao login e volta para o Início depois.
- **Service worker:**
  - não guarda manifesto nem ícones, só `/_next/static`;
  - o manifesto fica fora do Proxy;
  - Chrome considera o app instalável nos dois builds do teste A/B.
- **Versão:**
  - o manifesto é igual entre versões, então o celular nunca reinstala;
  - a troca de versão vem pelo service worker e pela política de atualização (§5).
- **Skew Protection da Vercel:**
  - **Quem define o id:** a Vercel injeta `NEXT_DEPLOYMENT_ID`. Se o `next.config` definisse outro valor, o build seria abortado, e ids próprios não podem começar com `dpl_`. Por isso, na Vercel, o config NÃO define `deploymentId` (teste em `security-headers.test.ts`). A versão do app usa `NEXT_DEPLOYMENT_ID`, ou `VERCEL_DEPLOYMENT_ID` sem a Skew Protection.
  - **Navegação completa:** recarga e abertura do app sempre chegam ao deploy mais recente, o que é a regra da Vercel. O service worker sempre busca a navegação na rede.
  - **Arquivos da versão anterior:** continuam respondendo durante a idade máxima configurada, 12 h no plano Pro. Depois disso, um arquivo velho falha e o app recupera com uma recarga, no máximo uma a cada 5 min.
  - **Verificação de versão:** `/api/versao` vai sem cookies (`credentials: "omit"`), sem `?dpl=` e sem cabeçalho de deployment. Ela sempre responde o deploy atual.

## 7. Checklist em aparelho físico (não executado — precisa de iPhone/Android e Supabase reais)

1. iPhone (Safari e atalho na tela inicial) e Android (Chrome e atalho):
   - abrir a versão A;
   - publicar a B;
   - voltar ao app: aparece “Nova atualização disponível” ou o app atualiza ao trocar de tela;
   - Perfil mostra a versão B.
2. Com o app fechado durante a publicação: ao abrir, já está na B, sem pedir login.
3. Durante a triagem (resposta digitada, sem trocar de tela): a atualização espera e a resposta não se perde.
4. Durante a geração do plano: não recarrega até terminar.
5. Vídeo dos primeiros passos tocando: não é interrompido.
6. Modo avião: aviso de sem internet. Ao voltar a rede, o app volta.
7. Reinício:
   - reiniciar a conta de teste com o aparelho A aberto no plano;
   - o aparelho A recebe conflito e mostra o estado novo;
   - o aparelho B começa do vídeo de boas-vindas.
8. Login preservado depois de cada atualização (iOS mantém o cookie da sessão do atalho).
9. Duas abas: só a que aplicou recarrega; a outra atualiza ao navegar.
10. Instalação:
    - **iPhone:** Safari → Compartilhar → “Adicionar à Tela de Início”. O ícone NUMI e o nome “MVF” aparecem, e o
      app abre sem a barra do Safari.
    - **Android:** Chrome → “Instalar app”.
    - **Login no iPhone:** o login é por link de e-mail. No iPhone, o app instalado guarda a sessão separada do
      Safari, e o link do e-mail abre no Safari. Ordem recomendada: entrar primeiro no Safari, depois adicionar à
      Tela de Início e conferir se o app instalado abre já logado. Se abrir no login, registre: esse é um limite
      do login por link, e a correção (código digitado no app) é uma decisão separada. No Android, a sessão é
      a mesma do Chrome.

## 8. Checklist operacional (na ordem)

1. **Código:**
   - revise e faça o commit das mudanças locais (D176–D181);
   - ainda não faça o push.
2. **Supabase:**
   - abra o projeto do deploy da expert e confira o ref na URL;
   - rode `supabase/checks/scale_estado_somente_leitura.sql`;
   - confirme a coluna “Antes” do §3: linha 3 = `1`, linha 15 = ausente, linha 17 = `0 de 2`.
3. **Supabase:**
   - no SQL Editor, cole o conteúdo inteiro de `supabase/migrations/20261210120000_scale_reinicio_triagem.sql` e execute;
   - rode o check de novo e confirme a coluna “Depois”.
   - Não use `db push` e não reaplique a `20261208120000`.
4. **Vercel:**
   - em Settings → Advanced, ligue a Skew Protection;
   - no ambiente do deploy da expert, defina `MVF_SCALE_MODE=homologacao` e `MVF_GESTAO_MODE=real`.
5. **Publicar:**
   - faça o push e aguarde o deploy ficar “Ready”;
   - abra `https://<seu-domínio>/api/versao`: o `build.id` deve ser o id desse deploy.
6. **Contas:** rode os comandos do §4, primeiro a prévia e depois `--execute`.
7. **Admin:**
   - entre no app com o seu e-mail de admin;
   - abra Gestão → Alunas → conta de teste;
   - o card “Reiniciar triagem” deve aparecer.
8. **Expert:**
   - entra com o e-mail de teste, primeiro no navegador;
   - instala o app (§7, item 10);
   - no Perfil → “Sobre o aplicativo”, a versão deve ser a deste deploy;
   - faz o primeiro acesso completo: vídeos, aviso, todas as perguntas, estrutura, plano e Início.
9. **Reinício:**
   - em Gestão, escreva o motivo, marque a confirmação e toque em “Reiniciar triagem”;
   - a expert reabre o app e deve voltar ao vídeo de boas-vindas.
10. **Atualização:**
    - publique qualquer commit novo e aguarde o “Ready”;
    - no aparelho da expert, Perfil → “Verificar atualizações” → “Atualizar aplicativo”;
    - a versão muda, a sessão continua e o plano continua.
11. **Fim da validação:** rode os comandos de remoção do §4.
