/** Pop-up de assinatura da PostIQ (D198): oferta = o que está no site; botões = links reais; nada inventado. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { formatPlanPrice, POSTIQ_OFFER, POSTIQ_TITLE } from "../../config/postiq-oferta.ts";

const read = (p: string) => readFileSync(fileURLToPath(new URL(`../../../${p}`, import.meta.url)), "utf8");
const dialog = read("src/components/postiq/postiq-offer-dialog.tsx");

test("planos e preços = site da PostIQ (conferido em 17/12/2026): só mensal, Avançado recomendado", () => {
  assert.deepEqual(
    POSTIQ_OFFER.plans.map((p) => [p.name, formatPlanPrice(p.monthlyCents), p.recommended]),
    [
      ["Essencial", "R$ 69,99", false],
      ["Avançado", "R$ 129,90", true],
      ["Escala", "R$ 249,90", false],
    ],
  );
  assert.equal(POSTIQ_OFFER.verifiedAt, "2026-12-17");
  assert.doesNotMatch(dialog, /anual|trimestral|OFF\b|desconto|cupom/i, "sem período ou desconto que o site não tem");
});

test("benefícios: os do site + mais vídeos virais e mais produtos (confirmados pelo operador)", () => {
  const titles = POSTIQ_OFFER.benefits.map((b) => b.title);
  assert.ok(titles.includes("Mais vídeos virais para modelar"));
  assert.ok(titles.includes("Mais produtos para divulgar"));
  assert.ok(titles.some((t) => /avatar de IA/i.test(t)));
  const all = JSON.stringify(POSTIQ_OFFER) + dialog;
  assert.doesNotMatch(all, /garantia|devolvemos|reembolso/i, "o site não oferece garantia de devolução");
  assert.doesNotMatch(all, /ganhe|lucro|renda garantida|fature/i, "sem promessa de resultado financeiro");
  assert.match(POSTIQ_OFFER.cancelNote, /sem multa/);
});

test("botões são links reais para o site da PostIQ (https, nova aba), sem enviar dado da aluna", () => {
  for (const u of [POSTIQ_OFFER.site, POSTIQ_OFFER.signupUrl, POSTIQ_OFFER.loginUrl]) assert.match(u, /^https:\/\/postiq\.com\.br\//);
  assert.match(dialog, /href=\{o\.signupUrl\}/);
  assert.match(dialog, /href=\{o\.loginUrl\}/);
  assert.equal((dialog.match(/target="_blank"/g) ?? []).length, 2);
  assert.equal((dialog.match(/rel="noopener noreferrer"/g) ?? []).length, 2);
  assert.doesNotMatch(dialog, /fetch\(|useViewer|email|searchParams|\?ref=|NEXT_PUBLIC_/, "nenhum dado da aluna vai para a PostIQ");
});

test("janela no centro, nunca tela cheia; planos empilhados no celular e lado a lado a partir do tablet", () => {
  assert.match(dialog, /m-auto w-\[min\(64rem,calc\(100vw-1\.5rem\)\)\]/);
  assert.match(dialog, /max-h-\[min\(88dvh,56rem\)\]/);
  assert.match(dialog, /grid gap-3 sm:grid-cols-3/);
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
