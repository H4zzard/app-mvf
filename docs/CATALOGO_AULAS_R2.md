# Aulas no Cloudflare R2 — inventário, catálogo e integração (D183)

> Inventário feito em 11/12/2026, **somente leitura**, com a credencial de LEITURA (`npm run aulas-r2 -- inventario --sondar`).
> Nada foi enviado, baixado por inteiro, recomprimido, renomeado, movido ou apagado. A sondagem leu só o índice
> (caixa `moov`) de cada vídeo por HTTP Range: **11,4 MB lidos** de 6,60 GB.

## 1. Resumo

| Item | Valor |
|---|---|
| Bucket | `mvf-aulas` (privado) · conta `29cd…f9a8` |
| Pastas | 16 (13 com vídeo; 3 vazias: “Configurações Essências”, “Live Shop”, “Seja Reconhecida”) |
| Objetos | 79 arquivos, **todos vídeo** (`.mp4`, `Content-Type: video/mp4`); nenhum arquivo que não seja vídeo |
| Tamanho total do bucket | **6,60 GB** (6.603.077.801 bytes) |
| Franquia gratuita do R2 | 10 GB-mês **por conta** (não por bucket). Este bucket ocupa **66,0 %** dela; meta operacional de 9 GB: dentro. O uso da **conta inteira** (outros buckets) só aparece no painel da Cloudflare → R2 → Overview |
| Formato | H.264 (`avc1`) + AAC (`mp4a`) em MP4: toca nativamente em iPhone, Android, desktop e PWA |
| Resolução | 77 em 1280×720; 2 em 1920×1080 |
| Duração somada | 5 h 24 min (todas) · 4 h 56 min (as 71 do catálogo) |
| `moov` no início (faststart) | 78 de 79. Exceção: `Primeiro Acesso/01. Primeiro acesso Kiwify.mp4` (índice no fim: toca com Range, início um pouco mais lento; só melhora regravando o arquivo, o que esta etapa não faz) |
| Aulas no catálogo oficial | **71** em 12 módulos (IDs `l-…` estáveis) |
| Fora do catálogo (decisão da equipe) | 8 arquivos (ver §4) |
| Nomes | Preservados exatamente (espaços, acentos, `:`). 64 chaves estão em Unicode decomposto (NFD) e são usadas como estão |

## 2. Pastas do bucket × módulos do catálogo

A pasta corresponde ao módulo **pelo nome**. Capas, títulos, trilhos e ordem dos módulos não mudaram.

| Pasta no bucket | Módulo no catálogo | Vídeos |
|---|---|---|
| Primeiro Acesso | `m-primeiro-acesso` · Primeiro acesso | 1 |
| Primeiros Passos | `m-primeiros-passos` · Primeiros passos | 4 (+1 sem nome, §4) |
| Configurações Essências | `m-configuracoes-essenciais` · Configurações essenciais | 0 (pasta vazia; grafia “Essências” na pasta) |
| Protocolo Pré Postagem | `m-protocolo` · Protocolo pré-postagem | 10 |
| Virando Creator do Tiktok Shop | `m-virando-creator` | 15 |
| Venda no Tiktok Usando a sua Imagem | `m-venda-sua-imagem` | 7 |
| Venda no Tiktok Sem Aparecer | `m-venda-sem-aparecer` | 5 |
| Sua Vitrine Viral do Zero | `m-vitrine-viral` | 7 |
| Live Shop | `m-live-shop` | 0 (pasta vazia) |
| NUMI: O produto exclusivo | `m-numi-produto` | 4 |
| Laboratório de Avatares | `m-laboratorio-avatares` | 2 |
| Ajuste de Rota e Escala | `m-ajuste-de-rota` | 3 |
| Estratégias Secretas de Escala | `m-estrategias-secretas` | 3 |
| Seja Reconhecida | `m-seja-reconhecida` | 0 (pasta vazia) |
| Suporte Individual | `m-suporte-individual` | 10 (conteúdo mais amplo que o título: CPF/CNPJ, saque, produto — **a revisar**) |
| **Sistema MVF** | **nenhum** (sem módulo nem capa) | 7 (§4) |

Módulos do catálogo **sem pasta/vídeo** (não aparecem na área real; nada inventado): Crie seu influenciador digital,
Roteirista invisível, Acompanhamento MVF Scale, Aulas ao vivo (área própria), 21 dias Desafio High Wealth, Frequências
da prosperidade, Áudios de autoafirmação, Planilha da organização financeira — além dos 3 de pasta vazia.

## 3. Aulas por módulo

Regras aplicadas (nada inventado):
- **Título** = nome do arquivo sem a extensão e sem o sufixo técnico “ - Formação MVF”. O `_` que substitui `?`/`:` em
  nomes de arquivo virou `?` (no fim) ou `: ` (no meio) — confirmado pelos títulos do roteiro do curso.
  Publicação (D183): 34 títulos tiveram só grafia e padronização corrigidas (acentos, caixa alta → frase, ponto final,
  separadores; ex.: “Informacões” → “Informações”, “COMO BUSCAR PRODUTOS CAMPEÕES” → “Como buscar produtos campeões”).
  IDs, ordem e chaves no bucket NÃO mudaram; a coluna “Bucket” abaixo continua sendo o nome real do arquivo.
- **Ordem** = os arquivos não têm numeração (só “01.” no Primeiro Acesso). A ordem segue a numeração das transcrições
  do curso (`modulos/base-nina/curso/NNN-…`); aulas sem transcrição vêm depois, em ordem alfabética. **A CONFIRMAR.**
- **Duração** = medida no índice do arquivo. Nível, resumo e atividade prática: não informados (a tela omite).
- Transcrição: ✔ = nome idêntico (ignorando maiúsculas, acentos e pontuação) · ≈ = provável, **a confirmar** · — = sem transcrição.

### Primeiro acesso (`m-primeiro-acesso`) ← pasta “Primeiro Acesso”

| # | Aula (título no app) | ID estável | Duração | Resolução | Tamanho | Transcrição (Nina) | Arquivo no bucket |
|---|---|---|---|---|---|---|---|
| 1 | Primeiro acesso Kiwify | `l-primeiro-acesso-kiwify` | 5:00 | 1920×1080 | 253.0 MB | ≈ `001-primeiro-acesso-assiste-primeiro-essa-aula-kiwify` (a confirmar) | `Primeiro Acesso/01. Primeiro acesso Kiwify.mp4` |

### Primeiros passos (`m-primeiros-passos`) ← pasta “Primeiros Passos”

| # | Aula (título no app) | ID estável | Duração | Resolução | Tamanho | Transcrição (Nina) | Arquivo no bucket |
|---|---|---|---|---|---|---|---|
| 1 | Tribo das Senhoras | `l-tribo-das-senhoras` | 8:58 | 1280×720 | 195.1 MB | ✔ `005-tribo-das-senhoras` | `Primeiros Passos/Tribo das Senhoras.mp4` |
| 2 | Decisão para se tornar uma senhora | `l-decisao-para-se-tornar-uma-senhora` | 12:20 | 1280×720 | 267.7 MB | ✔ `006-decisao-para-se-tornar-uma-senhora` | `Primeiros Passos/Decisão para se tornar uma senhora.mp4` |
| 3 | Os motivos urgentes para começar hoje | `l-os-motivos-urgentes-para-comecar-hoje` | 5:01 | 1280×720 | 108.9 MB | ✔ `007-os-motivos-urgentes-para-comecar-hoje` | `Primeiros Passos/Os motivos urgentes para começar hoje.mp4` |
| 4 | Autodiagnóstico: em qual ponto você está? | `l-auto-diagnostico-em-qual-ponto-voce-esta` | 1:09 | 1280×720 | 25.3 MB | ✔ `008-auto-diagnostico-em-qual-ponto-voce-esta` | `Primeiros Passos/Auto Diagnóstico - em qual ponto voce está?.mp4` |

### Protocolo pré-postagem (`m-protocolo`) ← pasta “Protocolo Pré Postagem”

| # | Aula (título no app) | ID estável | Duração | Resolução | Tamanho | Transcrição (Nina) | Arquivo no bucket |
|---|---|---|---|---|---|---|---|
| 1 | O que você vai aprender nesse módulo | `l-o-que-voce-vai-aprender-nesse-modulo` | 1:10 | 1280×720 | 26.1 MB | ✔ `035-o-que-voce-vai-aprender-nesse-modulo` | `Protocolo Pré Postagem/O que você vai aprender nesse módulo - Formação MVF.mp4` |
| 2 | Escolha sua forma de vender | `l-escolha-sua-forma-de-vender` | 3:40 | 1280×720 | 79.8 MB | ✔ `036-escolha-sua-forma-de-vender` | `Protocolo Pré Postagem/Escolha sua forma de vender - Formação MVF.mp4` |
| 3 | Quantos vídeos postar por dia? | `l-quantos-videos-postar-por-dia` | 3:34 | 1280×720 | 77.9 MB | ✔ `037-quantos-videos-postar-por-dia` | `Protocolo Pré Postagem/Quantos videos postar por dia_ - Formação MVF.mp4` |
| 4 | Como editar vídeo direto no TikTok | `l-como-editar-video-direto-no-tiktok` | 4:34 | 1280×720 | 99.6 MB | ✔ `038-como-editar-video-direto-no-tiktok` | `Protocolo Pré Postagem/Como editar vídeo direto no TikTok - Formação MVF.mp4` |
| 5 | Como editar no CapCut | `l-como-editar-no-capcut` | 4:24 | 1280×720 | 95.8 MB | ✔ `039-como-editar-no-capcut` | `Protocolo Pré Postagem/Como editar no CapCut - Formação MVF.mp4` |
| 6 | Informações importantes pro seu conteúdo | `l-informacoes-importantes-pro-seu-conteudo` | 3:38 | 1280×720 | 79.2 MB | ✔ `040-informacoes-importantes-pro-seu-conteudo` | `Protocolo Pré Postagem/Informacões importantes pro seu conteúdo - Formação MVF.mp4` |
| 7 | Plano de execução: método 30-30-30 | `l-plano-de-execucao-metodo-30-30-30` | 3:38 | 1280×720 | 79.4 MB | ✔ `041-plano-de-execucao-metodo-30-30-30` | `Protocolo Pré Postagem/Plano de Execução_ Método 30-30-30 - Formação MVF.mp4` |
| 8 | Como planejar uma semana de conteúdo em um dia na prática | `l-como-planejar-uma-semana-de-conteudo-em-um-dia-na-pratica` | 11:04 | 1280×720 | 241.7 MB | ✔ `043-como-planejar-uma-semana-de-conteudo-em-um-dia-na-pratica` | `Protocolo Pré Postagem/Como Planejar Uma Semana de Conteúdo em Um Dia na prática - Formação MVF.mp4` |
| 9 | Como criar conteúdo com ou sem o produto em mãos | `l-como-criar-conteudo-com-ou-sem-o-produto-em-maos` | 3:29 | 1280×720 | 75.9 MB | ✔ `044-como-criar-conteudo-com-ou-sem-o-produto-em-maos` | `Protocolo Pré Postagem/Como criar conteúdo com ou sem o produto em mãos - Formação MVF.mp4` |
| 10 | A estrutura de todo vídeo que vende | `l-a-estrutura-de-todo-video-que-vende` | 8:12 | 1280×720 | 178.5 MB | ✔ `045-a-estrutura-de-todo-video-que-vende` | `Protocolo Pré Postagem/A estrutura de todo video que vende - Formação MVF.mp4` |

### Virando creator do TikTok Shop (`m-virando-creator`) ← pasta “Virando Creator do Tiktok Shop”

| # | Aula (título no app) | ID estável | Duração | Resolução | Tamanho | Transcrição (Nina) | Arquivo no bucket |
|---|---|---|---|---|---|---|---|
| 1 | Como esse módulo funciona | `l-como-esse-modulo-funciona` | 1:56 | 1280×720 | 42.1 MB | ✔ `058-como-esse-modulo-funciona` | `Virando Creator do Tiktok Shop/Como esse módulo funciona - Formação MVF.mp4` |
| 2 | Como conseguir seus 2 mil seguidores | `l-como-conseguir-seus-2-mil-seguidores` | 3:28 | 1280×720 | 74.6 MB | ✔ `059-como-conseguir-seus-2-mil-seguidores` | `Virando Creator do Tiktok Shop/COMO CONSEGUIR SEUS 2 MIL SEGUIDORES - Formação MVF.mp4` |
| 3 | Como se cadastrar no TikTok Shop | `l-como-se-cadastrar-no-tiktok-shop` | 2:00 | 1280×720 | 43.8 MB | ✔ `060-como-se-cadastrar-no-tiktok-shop` | `Virando Creator do Tiktok Shop/Como se cadastrar no TikTok Shop - Formação MVF.mp4` |
| 4 | Painel do creator — como navegar | `l-painel-do-creator-como-navegar` | 6:51 | 1280×720 | 148.7 MB | ✔ `061-painel-do-creator-como-navegar` | `Virando Creator do Tiktok Shop/Painel do creator — como navegar - Formação MVF.mp4` |
| 5 | Como criar sua vitrine no perfil e adicionar produtos | `l-como-criar-sua-vitrine-no-perfil-e-adicionar-produtos` | 2:56 | 1280×720 | 64.0 MB | ✔ `062-como-criar-sua-vitrine-no-perfil-e-adicionar-produtos` | `Virando Creator do Tiktok Shop/Como criar sua vitrine no perfil e adicionar produtos - Formação MVF.mp4` |
| 6 | Como colocar o link do produto no seu vídeo | `l-como-colocar-o-link-do-produto-no-seu-video` | 2:09 | 1280×720 | 47.5 MB | ✔ `063-como-colocar-o-link-do-produto-no-seu-video` | `Virando Creator do Tiktok Shop/Como colocar o link do produto no seu vídeo - Formação MVF.mp4` |
| 7 | Amostras reembolsáveis e gratuitas | `l-amostras-reembolsaveis-e-gratuita` | 2:33 | 1280×720 | 55.6 MB | ✔ `064-amostras-reembolsaveis-e-gratuita` | `Virando Creator do Tiktok Shop/Amostras reembolsáveis e gratuita - Formação MVF.mp4` |
| 8 | Como pedir suas amostras na prática | `l-como-pedir-suas-amostras-na-pratica` | 5:03 | 1280×720 | 110.2 MB | ✔ `065-como-pedir-suas-amostras-na-pratica` | `Virando Creator do Tiktok Shop/Como pedir suas amostras na prática - Formação MVF.mp4` |
| 9 | Como buscar produtos campeões | `l-como-buscar-produtos-campeoes` | 5:56 | 1280×720 | 129.2 MB | ✔ `066-como-buscar-produtos-campeoes` | `Virando Creator do Tiktok Shop/COMO BUSCAR PRODUTOS CAMPEÕES - Formação MVF.mp4` |
| 10 | Como não tomar punição no TikTok Shop | `l-como-nao-tomar-punicao-no-tiktok-shop` | 3:23 | 1280×720 | 73.5 MB | ✔ `067-como-nao-tomar-punicao-no-tiktok-shop` | `Virando Creator do Tiktok Shop/COMO NÃO TOMAR PUNIÇÃO NO TIKTOK SHOP - Formação MVF.mp4` |
| 11 | O que fazer se eu tomar uma punição? | `l-o-que-fazer-se-eu-tomar-uma-punicao` | 3:23 | 1280×720 | 73.7 MB | ✔ `068-o-que-fazer-se-eu-tomar-uma-punicao` | `Virando Creator do Tiktok Shop/O QUE FAZER SE EU TOMAR UMA PUNICAO_ - Formação MVF.mp4` |
| 12 | O que não falar nos vídeos | `l-o-que-nao-falar-nos-videos` | 3:00 | 1280×720 | 65.3 MB | ✔ `069-o-que-nao-falar-nos-videos` | `Virando Creator do Tiktok Shop/O que nao falar nos videos - Formação MVF.mp4` |
| 13 | Quais métricas importam e por quê? | `l-quais-metricas-importar-e-por-que` | 3:26 | 1280×720 | 74.5 MB | ✔ `070-quais-metricas-importar-e-por-que` | `Virando Creator do Tiktok Shop/Quais métricas importar e por que_ - Formação MVF.mp4` |
| 14 | Como ver suas métricas na prática | `l-como-ver-suas-metricas-na-pratica` | 4:02 | 1280×720 | 88.2 MB | ✔ `071-como-ver-suas-metricas-na-pratica` | `Virando Creator do Tiktok Shop/Como ver suas métricas na prática - Formação MVF.mp4` |
| 15 | Como sacar dinheiro: prazos | `l-como-sacar-dinheiro-prazos` | 3:31 | 1280×720 | 76.9 MB | ✔ `072-como-sacar-dinheiro-prazos` | `Virando Creator do Tiktok Shop/Como sacar dinheiro prazos - Formação MVF.mp4` |

### Venda no TikTok usando sua imagem (`m-venda-sua-imagem`) ← pasta “Venda no Tiktok Usando a sua Imagem”

| # | Aula (título no app) | ID estável | Duração | Resolução | Tamanho | Transcrição (Nina) | Arquivo no bucket |
|---|---|---|---|---|---|---|---|
| 1 | O poder de aparecer | `l-o-poder-de-aparecer` | 1:55 | 1280×720 | 42.1 MB | ✔ `051-o-poder-de-aparecer` | `Venda no Tiktok Usando a sua Imagem/O Poder de Aparecer - Formação MVF.mp4` |
| 2 | Tipos de conteúdo usando sua imagem | `l-tipos-de-conteudo-usando-sua-imagem` | 2:03 | 1280×720 | 44.9 MB | ≈ `052-os-tipos-de-conteudo-usando-sua-imagem` (a confirmar) | `Venda no Tiktok Usando a sua Imagem/Tipos de conteúdo usando sua imagem - Formação MVF.mp4` |
| 3 | Vídeo falado na prática | `l-video-falado-na-pratica` | 6:16 | 1280×720 | 137.5 MB | ✔ `053-video-falado-na-pratica` | `Venda no Tiktok Usando a sua Imagem/VÍDEO FALADO NA PRÁTICA - Formação MVF.mp4` |
| 4 | B-roll e POV na prática | `l-b-roll-e-pov-na-pratica` | 4:16 | 1280×720 | 93.9 MB | ✔ `054-b-roll-e-pov-na-pratica` | `Venda no Tiktok Usando a sua Imagem/B-roll e POV na prática. - Formação MVF.mp4` |
| 5 | Falado sem mostrar o rosto na prática | `l-falado-sem-mostrar-o-rosto-na-pratica` | 3:04 | 1280×720 | 67.9 MB | ✔ `055-falado-sem-mostrar-o-rosto-na-pratica` | `Venda no Tiktok Usando a sua Imagem/Falado sem mostrar o rosto na prática. - Formação MVF.mp4` |
| 6 | Respondendo comentários que vendem | `l-respondendo-comentarios-que-vende` | 4:15 | 1280×720 | 90.4 MB | ✔ `056-respondendo-comentarios-que-vende` | `Venda no Tiktok Usando a sua Imagem/RESPONDENDO COMENTÁRIOS QUE VENDE - Formação MVF.mp4` |
| 7 | Do zero ao vídeo postado usando sua imagem | `l-do-zero-ao-video-postado-usando-sua-imagem` | 0:39 | 1280×720 | 14.2 MB | ✔ `057-do-zero-ao-video-postado-usando-sua-imagem` | `Venda no Tiktok Usando a sua Imagem/DO ZERO AO VÍDEO POSTADO USANDO SUA IMAGEM - Formação MVF.mp4` |

### Venda no TikTok sem aparecer (`m-venda-sem-aparecer`) ← pasta “Venda no Tiktok Sem Aparecer”

| # | Aula (título no app) | ID estável | Duração | Resolução | Tamanho | Transcrição (Nina) | Arquivo no bucket |
|---|---|---|---|---|---|---|---|
| 1 | As 3 formas de vender sem aparecer | `l-as-3-formas-de-vender-sem-aparecer` | 4:53 | 1280×720 | 106.4 MB | ✔ `046-as-3-formas-de-vender-sem-aparecer` | `Venda no Tiktok Sem Aparecer/AS 3 FORMAS DE VENDER SEM APARECER - Formação MVF.mp4` |
| 2 | Como criar vídeos usando IA | `l-como-criar-videos-usando-ia` | 6:32 | 1280×720 | 142.9 MB | ✔ `047-como-criar-videos-usando-ia` | `Venda no Tiktok Sem Aparecer/Como criar videos usando IA - Formação MVF.mp4` |
| 3 | Como criar takes sem mostrar o rosto | `l-como-criar-takes-sem-mostrar-o-rosto` | 7:36 | 1280×720 | 165.5 MB | ✔ `048-como-criar-takes-sem-mostrar-o-rosto` | `Venda no Tiktok Sem Aparecer/Como criar takes sem mostrar o rosto - Formação MVF.mp4` |
| 4 | Como criar vídeos com os materiais da marca | `l-como-criar-videos-com-os-materiais-da-marca` | 8:11 | 1280×720 | 178.3 MB | ✔ `049-como-criar-videos-com-os-materiais-da-marca` | `Venda no Tiktok Sem Aparecer/Como criar vídeos com os materiais da marca. - Formação MVF.mp4` |
| 5 | Do zero ao vídeo postado sem aparecer | `l-do-zero-ao-video-postado-sem-aparecer` | 1:23 | 1280×720 | 30.8 MB | ✔ `050-do-zero-ao-video-postado-sem-aparecer` | `Venda no Tiktok Sem Aparecer/DO ZERO AO VÍDEO POSTADO SEM APARECER - Formação MVF.mp4` |

### Sua vitrine viral do zero (`m-vitrine-viral`) ← pasta “Sua Vitrine Viral do Zero”

| # | Aula (título no app) | ID estável | Duração | Resolução | Tamanho | Transcrição (Nina) | Arquivo no bucket |
|---|---|---|---|---|---|---|---|
| 1 | O mapa do TikTok | `l-o-mapa-do-tiktok` | 2:40 | 1280×720 | 58.4 MB | ✔ `028-o-mapa-do-tiktok` | `Sua Vitrine Viral do Zero/O Mapa do TikTok.mp4` |
| 2 | Como começar estando fora do Brasil | `l-como-comecar-estando-fora-do-brasil` | 3:52 | 1280×720 | 84.3 MB | ✔ `029-como-comecar-estando-fora-do-brasil` | `Sua Vitrine Viral do Zero/Como começar estando fora do Brasil.mp4` |
| 3 | Criando sua conta do jeito certo | `l-criando-sua-conta-do-jeito-certo` | 4:30 | 1280×720 | 97.3 MB | ✔ `030-criando-sua-conta-do-jeito-certo` | `Sua Vitrine Viral do Zero/Criando sua conta do jeito certo.mp4` |
| 4 | Bio magnética | `l-bio-magnetica` | 4:57 | 1280×720 | 107.8 MB | ✔ `031-bio-magnetica` | `Sua Vitrine Viral do Zero/Bio Magnetica.mp4` |
| 5 | A técnica do aquecimento: o plano de 48h | `l-a-tecnica-do-aquecimento-o-plano-de-48h` | 5:29 | 1280×720 | 118.8 MB | ✔ `033-a-tecnica-do-aquecimento-o-plano-de-48h` | `Sua Vitrine Viral do Zero/A Técnica do Aquecimento O Plano de 48h - Formação MVF.mp4` |
| 6 | Você concluiu a Fase 1: checklist de verificação | `l-voce-concluiu-a-fase-1-checklist-de-verificacao` | 1:44 | 1280×720 | 38.1 MB | ✔ `034-voce-concluiu-a-fase-1-checklist-de-verificacao` | `Sua Vitrine Viral do Zero/Você concluiu a Fase 1 Checklist de Verificação - Formação MVF.mp4` |
| 7 | Como criar seu Biosite | `l-como-criar-seu-biosite` | 9:10 | 1280×720 | 169.8 MB | — | `Sua Vitrine Viral do Zero/Como criar seu Biosite - Formação MVF.mp4` |

### NUMI: o produto exclusivo (`m-numi-produto`) ← pasta “NUMI: O produto exclusivo”

| # | Aula (título no app) | ID estável | Duração | Resolução | Tamanho | Transcrição (Nina) | Arquivo no bucket |
|---|---|---|---|---|---|---|---|
| 1 | Conheça a NUMI | `l-conheca-a-numi` | 6:50 | 1280×720 | 148.8 MB | ✔ `022-conheca-a-numi` | `NUMI: O produto exclusivo/Conheça a NUMI.mp4` |
| 2 | Regras para ser parceira NUMI | `l-regras-para-ser-parceira-numi` | 0:36 | 1280×720 | 13.2 MB | ≈ `023-regras-pra-ser-parceira-numi` (a confirmar) | `NUMI: O produto exclusivo/Regras Para Ser Parceira NUMI.mp4` |
| 3 | SAC da NUMI | `l-sac-da-numi` | 0:45 | 1280×720 | 16.5 MB | ✔ `026-sac-da-numi` | `NUMI: O produto exclusivo/SAC da NUMI.mp4` |
| 4 | Como pegar seu link de parceira NUMI | `l-como-pegar-seu-link-de-parceira-numi` | 3:18 | 1280×720 | 60.0 MB | ✔ `027-como-pegar-seu-link-de-parceira-numi` | `NUMI: O produto exclusivo/Como Pegar Seu Link de Parceira NUMI.mp4` |

### Laboratório de avatares (`m-laboratorio-avatares`) ← pasta “Laboratório de Avatares”

| # | Aula (título no app) | ID estável | Duração | Resolução | Tamanho | Transcrição (Nina) | Arquivo no bucket |
|---|---|---|---|---|---|---|---|
| 1 | Criando uma imagem e vídeo POV | `l-criando-uma-imagem-e-video-pov` | 11:13 | 1280×720 | 145.2 MB | — | `Laboratório de Avatares/Criando uma imagem e vídeo POV - Formação MVF.mp4` |
| 2 | Criando vídeo POV | `l-criando-video-pov` | 8:11 | 1280×720 | 87.2 MB | — | `Laboratório de Avatares/Criando vídeo POV - Formação MVF.mp4` |

### Ajuste de rota e escala (`m-ajuste-de-rota`) ← pasta “Ajuste de Rota e Escala”

| # | Aula (título no app) | ID estável | Duração | Resolução | Tamanho | Transcrição (Nina) | Arquivo no bucket |
|---|---|---|---|---|---|---|---|
| 1 | Por que ainda não vendi? | `l-por-que-ainda-nao-vendi` | 0:50 | 1280×720 | 18.6 MB | ✔ `076-por-que-ainda-nao-vendi` | `Ajuste de Rota e Escala/Por que ainda não vendi_ - Formação MVF.mp4` |
| 2 | Onde está o erro? | `l-onde-esta-o-erro` | 2:35 | 1280×720 | 56.3 MB | ✔ `077-onde-esta-o-erro` | `Ajuste de Rota e Escala/Onde está o erro_ - Formação MVF.mp4` |
| 3 | O protocolo da venda | `l-o-protocolo-da-venda` | 1:59 | 1280×720 | 43.6 MB | ✔ `078-o-protocolo-da-venda` | `Ajuste de Rota e Escala/O Protocolo da venda - Formação MVF.mp4` |

### Estratégias secretas de escala (`m-estrategias-secretas`) ← pasta “Estratégias Secretas de Escala”

| # | Aula (título no app) | ID estável | Duração | Resolução | Tamanho | Transcrição (Nina) | Arquivo no bucket |
|---|---|---|---|---|---|---|---|
| 1 | Comentários estratégicos | `l-comentarios-estrategicos` | 3:02 | 1280×720 | 66.0 MB | ✔ `073-comentarios-estrategicos` | `Estratégias Secretas de Escala/Comentários estratégicos - Formação MVF.mp4` |
| 2 | Remarketing orgânico no TikTok | `l-remarketing-organico-no-tiktok` | 2:19 | 1280×720 | 50.8 MB | ✔ `075-remarketing-organico-no-tiktok` | `Estratégias Secretas de Escala/Remarketing orgânico no TikTok - Formação MVF.mp4` |
| 3 | A regra do repost | `l-a-regra-do-repost` | 1:44 | 1280×720 | 38.1 MB | — | `Estratégias Secretas de Escala/A regra do repost - Formação MVF.mp4` |

### Suporte individual (`m-suporte-individual`) ← pasta “Suporte Individual”

| # | Aula (título no app) | ID estável | Duração | Resolução | Tamanho | Transcrição (Nina) | Arquivo no bucket |
|---|---|---|---|---|---|---|---|
| 1 | Acesso à comunidade de avisos MVF | `l-acesso-a-comunidade-de-avisos-mvf` | 0:47 | 1280×720 | 17.1 MB | ≈ `011-como-acessar-a-comunidade-de-avisos-mvf` (a confirmar) | `Suporte Individual/Acesso a comunidade de avisos MVF.mp4` |
| 2 | O que você vai construir nesse módulo | `l-o-que-voce-vai-construir-nesse-modulo` | 1:07 | 1280×720 | 24.3 MB | ✔ `012-o-que-voce-vai-construir-nesse-modulo` | `Suporte Individual/O que você vai construir nesse módulo.mp4` |
| 3 | Por que produtos femininos vendem mais | `l-por-que-produtos-femininos-vendem-mais` | 4:42 | 1280×720 | 102.2 MB | ✔ `013-por-que-produtos-femininos-vendem-mais` | `Suporte Individual/Por que produtos femininos vendem mais.mp4` |
| 4 | É melhor começar com CPF ou CNPJ? | `l-e-melhor-comecar-com-cpf-ou-cnpj` | 1:51 | 1280×720 | 40.2 MB | ✔ `014-e-melhor-comecar-com-cpf-ou-cnpj` | `Suporte Individual/É melhor começar com CPF ou CNPJ?.mp4` |
| 5 | Como você vai vender: antes e depois dos 2 mil seguidores | `l-como-voce-vai-vender-antes-e-depois-dos-2-mil-seguidores` | 1:53 | 1280×720 | 41.3 MB | ✔ `016-como-voce-vai-vender-antes-e-depois-dos-2-mil-seguidores` | `Suporte Individual/Como você vai vender- antes e depois dos 2 mil seguidores.mp4` |
| 6 | Como se cadastrar na plataforma | `l-como-se-cadastrar-na-plataforma` | 4:20 | 1280×720 | 73.8 MB | ✔ `017-como-se-cadastrar-na-plataforma` | `Suporte Individual/Como se cadastrar na plataforma.mp4` |
| 7 | Como e quando sacar seu dinheiro | `l-como-e-quando-sacar-seu-dinheiro` | 3:31 | 1280×720 | 76.9 MB | ✔ `018-como-e-quando-sacar-seu-dinheiro` | `Suporte Individual/Como e quando sacar seu dinheiro.mp4` |
| 8 | Critérios para escolher um produto | `l-criterios-para-escolher-um-produto` | 10:00 | 1280×720 | 202.0 MB | ≈ `019-criterios-para-escolher-seu-produto` (a confirmar) | `Suporte Individual/Critérios para escolher um produto.mp4` |
| 9 | Meu produto recomendado | `l-meu-produto-recomendado` | 5:39 | 1280×720 | 123.0 MB | ✔ `020-meu-produto-recomendado` | `Suporte Individual/Meu produto recomendado.mp4` |
| 10 | Suporte individual: como acessar | `l-suporte-individual-como-acessar` | 2:14 | 1280×720 | 48.7 MB | — | `Suporte Individual/Suporte individual : como acessar.mp4` |

### Transcrições prováveis (≈) e sem vídeo

- Prováveis, **a confirmar** (não usadas como fato): as 5 marcadas ≈ acima e mais 3 por nome parecido —
  “A regra do repost” ≈ `074-a-regra-do-respost`; “Como criar seu Biosite” ≈ `032-biosite`;
  “Suporte individual : como acessar” ≈ `010-como-entrar-em-contato-com-o-suporte`.
- Transcrições **sem vídeo** no bucket: `002-…-hubla`, `003-seja-bem-vinda`, `004-como-o-curso-funciona`,
  `010-como-entrar-em-contato-com-o-suporte`, `015-quanto-voce-pode-vender-sendo-cpf`, `042-playbook-execucao-de-elite`
  (provavelmente material, não vídeo), `032-biosite` e `074-a-regra-do-respost` (se as prováveis forem confirmadas).
- A Nina não foi alterada: as respostas dela seguem a base atual.

## 4. Arquivos fora do catálogo (aguardam decisão)

| Arquivo no bucket | Duração | Resolução | Tamanho | Motivo |
|---|---|---|---|---|
| `Primeiros Passos/f75e7a2b-8bfd-419b-a22c-4326fe319f82.mp4` | 0:39 | 1920×1080 | 25.5 MB | nome do arquivo é um código (sem título) |
| `Sistema MVF/Cadastro plano e configurações - Formação MVF.mp4` | 2:48 | 1280×720 | 17.7 MB | pasta “Sistema MVF” sem módulo/capa no catálogo |
| `Sistema MVF/Como adicionar créditos avulsos - Formação MVF.mp4` | 2:09 | 1280×720 | 12.9 MB | pasta “Sistema MVF” sem módulo/capa no catálogo |
| `Sistema MVF/Histórico e download de vídeos antigos - Formação MVF.mp4` | 1:09 | 1280×720 | 13.5 MB | pasta “Sistema MVF” sem módulo/capa no catálogo |
| `Sistema MVF/Vídeo IA UGC com produto na mesa - Formação MVF.mp4` | 3:50 | 1280×720 | 45.2 MB | pasta “Sistema MVF” sem módulo/capa no catálogo |
| `Sistema MVF/Vídeo IA UGC com produto na mão - Formação MVF.mp4` | 9:07 | 1280×720 | 76.1 MB | pasta “Sistema MVF” sem módulo/capa no catálogo |
| `Sistema MVF/Vídeo IA UGC sem produto nenhum B-Roll - Formação MVF.mp4` | 4:06 | 1280×720 | 37.2 MB | pasta “Sistema MVF” sem módulo/capa no catálogo |
| `Sistema MVF/Vídeo IA UGC vestindo o produto - Formação MVF.mp4` | 3:39 | 1280×720 | 39.8 MB | pasta “Sistema MVF” sem módulo/capa no catálogo |

O que decidir: (a) “Sistema MVF” vira módulo novo (precisa de capa oficial e trilho) ou entra num módulo existente;
(b) o que é o vídeo de 39 s com nome-código em “Primeiros Passos” (1080p, como o Primeiro Acesso). Até lá, não aparecem.

## 5. Referências do MVF SCALE (11)

Critério: liga só com título **idêntico** (ignorando maiúsculas, acentos e pontuação). Parecido não liga.

| Referência (PDF) | Situação | Aula oficial |
|---|---|---|
| Como se cadastrar no TikTok Shop (M9) | ✔ ligada | `l-como-se-cadastrar-no-tiktok-shop` |
| Como criar sua vitrine no perfil e adicionar produtos (M9) | ✔ ligada | `l-como-criar-sua-vitrine-no-perfil-e-adicionar-produtos` |
| Como colocar o link do produto no seu vídeo (M9) | ✔ ligada | `l-como-colocar-o-link-do-produto-no-seu-video` |
| Como sacar dinheiro + prazos (M9) | ✔ ligada (o arquivo não tem o “+”) | `l-como-sacar-dinheiro-prazos` |
| Como ver suas métricas na prática (M9) | ✔ ligada | `l-como-ver-suas-metricas-na-pratica` |
| Respondendo comentários que vendem (M8) | ≈ proposta: “RESPONDENDO COMENTÁRIOS QUE VENDE” | pendente (confirmar) |
| Quais métricas importam (M9) | ≈ proposta: “Quais métricas importar e por que?” | pendente (confirmar) |
| O que fazer se tomar violação | ≈ proposta: “O QUE FAZER SE EU TOMAR UMA PUNICAO?” | pendente (confirmar) |
| Módulo 4 (NUMI) | ≈ proposta: módulo “NUMI: O produto exclusivo” (1ª aula “Conheça a NUMI”) | pendente (o catálogo não numera módulos) |
| Aula de multiplicação de vídeos | sem aula correspondente no bucket | pendente |
| Passo a passo da PostIQ | sem aula correspondente no bucket | pendente |

Para confirmar uma proposta: preencher `catalogLessonId` em `src/lib/plano-scale/catalog.ts` e ajustar o teste
`integracoes.test.ts` (ele trava a lista de ligações). “Abrir aula” leva à aula com **“Voltar à tarefa do plano”**
(`?voltar=` só aceita caminho interno do Meu Plano). Assistir nunca conclui tarefa.

## 6. Como a reprodução funciona

1. A página da aula pede ao servidor **só o ID** (`requestLessonPlayback(lessonId)`).
2. O servidor reconfere: sessão (`getClaims`) → acesso ativo (`my_access`: compra Kiwify ativa, **liberação manual**
   ou papel de equipe) → portão `MVF_AULAS_MODE` → aula oficial disponível no catálogo → arquivo no manifesto.
3. Assina um `GET` temporário (S3 presign, credencial de **leitura**) válido por 2× a duração + 10 min (15 min–2 h).
4. O `<video>` baixa direto do R2 com HTTP Range. Vencendo, o player pede outra URL (servidor reconfere tudo) e segue do
   mesmo ponto. Revogou o acesso? A próxima renovação é recusada.

Nunca: caminho de arquivo vindo do navegador, chave no navegador, bucket público, vídeo passando pela Vercel ou pelo
service worker, URL assinada em log. Visualizações reais na área: “Continue assistindo”, módulos em trilhos, busca,
recomendados pelo perfil, “Assistidas recentemente”, “Aulas salvas”, progresso por módulo, velocidade 0,75×–2×.

| Recurso da área | Situação |
|---|---|
| Vídeo, duração real, play/pausa, volume, avanço, tela cheia, barra | ✔ nativo do navegador |
| Velocidade | ✔ botões 0,75×–2× |
| Continuar de onde parou, % assistido, concluídas, salvas, recentes | ✔ com a migration aplicada (§8); sem ela a tela avisa que não está salvando |
| Recomendações pelo plano | ✔ por perfil (módulos); tarefas do plano antigo citam aulas de exemplo e não ligam |
| Aulas extras / bônus / ao vivo | sem vídeo no bucket: não aparecem |
| Materiais (PDF etc.) | não há arquivos no bucket; continua “em breve” |

## 7. Testes executados

| Teste | Resultado |
|---|---|
| `npm run aulas-r2 -- check` / `inventario --sondar` | ✔ leitura OK; 79/79 vídeos medidos |
| `npm run aulas-r2 -- piloto l-como-se-cadastrar-no-tiktok-shop` (mesmo código de assinatura do app) | ✔ Range → 206 `video/mp4`, 1 kB lido; sem assinatura → 400; assinatura adulterada → 403; mesma assinatura em outro arquivo → 403; `Cache-Control: private` |
| Reprodução real no Google Chrome (headless) | ✔ duração 2:00, 1280×720, tocou, pulou para 1:30 (todas as respostas 206), velocidade 1,5× |
| Tela do app (dev, prévia local) em 375/768/1440 px | ✔ sem rolagem lateral, sem erro no console, “Voltar à tarefa do plano”, “Continue assistindo” (49 % assistido), “Aulas salvas”; aula de exemplo e ID inexistente bloqueados |
| Regras (`src/lib/aulas-r2/aulas-r2.test.ts`) | ✔ portão por modo/papel; recusa sem sessão, revogada, área fechada, arquivo arbitrário, aula de exemplo/oculta; manifesto só no servidor; catálogo sem chave/URL; SW ignora o R2 |
| Banco (`supabase/tests/aulas-progresso.test.ts`, PGlite) | ✔ compradora, manual, expert e admin gravam; sem acesso e revogada recusadas; anônimo bloqueado; isolamento entre contas; ID inválido recusado |
| **Não executado (exige aparelho/conta real)** | iPhone (Safari e PWA instalado), Android (Chrome e PWA), sessão real de compradora/manual/expert/admin em produção, troca de rede no meio do vídeo, expiração real da URL após 15 min |

## 8. Publicação — o que falta configurar

**Variáveis na Vercel (Production; Preview só se for testar lá)** — valores do `.env.r2`, marcados como *Sensitive*:

| Variável | Valor |
|---|---|
| `R2_ACCOUNT_ID` | Account ID da Cloudflare |
| `R2_BUCKET_NAME` | `mvf-aulas` |
| `R2_READ_ACCESS_KEY_ID` | credencial de **leitura** |
| `R2_READ_SECRET_ACCESS_KEY` | credencial de **leitura** |
| `MVF_AULAS_MODE` | `equipe` no piloto → `liberado` no lançamento (sem a variável = desligado) |

Nunca na Vercel: `R2_UPLOAD_*` (escrita), `MVF_AULAS_DEMO_REAIS`, qualquer `NEXT_PUBLIC_R2*`. `R2_ENDPOINT` só se a conta
usar jurisdição (não é o caso hoje). Conferir com `npm run preflight -- --target producao`.

**Migrations (SQL Editor, uma por vez, com autorização; nunca `db push`)**:
1. `20261211120000_gestao_contas_autorizadas.sql` (D182, ainda pendente);
2. `20261212120000_aulas_progresso.sql` (progresso das aulas). Depois, conferir com
   `supabase/checks/aulas_estado_somente_leitura.sql` (somente leitura).
Sem a 2, as aulas tocam normalmente e a tela diz que o progresso ainda não está sendo salvo.

**Cloudflare (painel → R2 → `mvf-aulas` → Settings)**:
- *Public access*: manter **desligado** (sem `r2.dev` e sem domínio próprio). A credencial de leitura não lê essa
  configuração; o teste confirmou que pedido sem assinatura é recusado na API S3.
- *CORS*: a credencial de leitura não lê a política atual (AccessDenied). O player usa `<video>` sem `crossorigin`, que
  não depende de CORS. Para restringir mesmo assim, aplicar `docs/r2-cors-aulas.json` (só GET/HEAD, só as origens do app,
  sem curinga). Se houver domínio próprio do app, acrescentar a origem.
- Credenciais: a de leitura com permissão *Object Read only* restrita ao bucket `mvf-aulas`.

**Checklist de publicação**
1. Autorizar e aplicar as migrations acima; rodar a verificação somente leitura.
2. Configurar as variáveis na Vercel com `MVF_AULAS_MODE=equipe`; deploy (com autorização).
3. Testar com a conta admin e a expert: lista, uma aula até o fim, retomar em outro aparelho, salvar, concluir.
4. Testar no iPhone (Safari e app instalado) e no Android; trocar de rede no meio; deixar a URL vencer (15 min pausado).
5. Testar com conta revogada/sem acesso: “Em breve”/acesso indisponível, sem vídeo.
6. Equipe confirma: ordem das aulas, títulos, “Sistema MVF”, arquivo sem nome, propostas do SCALE e da Nina.
7. Aprovar o texto do aviso de dados com o fornecedor Cloudflare e o progresso das aulas (pendência jurídica existente).
8. Trocar para `MVF_AULAS_MODE=liberado` (decisão registrada).

## 9. Comandos

```bash
npm run aulas-r2 -- check                       # acesso de leitura ao bucket
npm run aulas-r2 -- inventario --sondar [--saida arquivo.json]   # inventário completo (só leitura)
npm run aulas-r2 -- piloto [l-id]               # assina 1 aula e confere Range/privacidade (não imprime a URL)
set -a; . ./.env.r2; set +a; MVF_DEMO_MODE=true MVF_AULAS_DEMO_REAIS=true npm run dev   # prévia local do player real
```
