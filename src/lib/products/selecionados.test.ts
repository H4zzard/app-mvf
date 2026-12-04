/**
 * Produtos selecionados (Marketplace 2.0): dados EXATOS informados pela equipe, imagens reais,
 * nenhuma comissão exibida e escopo por tipo de acesso.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createProductCatalog, isVisibleIn, productCatalog } from "./index.ts";
import { parseProduct, toCents } from "./schema.ts";
import { commercialInfo, dataSourceNote, formatCents, formatCount, formatRating, originLabel, ratingLabel, visibleRating } from "./display.ts";
import { studioName, studioProductSeed } from "./studio-bridge.ts";
import { DEMO_PRODUCTS } from "../../demo/products.ts";

const EXPECTED = [
  { id: "conjunto-panelas-8-pecas", file: "Conjunto De Panelas", price: "R$ 142,50", cents: 14250, rating: 4.9, count: 254, img: "/produtos/conjunto-panelas-8-pecas.webp" },
  { id: "cooktop-itatiaia-essencial-4-bocas", file: "Cooktop Itatiaia", price: "R$ 325,28", cents: 32528, rating: 4.9, count: 15622, img: "/produtos/cooktop-itatiaia-essencial-4-bocas.webp" },
  { id: "bola-spinner-voadora-led", file: "Bola Spinner Voadora", price: "R$ 25,50", cents: 2550, rating: 4.8, count: 196, img: "/produtos/bola-spinner-voadora-led.webp" },
  { id: "pos-sol-timmi-beauty-gel", file: "Pós-sol TIMMI BEAUTY", price: "R$ 56,99", cents: 5699, rating: 4.8, count: 312, img: "/produtos/pos-sol-timmi-beauty-gel.webp" },
  { id: "arara-guarda-roupa-dobravel", file: "Arara Guarda Roupa", price: "R$ 104,48", cents: 10448, rating: 4.9, count: 419, img: "/produtos/arara-guarda-roupa-dobravel.webp" },
];

test("seção Produtos selecionados: exatamente os 5 produtos, na ordem informada", () => {
  const sel = productCatalog.collection("selecionados");
  assert.deepEqual(
    sel.map((p) => p.id),
    EXPECTED.map((e) => e.id),
  );
  assert.ok(sel.every((p) => p.origin === "oficial" && p.approval === "aprovado"), "nenhum demonstrativo ou rascunho na seção");
});

test("preços, notas e avaliações exatos (sem arredondar; avaliações ≠ vendas)", () => {
  for (const e of EXPECTED) {
    const p = productCatalog.get(e.id)!;
    assert.equal(p.price?.amountCents, e.cents, e.id);
    assert.equal(p.price?.currency, "BRL");
    assert.equal(commercialInfo(p).price.label, e.price, e.id);
    assert.equal(p.rating?.value, e.rating, e.id);
    assert.equal(p.rating?.count, e.count, e.id);
    assert.ok(p.dataSource && /manualmente/.test(p.dataSource), "origem das informações registrada");
    assert.match(dataSourceNote(p)!, /Não é atualizado em tempo real com o TikTok Shop/);
  }
  assert.equal(ratingLabel(productCatalog.get("cooktop-itatiaia-essencial-4-bocas")!.rating!), "4,9 · 15.622 avaliações");
  assert.equal(ratingLabel(productCatalog.get("conjunto-panelas-8-pecas")!.rating!), "4,9 · 254 avaliações");
});

test("imagens: arquivo real em public/, nome do arquivo original corresponde ao produto", () => {
  for (const e of EXPECTED) {
    const p = productCatalog.get(e.id)!;
    assert.equal(p.images.length, 1);
    assert.equal(p.images[0].src, e.img);
    assert.equal(p.images[0].kind, "foto");
    assert.ok(existsSync(`public${e.img}`), `imagem ausente: ${e.img}`);
    assert.ok(p.name.startsWith(e.file), `nome do produto deveria vir do arquivo original (${e.file})`);
    const bytes = readFileSync(`public${e.img}`);
    assert.equal(bytes.subarray(0, 4).toString("latin1"), "RIFF");
    assert.equal(bytes.subarray(8, 12).toString("latin1"), "WEBP");
  }
});

test("nenhuma comissão, desconto, link ou promessa nos 5 produtos", () => {
  for (const e of EXPECTED) {
    const p = productCatalog.get(e.id)!;
    assert.equal(p.commission, null);
    assert.equal(p.productUrl, null);
    assert.equal(p.affiliation.affiliateUrl, null);
    assert.equal(p.description, "", "descrição só se fornecida");
    assert.deepEqual(p.approvedBenefits, []);
  }
});

test("interface da aluna não exibe comissão nem promessa de ganho", () => {
  for (const f of ["src/components/marketplace/marketplace-view.tsx", "src/components/marketplace/product-detail.tsx", "src/components/marketplace/my-products.tsx"]) {
    const src = readFileSync(f, "utf8").replace(/\/\/.*$|\/\*[\s\S]*?\*\/|\{\/\*[\s\S]*?\*\/\}/gm, "");
    assert.ok(!/CommercialRow|c\.commission|Comiss[aã]o autorizada/.test(src), `${f} exibe comissão`);
    assert.ok(!/ganhe|lucro garantido|fature|renda extra/i.test(src), `${f} promete ganho`);
  }
  // O card (product-ui) só usa CommercialRow no painel interno; o card em si não chama.
  const ui = readFileSync("src/components/marketplace/product-ui.tsx", "utf8");
  const card = ui.slice(ui.indexOf("export function ProductCard"));
  assert.ok(!/CommercialRow|commission/i.test(card));
});

test("escopo: aluna real vê só oficiais aprovados; demo/prévia veem tudo", () => {
  const demo = DEMO_PRODUCTS[0];
  const numi = productCatalog.get("numi-creme-multifuncional-3em1")!;
  assert.equal(isVisibleIn(demo, "publicado"), false);
  assert.equal(isVisibleIn(numi, "publicado"), false, "rascunho não aparece para aluna real");
  assert.equal(isVisibleIn(demo, "completo"), true);
  const published = productCatalog.published().map((p) => p.id);
  assert.deepEqual(published, EXPECTED.map((e) => e.id));
  assert.equal(visibleRating(demo), null);
});

test("formatação brasileira exata", () => {
  assert.equal(formatCents(14250), "R$ 142,50");
  assert.equal(formatCents(123456789), "R$ 1.234.567,89");
  assert.equal(formatCents(5), "R$ 0,05");
  assert.equal(formatRating(4.8), "4,8");
  assert.equal(formatCount(15622), "15.622");
  assert.equal(ratingLabel({ value: 5, count: 1 }), "5,0 · 1 avaliação");
});

test("preço em centavos: aceita o formato antigo em reais, recusa mais de 2 casas", () => {
  assert.equal(toCents(142.5), 14250);
  assert.equal(toCents(56.99), 5699);
  assert.equal(toCents(1.005), null);
  const base = { id: "x-teste", name: "Teste", origin: "oficial", approval: "aprovado", availability: "a_confirmar" };
  assert.equal(parseProduct({ ...base, price: { amount: 325.28, currency: "BRL", verifiedAt: "2026-12-04" } }).product?.price?.amountCents, 32528);
  assert.ok(parseProduct({ ...base, price: { amountCents: 10.5, currency: "BRL", verifiedAt: "2026-12-04" } }).errors.length);
  assert.ok(parseProduct({ ...base, rating: { value: 5.1, count: 3, verifiedAt: "2026-12-04" } }).errors.length);
  assert.ok(parseProduct({ ...base, rating: { value: 4.85, count: 3, verifiedAt: "2026-12-04" } }).errors.length);
  assert.ok(parseProduct({ ...base, rating: { value: 4.8, count: 2.5, verifiedAt: "2026-12-04" } }).errors.length);
  assert.ok(parseProduct({ ...base, collections: ["inventada"] }).errors.length);
  assert.equal(parseProduct({ ...base, brand: "" }).errors.length, 0, "marca é opcional (nunca inventar)");
});

test("demonstrativo nunca ganha avaliação nem entra em seção real", () => {
  const d = DEMO_PRODUCTS[0];
  assert.ok(parseProduct({ ...d, rating: { value: 4, count: 10, verifiedAt: "2026-12-04" } }).errors.some((e) => /avalia/.test(e)));
  assert.ok(parseProduct({ ...d, collections: ["selecionados"] }).errors.length);
});

test("origem: selecionados não viram “Oficial <marca>”", () => {
  assert.equal(originLabel(productCatalog.get("cooktop-itatiaia-essencial-4-bocas")!).label, "Selecionado pela equipe MVF");
  const cat = createProductCatalog([], DEMO_PRODUCTS);
  assert.equal(cat.collection("selecionados").length, 0, "sem produtos selecionados, a seção fica vazia (e não aparece)");
});

test("Estúdio: nome inteiro por palavras (≤ 60), nunca preço", () => {
  for (const e of EXPECTED) {
    const p = productCatalog.get(e.id)!;
    const seed = studioProductSeed(p);
    assert.ok(seed.name.length <= 60 && seed.name.length >= 2, seed.name);
    assert.ok(p.name.startsWith(seed.name), "sem cortar palavra no meio");
    assert.ok(!JSON.stringify(seed).includes(e.price.replace("R$ ", "")), "preço não vai ao Estúdio");
  }
  assert.equal(studioName("Bola Spinner Voadora com LED Boomerang e Controle"), "Bola Spinner Voadora com LED Boomerang e Controle");
  assert.equal(studioName("Cooktop Itatiaia Essencial 4 Bocas Preto – Bivolt 127V/220V com Acendimento Automático"), "Cooktop Itatiaia Essencial 4 Bocas Preto – Bivolt 127V/220V");
});
