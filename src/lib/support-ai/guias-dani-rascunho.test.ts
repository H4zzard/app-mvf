import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dirname, "..", "..", "..");
const FILE = "aplicativo-dani.rascunho.json";
const drafts = JSON.parse(readFileSync(join(ROOT, "src", "content", "nina", FILE), "utf8")) as {
  guides: { id: string; status: string; steps: string[]; limitations?: string[] }[];
};
const spec = readFileSync(join(ROOT, "MVF_REDESIGN_DANI", "PROMPT-PARA-O-CLAUDE-DO-DEV.md"), "utf8").replace(/\*\*/g, "").replace(/`/g, "");

test("guias da jornada da Dani: todos em rascunho (aguardando revisão)", () => {
  assert.ok(drafts.guides.length > 0);
  for (const g of drafts.guides) assert.equal(g.status, "rascunho", g.id);
});

test("guias da jornada da Dani: cada frase dos passos existe literalmente na especificação (nada redigido)", () => {
  for (const g of drafts.guides)
    for (const step of g.steps)
      for (const part of step.split(/(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÂÊÔÃÕÇ“])/)) assert.ok(spec.includes(part.trim()), `${g.id}: “${part}”`);
});

test("guias da jornada da Dani: nenhum código carrega o rascunho (não chega às alunas nem à Nina)", () => {
  const hits: string[] = [];
  const walk = (d: string) => {
    for (const f of readdirSync(d)) {
      const p = join(d, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.(ts|tsx|mjs|js)$/.test(f) && !f.endsWith(".test.ts") && readFileSync(p, "utf8").includes("aplicativo-dani")) hits.push(p);
    }
  };
  walk(join(ROOT, "src"));
  walk(join(ROOT, "scripts"));
  assert.deepEqual(hits, []);
});
