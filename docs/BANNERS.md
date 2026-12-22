# Banners do topo (Início e Aulas)

Carrossel de até **4 slides** no topo do Início e das Aulas, editado na **Gestão → Banners** por quem tem papel
**admin** (`content:publish`). Decisão: D199.

## Para a equipe (passo a passo)

1. Entre no app com a conta admin e abra **Gestão → Banners**.
2. Em cada slide, toque em **Enviar imagem**:
   - **Computador e tablet (obrigatória):** 1800 × 600 px (proporção 3:1), JPG, PNG ou WebP, até 3 MB, mínimo 1200 px
     de largura. Deixe textos e rostos a uns 80 px das bordas (os cantos são arredondados).
   - **Celular (opcional):** 1200 × 600 px (2:1). Só é usada quando **todos** os slides ligados têm a sua versão de
     celular (assim o banner não muda de altura). Sem ela, o celular mostra a imagem principal, menor.
3. Preencha a **descrição da imagem** (o que a arte diz; é lida para quem usa leitor de tela).
4. Se quiser, marque **Banner clicável** e cole o link:
   - `https://…` → abre o site em nova aba;
   - caminho do app (ex.: `/aulas`, `/marketplace`, `/lives`) → abre na mesma tela.
5. Escolha **onde aparece** (Início, Aulas ou os dois) e, se quiser, um **período** (horário de Brasília, fim inclusive).
6. Marque **Mostrar para as alunas** e toque em **Salvar slide**. Chega ao app em até 1 minuto.
7. **Subir/Descer** muda a ordem (1 → 4). Os slides passam sozinhos a cada 6 s; com um slide só, ele fica fixo.

Slide desligado, sem imagem, sem descrição ou fora do período não aparece. Nenhum slide ligado = o topo fica como antes.

## Como funciona (técnico)

| Parte | Onde |
|---|---|
| Regras puras (formato, validação, links, medidas pelos bytes) | `src/lib/banners/rules.ts` |
| Storage, cache e auditoria (server-only, service role) | `src/lib/banners/server.ts` |
| Actions (reautorizam admin em cada chamada) | `src/app/(gestao)/gestao/banners/actions.ts` |
| Tela da Gestão / editor | `src/app/(gestao)/gestao/banners/page.tsx`, `src/components/banners/banner-editor.tsx` |
| Carrossel das alunas | `src/components/banners/app-banner.tsx` (servidor) + `banner-carousel.tsx` |

- **Sem tabela nova (D199):** imagens no bucket **público** `app-banners` (nome aleatório por envio, `slides/<pos>-<desktop|mobile>-<hex>.<ext>`)
  e a configuração em `app-config/banners.json` (bucket **privado**, só service role). Buckets criados em 22/12/2026
  (`app-banners`: público, 3 MB, JPG/PNG/WebP; `app-config`: privado, 64 KB, JSON).
- **Envio:** o navegador pede uma URL assinada (Action, admin), manda a imagem direto ao Storage (não passa pela Vercel)
  e o servidor baixa, confere tipo pelos bytes, tamanho e proporção; fora do padrão, apaga o arquivo.
- **Concorrência:** revisão otimista (`revision`); outra aba salvou antes → “Recarregue a página”.
- **Auditoria:** `admin_audit_log` com o id da conta (`banner.save`, `banner.image`, `banner.image.remove`, `banner.move`), nunca e-mail.
- **Alunas:** só contas com acesso ativo (`viewer.kind === "member"`); a demo local não tem banner. Leitura em cache
  (`"use cache"`, até 1 min) renovada na hora pelo `updateTag` ao salvar. Falha de leitura = sem banner.
- **Acessibilidade:** botão de pausa, sem troca automática com “reduzir movimento”, pausa ao passar o mouse/focar,
  slides fora de vista `inert`, alvos de 40 px, link externo anunciado como “abre em nova aba”.
- Imagens antigas ficam guardadas no bucket (nada é apagado ao trocar).
