/**
 * D195: os prints da Dani aparecem DENTRO de cada atividade, sem depender de “Quero o passo a passo”.
 * - todo passo com quadro (`g`) nasce aberto; a escolha da aluna (abrir/fechar) continua valendo;
 * - nos 39 cards, 10 perfis × Q11 × “Cheguei a 1.000”, o HTML do card no estado inicial contém TODOS os prints da
 *   versão, na ordem do protótipo, e as 88 imagens oficiais aparecem em alguma versão;
 * - B03: os guias de “Conferir conta” (perguntas 1, 3 e 4) também nascem abertos;
 * - o CSS empilha os quadros (sem carrossel lateral escondendo o 2º/3º print) e não muda as imagens.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import raw from "../../content/dani-cards.json" with { type: "json" };
import { CONFERIR_GUIDE_QUESTIONS, effectiveHow, effectiveQhow } from "./prints-visiveis.ts";
import { imageUrl, resolveCard, type DaniCardsFile } from "./cards.ts";
import { cardHtmlString, renderCardHtml, type CardContext } from "./card-render.ts";
import { conferirHtml, EMPTY_VIEW, type ContaGuides } from "./ferramentas.ts";
import { buildDaniPlan, shopOpen, STAGES } from "./motor.ts";
import { PERFIS, profileAnswers, Q11_OPTIONS } from "./perfis.ts";
import { guiaHtml } from "./card-render.ts";

const FILE = raw as unknown as DaniCardsFile;
const ROOT = join(import.meta.dirname, "..", "..", "..");
const keysIn = (html: string) => [...html.matchAll(/\/jornada-dani\/([^".]+)\.jpg/g)].map((m) => m[1]);

test("effectiveHow: passo com print nasce aberto; escolha da aluna e passo feito valem", () => {
  const steps = [{ g: {} }, {}, { g: {} }, { g: {} }];
  assert.deepEqual(effectiveHow(steps, {}, {}), { 0: true, 1: false, 2: true, 3: true });
  assert.deepEqual(effectiveHow(steps, { 2: false }, {}), { 0: true, 1: false, 2: false, 3: true });
  assert.deepEqual(effectiveHow(steps, {}, { 3: true }), { 0: true, 1: false, 2: true, 3: false });
  assert.deepEqual(effectiveHow(steps, { 3: true }, { 3: true }), { 0: true, 1: false, 2: true, 3: true });
});

test("effectiveQhow: guias do B03 nascem abertos e respeitam o fechar", () => {
  assert.deepEqual(CONFERIR_GUIDE_QUESTIONS, [0, 2, 3]);
  assert.deepEqual(effectiveQhow({}), { 0: true, 2: true, 3: true });
  assert.deepEqual(effectiveQhow({ 2: false }), { 0: true, 2: false, 3: true });
});

test("todos os prints de cada versão aparecem no card no estado inicial (39 cards, 10 perfis × Q11 × k1)", () => {
  const seen = new Set<string>();
  let versions = 0;
  for (const p of PERFIS)
    for (const q11 of Q11_OPTIONS)
      for (const k1 of [false, true]) {
        const a = profileAnswers(p.n, q11);
        for (const b of buildDaniPlan(a, k1)) {
          const r = resolveCard(FILE, b.id, a, k1);
          if (!r) continue;
          const steps = r.card.steps;
          const ctx: CardContext = {
            st: b.st, stageName: STAGES[b.st], pos: 0, count: 1, backLabel: "Mapa", shop: shopOpen(a, k1), done: false,
            marks: { task: {}, how: effectiveHow(steps, {}, {}), chk: [] }, rules: false, nextTitle: null, img: imageUrl,
          };
          const html = cardHtmlString(renderCardHtml(r.card, ctx));
          const got = keysIn(html);
          // ordem: os quadros de cada passo, na ordem dos passos e dos quadros
          let at = 0;
          steps.forEach((s, i) => {
            for (const f of s.g?.t ?? []) {
              if (!f[0]) continue;
              const k = got.indexOf(f[0], at);
              assert.ok(k >= 0, `perfil ${p.n} ${q11} k1=${k1} ${b.id} passo ${i + 1}: print ${f[0]} ausente ou fora de ordem`);
              at = k + 1;
            }
          });
          got.forEach((k) => seen.add(k));
          versions++;
        }
      }
  // B03: guias das perguntas 1, 3 e 4
  const html = conferirHtml(false, {}, { ...EMPTY_VIEW, qhow: effectiveQhow({}) }, FILE.guides as ContaGuides, imageUrl, (g) => guiaHtml(g, imageUrl, true));
  for (const g of Object.values(FILE.guides)) for (const f of g.t) if (f[0]) assert.ok(keysIn(html).includes(f[0]), `B03: guia ${f[0]}`);
  keysIn(html).forEach((k) => seen.add(k));
  assert.ok(versions > 300);
  const all = FILE.images.map((i) => (typeof i === "string" ? i : (i as { key: string }).key));
  assert.equal(all.length, 88);
  assert.deepEqual(all.filter((k) => !seen.has(k)), [], "toda imagem oficial aparece em alguma versão");
});

test("as 58 versões condicionais do catálogo (inclusive as que nenhum dos 10 perfis alcança) mostram todos os prints", () => {
  let n = 0;
  for (const [id, vs] of Object.entries(FILE.variants))
    for (const [key, card] of Object.entries(vs)) {
      const ctx: CardContext = {
        st: 0, stageName: STAGES[0], pos: 0, count: 1, backLabel: "Mapa", shop: true, done: false,
        marks: { task: {}, how: effectiveHow(card.steps, {}, {}), chk: [] }, rules: false, nextTitle: null, img: imageUrl,
      };
      const got = keysIn(cardHtmlString(renderCardHtml(card, ctx)));
      const want = card.steps.flatMap((s) => (s.g?.t ?? []).map((f) => f[0]).filter((k): k is string => !!k));
      let at = 0;
      for (const k of want) {
        const j = got.indexOf(k, at);
        assert.ok(j >= 0, `${id} [${key}]: print ${k} ausente ou fora de ordem`);
        at = j + 1;
      }
      n++;
    }
  assert.equal(n, 58);
});

test("CSS: quadros empilhados (sem carrossel lateral), imagens sem filtro nem recorte", () => {
  const css = readFileSync(join(ROOT, "src/app/globals.css"), "utf8");
  const block = css.slice(css.indexOf(".dani .guide {"));
  assert.match(block, /\.dani \.guide \{[^}]*flex-direction:\s*column/);
  assert.match(block, /\.dani \.guide figure,\s*\.dani \.guide\.cel figure \{[^}]*width:\s*100%/);
  assert.match(block, /\.dani \.guide \+ \.shot-note \{\s*display:\s*none/);
  assert.doesNotMatch(block.slice(0, 600), /filter|object-fit:\s*cover|clip-path/);
});
