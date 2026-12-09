/**
 * Camada editorial da metodologia (Etapa 06, Marco 06.4): texto separado de regra. Dados fictícios.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { BLOCKS, EDITORIAL, METHODOLOGY_VERSION, STRUCTURAL_BLOCKS } from "./catalog.ts";
import { applyEditorial, diffEditorial, parseEditorial, textProblems, type EditorialFile } from "./editorial.ts";

const base = (over: Partial<EditorialFile> = {}): EditorialFile => ({
  schema: 1,
  version: 1,
  status: "publicado",
  basedOn: METHODOLOGY_VERSION,
  updatedAt: null,
  approvedBy: "Equipe (teste)",
  texts: {},
  ...over,
});

const withPlaceholder = STRUCTURAL_BLOCKS.flatMap((b) => b.items.map((i) => ({ b, i }))).find(({ i }) => /\{[a-z]+\}/.test(i.text));
const plain = STRUCTURAL_BLOCKS.flatMap((b) => b.items.map((i) => ({ b, i }))).find(({ i }) => !/\{[a-z]+\}/.test(i.text));

test("arquivo oficial é válido e hoje não muda nada (rascunho vazio)", () => {
  const r = parseEditorial(JSON.parse(readFileSync(new URL("../../content/scale-editorial.json", import.meta.url), "utf8")), STRUCTURAL_BLOCKS, METHODOLOGY_VERSION);
  assert.ok(r.ok, r.ok ? "" : r.errors.join("; "));
  assert.ok(EDITORIAL);
  assert.equal(BLOCKS, STRUCTURAL_BLOCKS, "sem publicação, o catálogo é o estrutural (mesmo objeto)");
});

test("só texto publicado para a versão atual entra; rascunho/aprovado/outra versão não", () => {
  assert.ok(plain);
  const key = `${plain.b.id}:${plain.i.key}`;
  const texts = { [key]: { text: "Texto revisado pela equipe." } };
  const pub = applyEditorial(STRUCTURAL_BLOCKS, base({ texts }), METHODOLOGY_VERSION);
  assert.equal(pub.find((b) => b.id === plain.b.id)?.items.find((i) => i.key === plain.i.key)?.text, "Texto revisado pela equipe.");
  for (const f of [base({ texts, status: "aprovado" }), base({ texts, status: "rascunho" }), base({ texts, basedOn: "outra" })]) {
    assert.equal(applyEditorial(STRUCTURAL_BLOCKS, f, METHODOLOGY_VERSION), STRUCTURAL_BLOCKS);
  }
});

test("regras e IDs nunca mudam pela camada editorial", () => {
  assert.ok(plain);
  const out = applyEditorial(STRUCTURAL_BLOCKS, base({ texts: { [`${plain.b.id}:${plain.i.key}`]: { text: "Outro texto." }, [plain.b.id]: { title: "Outro título" } } }), METHODOLOGY_VERSION);
  const strip = (bs: typeof STRUCTURAL_BLOCKS) => JSON.stringify(bs.map((b) => ({ id: b.id, stage: b.stage, appliesWhen: b.appliesWhen, items: b.items.map((i) => ({ key: i.key, kind: i.kind, when: i.when, options: i.options, table: i.table })) })));
  assert.equal(strip(out), strip(STRUCTURAL_BLOCKS));
  const bad = parseEditorial(base({ texts: { [`${plain.b.id}:${plain.i.key}`]: { when: "sempre" } as never, [plain.b.id]: { appliesWhen: "x" } as never } }), STRUCTURAL_BLOCKS, METHODOLOGY_VERSION);
  assert.equal(bad.ok, false);
});

test("validação: chave desconhecida, HTML, link, marcador perdido e publicação sem aprovação são recusados", () => {
  assert.ok(withPlaceholder);
  const k = `${withPlaceholder.b.id}:${withPlaceholder.i.key}`;
  const cases: [Partial<EditorialFile>, RegExp][] = [
    [{ texts: { "B99:x": { text: "a" } } }, /desconhecida/],
    [{ texts: { "B04:inexistente": { text: "a" } } }, /item desconhecido/],
    [{ texts: { B04: { title: "<script>x</script>" } } }, /HTML/],
    [{ texts: { B04: { title: "veja https://exemplo.com" } } }, /link/],
    [{ texts: { [k]: { text: "Sem marcador nenhum." } } }, /marcadores/],
    [{ approvedBy: null }, /approvedBy/],
    [{ basedOn: "metodologia-antiga" }, /basedOn/],
  ];
  for (const [over, re] of cases) {
    const r = parseEditorial(base(over), STRUCTURAL_BLOCKS, METHODOLOGY_VERSION);
    assert.equal(r.ok, false, JSON.stringify(over));
    if (!r.ok) assert.match(r.errors.join("; "), re);
  }
  assert.deepEqual(textProblems("Texto normal, com acento e emoji ✨", 100), []);
});

test("prévia mostra antes e depois; motor continua determinístico com a camada aplicada", () => {
  assert.ok(plain);
  const f = base({ texts: { [`${plain.b.id}:${plain.i.key}`]: { text: "Novo." } } });
  const d = diffEditorial(STRUCTURAL_BLOCKS, f);
  assert.deepEqual(d, [{ key: `${plain.b.id}:${plain.i.key}`, field: "text", before: plain.i.text, after: "Novo." }]);
  const a = JSON.stringify(applyEditorial(STRUCTURAL_BLOCKS, f, METHODOLOGY_VERSION));
  const b = JSON.stringify(applyEditorial(STRUCTURAL_BLOCKS, f, METHODOLOGY_VERSION));
  assert.equal(a, b);
});
