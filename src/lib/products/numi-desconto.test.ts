/** Produtos NUMI com desconto por turma (D204). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { NUMI_OFFERS, numiOfferFor } from "../../config/numi-desconto.ts";
import { productCatalog } from "./index.ts";
import { isNumiOffer } from "./display.ts";

const read = (p: string) => readFileSync(p, "utf8");

test("link por turma: MVF (ou sem turma) = aluna 20%; SCALE e equipe = mentorada 25%", () => {
  assert.deepEqual(NUMI_OFFERS.mvf, { turma: "mvf", url: "https://usenumi.com.br/aluna", percent: 20, audience: "de aluna", headline: "Use seu cupom de 20% exclusivo de aluna! 💛", pitch: "NUMI é 3 em 1: age na firmeza, na celulite e nas estrias ao mesmo tempo. Você passa antes de deitar e ele continua agindo enquanto você dorme." });
  assert.deepEqual(NUMI_OFFERS.scale, { turma: "scale", url: "https://usenumi.com.br/mentorada", percent: 25, audience: "de mentorada", headline: "Use seu cupom de 25% exclusivo de mentorada! 💛", pitch: "NUMI é 3 em 1: age na firmeza, na celulite e nas estrias ao mesmo tempo. Você passa antes de deitar e ele continua agindo enquanto você dorme." });
  assert.equal(numiOfferFor({ turma: "mvf", staff: false }).url, "https://usenumi.com.br/aluna");
  assert.equal(numiOfferFor({ turma: null, staff: false }).url, "https://usenumi.com.br/aluna");
  assert.equal(numiOfferFor(null).url, "https://usenumi.com.br/aluna", "falha ao ler a turma nunca libera o link do SCALE");
  assert.equal(numiOfferFor({ turma: "scale", staff: false }).url, "https://usenumi.com.br/mentorada");
  assert.equal(numiOfferFor({ turma: null, staff: true }).url, "https://usenumi.com.br/mentorada");
});

test("o creme NUMI aprovado aparece no topo do Explorar com a foto oficial", () => {
  const numi = productCatalog.get("numi-creme-multifuncional-3em1")!;
  assert.ok(isNumiOffer(numi));
  assert.equal(numi.images[0].src, "/produtos/numi-creme-multifuncional-3em1.webp");
  assert.ok(productCatalog.published().some((p) => p.id === numi.id));
  assert.equal(isNumiOffer({ ...numi, approval: "rascunho" }), false);
  assert.equal(isNumiOffer({ ...numi, brand: "Outra" }), false);
  const view = read("src/components/marketplace/marketplace-view.tsx");
  assert.ok(view.indexOf('id="mk-numi"') < view.indexOf('id="mk-selecionados"'), "Produtos NUMI acima dos demais");
});

test("fronteiras: turma decidida no servidor; o navegador recebe só o link da própria turma", () => {
  const access = read("src/lib/products/access.ts");
  assert.match(access, /numiOffer: numiOfferFor\(me\?\.ok \? me\.me : null\)/);
  assert.match(access, /numiOffer: numiOfferFor\(null\)/);
  for (const p of ["src/components/marketplace/numi-offer.tsx", "src/components/marketplace/marketplace-view.tsx", "src/components/marketplace/product-detail.tsx"]) {
    const src = read(p);
    assert.doesNotMatch(src, /NUMI_OFFERS|usenumi\.com\.br|numiOfferFor/, p);
  }
  assert.match(read("src/components/marketplace/numi-offer.tsx"), /rel="noopener noreferrer"/);
});
