/** O que cada turma enxerga (D203): MVF nunca vê nada do SCALE; SCALE e equipe veem tudo. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { catalogForViewer, SCALE_ONLY_MODULE_IDS, seesScale } from "./acesso.ts";
import { parseRsvp, rsvpOpen } from "../lives/rsvp.ts";
import type { CatalogFile } from "../../types/catalog.ts";

const read = (p: string) => readFileSync(fileURLToPath(new URL(`../../../${p}`, import.meta.url)), "utf8");
const official = JSON.parse(read("src/content/catalogo-oficial.json")) as CatalogFile;

test("só a turma SCALE e a equipe veem o SCALE; MVF e sem turma nunca", () => {
  assert.equal(seesScale({ turma: "scale", staff: false }), true);
  assert.equal(seesScale({ turma: null, staff: true }), true);
  assert.equal(seesScale({ turma: "mvf", staff: false }), false);
  assert.equal(seesScale({ turma: null, staff: false }), false);
  assert.equal(seesScale(null), false);
});

test("catálogo: MVF não recebe módulos/aulas/materiais do SCALE; SCALE recebe tudo (inclusive o MVF)", () => {
  for (const id of SCALE_ONLY_MODULE_IDS) assert.ok(official.modules.some((m) => m.id === id), `módulo ${id} não existe no catálogo`);
  const file: CatalogFile = {
    ...official,
    lessons: [...official.lessons, { ...official.lessons[0], id: "l-scale-teste", moduleId: SCALE_ONLY_MODULE_IDS[0] }],
    materials: [...official.materials, { ...(official.materials[0] ?? { id: "x", title: "x", kind: "pdf", category: "apoio", description: "", file: { kind: "none" }, origin: "oficial" }), id: "mat-scale", lessonId: "l-scale-teste" } as CatalogFile["materials"][number]],
    lessonAliases: { ...official.lessonAliases, "l-antiga-scale": "l-scale-teste" },
  };
  const mvf = catalogForViewer(file, false);
  assert.ok(!mvf.modules.some((m) => SCALE_ONLY_MODULE_IDS.includes(m.id)));
  assert.ok(!mvf.lessons.some((l) => l.id === "l-scale-teste"));
  assert.ok(!mvf.materials.some((m) => m.id === "mat-scale"));
  assert.equal(mvf.lessonAliases["l-antiga-scale"], undefined);
  assert.equal(mvf.lessons.length, official.lessons.length);
  assert.equal(catalogForViewer(file, true), file);
});

test("o filtro é aplicado no servidor: catálogo efetivo das alunas e reprodução usam a mesma fonte", () => {
  const published = read("src/lib/gestao-conteudo/published.ts");
  assert.match(published, /catalogForViewer\(r\.file, seesScale\(/);
  assert.match(read("src/lib/aulas-r2/server.ts"), /effectiveOfficialCatalog = cache\(async \(\) => createCatalogApi\(buildCatalog\(await effectiveCatalogForViewer\(\)/);
});

test("votação: resposta do banco fail-closed; “Não vou” com nomes só para a equipe; aberta só agendada", () => {
  assert.equal(parseRsvp(null), null);
  const aluna = parseRsvp({ going_count: 2, not_going_count: 1, going: [{ name: "Ana", tag: "scale" }, { name: "", tag: "x" }], not_going: [{ name: "B" }], mine: true, can_vote: true, staff: false });
  assert.deepEqual(aluna?.going, [{ name: "Ana", tag: "scale" }, { name: "Aluna MVF", tag: null }]);
  assert.equal(aluna?.notGoing, null);
  const equipe = parseRsvp({ going_count: 0, not_going_count: 1, going: [], not_going: [{ name: "B", tag: "scale" }], mine: null, can_vote: false, staff: true });
  assert.deepEqual(equipe?.notGoing, [{ name: "B", tag: "scale" }]);
  assert.equal(rsvpOpen("agendada"), true);
  assert.equal(rsvpOpen("ao_vivo"), false);
  assert.equal(rsvpOpen("encerrada"), false);
  // Votar passa pela Action que confere a live no Storage (agendada) antes do banco.
  const actions = read("src/app/(app)/comunidade/lives-actions.ts");
  assert.match(actions, /if \(!rsvpOpen\(live\.status\)\) return \{ ok: false, error: "fechada" \}/);
  assert.match(actions, /viewer\.kind !== "member"/);
});
