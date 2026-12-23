/** Pop-up de assinatura da PostIQ (D198): oferta = o que está no site; botões = links reais; nada inventado. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { POSTIQ_OFFER, POSTIQ_TITLE } from "../../config/postiq-oferta.ts";

const read = (p: string) => readFileSync(fileURLToPath(new URL(`../../../${p}`, import.meta.url)), "utf8");
const dialog = read("src/components/postiq/postiq-offer-dialog.tsx");

test("opções e preços = site da PostIQ (conferido em 23/12/2026): avulso por segundo e Ateliê anual, sem mensalidade", () => {
  assert.deepEqual(
    POSTIQ_OFFER.options.map((p) => [p.name, p.price, p.unit, p.url]),
    [
      ["Vídeo avulso", "R$ 0,96", "por segundo de vídeo", "https://postiq.com.br/comecar"],
      ["Ateliê por 1 ano", "R$ 197,00", "pagamento único", "https://postiq.com.br/atelier/painel/plano"],
    ],
  );
  assert.equal(POSTIQ_OFFER.verifiedAt, "2026-12-23");
  assert.doesNotMatch(dialog, /\/mês|assinatura mensal|trimestral|OFF\b|desconto|cupom|Recomendado/i, "sem mensalidade, desconto ou badge que o site não tem");
});

test("benefícios: os do site + mais vídeos virais e mais produtos (confirmados pelo operador)", () => {
  const titles = POSTIQ_OFFER.benefits.map((b) => b.title);
  assert.ok(titles.includes("Mais vídeos virais para modelar"));
  assert.ok(titles.includes("Mais produtos para divulgar"));
  assert.ok(titles.some((t) => /avatar de IA/i.test(t)));
  const all = JSON.stringify(POSTIQ_OFFER) + dialog;
  assert.doesNotMatch(all, /garantia|devolvemos|reembolso/i, "o site não oferece garantia de devolução");
  assert.doesNotMatch(all, /ganhe|lucro|renda garantida|fature/i, "sem promessa de resultado financeiro");
  assert.match(POSTIQ_OFFER.cancelNote, /sem renovação automática/);
});

test("botões são links reais para o site da PostIQ (https, nova aba), sem enviar dado da aluna", () => {
  for (const u of [POSTIQ_OFFER.site, POSTIQ_OFFER.loginUrl, ...POSTIQ_OFFER.options.map((o) => o.url)]) assert.match(u, /^https:\/\/postiq\.com\.br\//);
  assert.match(dialog, /href=\{p\.url\}/);
  assert.match(dialog, /href=\{o\.loginUrl\}/);
  assert.equal((dialog.match(/target="_blank"/g) ?? []).length, 2);
  assert.equal((dialog.match(/rel="noopener noreferrer"/g) ?? []).length, 2);
  assert.doesNotMatch(dialog, /fetch\(|useViewer|email|searchParams|\?ref=|NEXT_PUBLIC_/, "nenhum dado da aluna vai para a PostIQ");
});

test("janela no centro, nunca tela cheia; opções empilhadas no celular e lado a lado a partir do tablet", () => {
  assert.match(dialog, /m-auto w-\[min\(64rem,calc\(100vw-1\.5rem\)\)\]/);
  assert.match(dialog, /max-h-\[min\(88dvh,56rem\)\]/);
  assert.match(dialog, /grid gap-3 sm:grid-cols-2/);
  assert.match(dialog, /overflow-y-auto/);
  assert.match(dialog, /aria-label="Fechar"/);
});

test("pop-up aparece em Modelar vídeo, Ver mais vídeos e Ver mais produtos; produto continua indo ao Estúdio", () => {
  assert.deepEqual(Object.keys(POSTIQ_TITLE).sort(), ["mais-produtos", "mais-videos", "modelar"]);
  const market = read("src/components/marketplace/marketplace-view.tsx");
  assert.match(market, /Ver mais produtos/);
  assert.match(market, /<PostIqOfferDialog trigger="mais-produtos"/);
  assert.match(market, /useLayoutEffect\(\(\) => \(\) => setOffer\(false\), \[\]\)/, "tela escondida por <Activity> fecha o pop-up");
  assert.doesNotMatch(read("src/components/marketplace/product-detail.tsx"), /PostIqOfferDialog/, "Criar conteúdo do produto segue no Estúdio");
});
