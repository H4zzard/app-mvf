# Vídeos Virais: biblioteca de referências

Esta página mostra vídeos reais em cards verticais. Cada card traz:
- a miniatura (um quadro do próprio vídeo);
- o GMV;
- a legenda;
- o produto;
- o botão **Modelar vídeo**, que abre o pop-up da PostIQ (D198; opções da D209).

No fim da lista, **Ver mais vídeos** também abre o pop-up da PostIQ. Planos, preços e textos: só em
`src/config/postiq-oferta.ts` (iguais ao site postiq.com.br; há teste).

O vídeo toca dentro do app, num player HTML5. O arquivo vem do Storage privado, por uma URL temporária.

## Regras inegociáveis

- **Só dados informados pela equipe.** Nada de GMV, legenda, preço, visualizações, ranking ou comissão inventados. Campo vazio:
  - o card omite a legenda e o produto;
  - o GMV aparece como "GMV não informado".
- **GMV é faturamento BRUTO atribuído ao vídeo.** Não é lucro nem comissão, e a tela diz isso.
  - Para publicar com GMV, a **origem** e a **data de referência** são obrigatórias.
  - Valor informado arredondado ("R$ 228 mil") aparece nos detalhes como "cerca de R$ 228.000,00".
- **Nada sobre o criador.** O validador recusa nome, arroba, foto, perfil ou link, inclusive dentro da legenda. Se a autorização exigir crédito, ele vai em `rights.credit` e aparece discreto nos detalhes.
- **Para publicar, três coisas são obrigatórias:**
  - autorização de uso (`rights.authorized: true`);
  - a miniatura;
  - o arquivo já enviado ao Storage.
- **Quem vê o quê:**
  - alunas veem só os vídeos com status `publicado`;
  - sem nenhum publicado, a página mostra "Em breve";
  - a demo local mostra também os rascunhos, rotulados.
- **O catálogo guarda só metadados e caminhos.** Nunca o MP4 e nunca uma URL (assinada ou não).
- **O navegador nunca escolhe o arquivo.** Ele manda só o **ID** do vídeo. O servidor então:
  1. confere sessão, acesso ativo, existência e status publicado;
  2. pega o caminho do catálogo;
  3. gera a URL temporária com a chave de serviço (que nunca vai ao navegador).
- **Nenhum byte de vídeo passa pela Vercel.** O navegador baixa direto do Storage, por requisições parciais (`Range`).
- **"Modelar vídeo" abre o pop-up da PostIQ (D198), nunca o Estúdio.** A PostIQ é um aplicativo à parte, sem mensalidade
  (D209). Cada opção abre a página dela no site (`/comecar` e `/atelier/painel/plano`) em nova aba; nenhum dado da aluna é enviado.
  - Opções e preços só os do site (Vídeo avulso R$ 0,96/s; Ateliê por 1 ano R$ 197,00 único), sem garantia nem desconto inventados.
- **Os salvos ficam na memória da sessão** e não há persistência real. A tela diz isso.

## Arquitetura

| Arquivo | Papel |
|---|---|
| `src/content/virais-oficiais.json` | Catálogo oficial: metadados e chaves de arquivo. |
| `src/lib/virais/types.ts` | Contratos. `ViralCard` é o que vai ao navegador (sem chave, hash ou bucket). |
| `src/lib/virais/schema.ts` | Validação e portão de publicação. |
| `src/lib/virais/media.ts` | Camada de mídia (pura): chaves seguras, prazo da URL, `decidePlayback`. |
| `src/lib/virais/server.ts` | `server-only`: assina URLs no Supabase depois da decisão; imagens em lote. |
| `src/app/(app)/videos-virais/actions.ts` | Server Action `requestViralPlayback(id)`. |
| `src/lib/virais/{format,filters,studio-seed,import,mp4}.ts` | Formatação pt-BR, filtros, ponte com o Estúdio, importação, leitor de MP4. |
| `src/components/virais/*` | Biblioteca, card e player. |
| `scripts/virais.ts` | CLI `npm run virais`. |

### Provedores de mídia

Cada arquivo tem `provider` + `bucket` + `key`. Trocar de provedor é mudar esses campos; os cards, o catálogo e o player não mudam.

| Provedor | Uso | Estado |
|---|---|---|
| `supabase` | Vídeos (bucket privado `videos-virais`), URL assinada de 15 min a 1 h | Implementado |
| `local` | Miniaturas em `public/virais/thumbs/` (versionadas, cache de 1 dia) e, só na demo local, vídeos em `public/media-local/` (fora do Git) | Implementado |
| `r2` | Cloudflare R2 | Contrato pronto; responde "indisponível" até ser implementado |

**Por que as miniaturas são locais:**
- **Custo:** cada abertura da página carregaria cerca de 330 KB do Storage, que tem cota de tráfego baixa no plano Free.
- **Cache:** as URLs assinadas mudam a cada pedido, então o navegador não guardaria as imagens.

As miniaturas ficam acessíveis sem login (quadros de vídeos já públicos). Para protegê-las também, mude o `thumbnail.provider` para `supabase`, envie os arquivos para `thumbnails/` e o servidor passa a assiná-las (prazo de 6 h).

## Passo a passo

### 1. Onde colocar os vídeos originais

Coloque os MP4 numa pasta sua, fora do projeto (ex.: `~/Documents/MVF-Virais/`), com o nome `viral-NNN.mp4`. Os 9 iniciais estão hoje em `~/Downloads/`.

```bash
npm run virais -- inspect ~/Documents/MVF-Virais
```

Mostra, para cada arquivo:
- formato, duração, resolução e tamanho;
- compatibilidade com celular (H.264 + AAC + fast start);
- duplicatas.

Funciona **sem FFmpeg**.

### 2. Como comprimir

Os 9 vídeos iniciais **não precisam** de conversão: já são H.264 High + AAC, 576×1024, com fast start. Recomprimir um arquivo que já veio comprimido do TikTok só perde qualidade.

```bash
# Cópia pronta (corrige fast start se faltar, sem recomprimir). Os originais nunca são alterados.
npm run virais -- prepare ~/Documents/MVF-Virais --out ~/Documents/MVF-Virais-prontos

# Opcional: recomprimir (H.264 High, CRF 23, yuv420p, AAC 96k, fast start, largura máx. 720, sem esticar)
npm run virais -- prepare ~/Documents/MVF-Virais --out ~/Documents/MVF-Virais-prontos --reencode
```

O `--reencode` precisa do FFmpeg, que esta máquina não tem (e não tem Homebrew). Duas formas de instalar:
- com Homebrew: `brew install ffmpeg`;
- sem Homebrew: baixe o binário estático para macOS do site oficial (ffmpeg.org → Download → macOS) e coloque `ffmpeg` e `ffprobe` em `~/.local/bin`.

### 3. Como gerar miniaturas

- Coloque a miniatura em `public/virais/thumbs/<id>.webp`.
  - Formato WebP, 576×1024 (9:16), menos de 100 KB.
  - Sempre um quadro real do vídeo, nunca uma imagem gerada por IA.
- Com FFmpeg, o `prepare` extrai um quadro representativo automaticamente (filtro `thumbnail`, pulando o 1º segundo).
- Sem miniatura fornecida, use um quadro do vídeo pausado. Foi o caso de `viral-001`, `viral-006` e `viral-009`:
  - o quadro foi escolhido entre 20 candidatos;
  - foram descartados quadros escuros, lavados, sem contraste ou em transição;
  - venceu o mais nítido.
- Confira sempre a imagem antes de publicar.

### 4. Como criar o bucket no Supabase

> **Antes:** confirme no painel qual é o projeto de PRODUÇÃO. O CLI mostra o ref mascarado e exige os 4 últimos caracteres para executar.

**Opção A, pelo CLI** (cria o bucket se não existir e recusa um bucket público):

```bash
npm run virais -- upload --env-file .env.producao --dir ~/Documents/MVF-Virais-prontos      # PRÉVIA: não envia nada
```

**Opção B, pelo painel:** Storage → New bucket. Preencha:
- nome: `videos-virais`;
- **Public: desligado**;
- File size limit: 50 MB;
- Allowed MIME types: `video/mp4, image/webp, image/jpeg, image/png`.

### 5. Como configurar as permissões

**Não crie nenhuma policy em `storage.objects` para este bucket.** Sem policy, nenhuma aluna (nem visitante) lista ou baixa arquivos diretamente.

O único caminho é a URL temporária que o servidor gera com `SUPABASE_SERVICE_ROLE_KEY`, depois de autorizar a aluna. Essa variável já existe no servidor (webhook Kiwify) e nunca é `NEXT_PUBLIC_`. Nenhuma migration é necessária.

### 6. Como enviar os arquivos

Só depois da sua autorização:

```bash
npm run virais -- upload --env-file .env.producao --dir ~/Documents/MVF-Virais-prontos \
  --execute --confirm-project XXXX     # XXXX = 4 últimos caracteres do ref mostrado na prévia
```

Antes de enviar, o CLI confere se o hash de cada arquivo bate com o catálogo. Ele não sobrescreve arquivos existentes (`upsert: false`). Destino: `videos-virais/videos/<id>.mp4`.

### 7. Como cadastrar GMV, legenda e produto

1. Preencha `docs/virais/modelo-importacao.csv`, já com os 15 vídeos. Regras das células:
   - célula vazia mantém o valor atual;
   - `-` apaga o valor;
   - GMV aceita `R$ 228 mil`, `228000` e `1,2 mi`.
2. Gere a prévia e depois grave:

```bash
npm run virais -- import docs/virais/modelo-importacao.csv --dir ~/Documents/MVF-Virais-prontos   # PRÉVIA
npm run virais -- import docs/virais/modelo-importacao.csv --dir ~/Documents/MVF-Virais-prontos --write
npm run virais -- check && npm test
```

O que a importação valida:
- IDs e arquivos duplicados (inclusive o mesmo vídeo com outro nome);
- arquivos ausentes;
- GMV e preço inválidos;
- formato incompatível;
- tamanho acima de 50 MB;
- status e campos obrigatórios;
- colunas de criador.

Para produtos:
- **Imagem:** coloque o arquivo em `public/virais/produtos/` e informe o nome na coluna `produto_imagem`.
- **Produto do Marketplace MVF:** informe o `produto_marketplace_id`. O nome, a imagem e o preço passam a vir do cadastro oficial.
- **Produto externo:** fica como "referência de conteúdo" e não cria cadastro no Marketplace.

### 8. Como vincular o arquivo ao card

O `id` liga tudo:

| Item | Caminho |
|---|---|
| Arquivo enviado | `videos/<id>.mp4` |
| Miniatura | `public/virais/thumbs/<id>.webp` |
| Card | registro `<id>` no catálogo |

A importação mede o arquivo (tamanho, hash, duração e resolução) e preenche o `video` sozinha.

### 9. Como publicar um vídeo

1. Envie o arquivo (passo 6).
2. Teste a reprodução com uma conta de aluna de teste.
3. Na planilha, preencha estas colunas:
   - `autorizado` = `sim`;
   - `gmv_origem`;
   - `gmv_data`;
   - `status` = `publicado`.
4. Importe com `--write`.
5. Rode `npm run virais -- check`, `npm test`, `npm run lint` e `npm run build`.
6. Faça commit e deploy.

Com o primeiro vídeo publicado, a página deixa de ser "Em breve" para as alunas.

### 10. Como atualizar informações

Importe uma planilha só com `id` e as colunas que mudaram. O `id` **nunca** muda, porque os salvos dependem dele. Para tirar um vídeo do ar, use `status = arquivado`.

### 11. Como adicionar novos vídeos depois

Repita os passos 1 a 9 com IDs novos (`viral-010`, …). A página carrega 20 cards por vez ("Mostrar mais vídeos").

Os filtros de **nicho** e **produto** só aparecem quando há pelo menos 2 valores diferentes. A ordenação por GMV só aparece com pelo menos 2 vídeos com GMV.

### 12. Como migrar para o Cloudflare R2

1. Crie um bucket privado no R2 e copie os mesmos caminhos (`videos/<id>.mp4`).
2. Implemente o ramo `r2` em `decidePlayback` (`media.ts`) e a assinatura em `server.ts`, com URL pré-assinada S3 e as chaves só no servidor.
3. Troque `video.provider` para `r2` (e o `bucket`) no catálogo, vídeo a vídeo ou todos de uma vez.

Cards, catálogo e player não mudam. O R2 não cobra tráfego de saída, o que importa quando o número de alunas crescer (veja o consumo abaixo).

## Consumo estimado (só para a equipe)

Os 15 vídeos (desde 17/12/2026) somam **121,6 MB** (116,0 MiB), cerca de 12% de 1 GB de armazenamento. As miniaturas somam 0,62 MB e são servidas pela Vercel.

Tráfego no cenário em que **cada aluna assiste aos 15 vídeos inteiros uma vez por mês**:

| Alunas | Tráfego/mês |
|---|---|
| 100 | ≈ 12 GB |
| 500 | ≈ 61 GB |
| 1.000 | ≈ 122 GB |

- **Cota do Free:** o tráfego incluído é de poucos GB por mês (confira o valor atual em Usage no painel). Com 15 vídeos, ele cobre cerca de 40 alunas nesse cenário.
- **Revisões:** rever um vídeo baixa de novo, porque a URL muda a cada abertura.
- **Planos:** acima disso, pense no plano Pro (tráfego incluído maior) ou no R2.

Confira os preços atuais antes de decidir.
