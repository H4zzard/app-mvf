/**
 * MVF SCALE — Integrações e conteúdo (Etapa 06, Marco 06.5). Auditoria do que o plano referencia.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { LESSON_REFS } from "./catalog.ts";
import { printInventory, scalePrintsFor } from "./prints.ts";
import { POSTIQ } from "../../config/postiq.ts";

const official = JSON.parse(readFileSync(new URL("../../content/catalogo-oficial.json", import.meta.url), "utf8")) as {
  modules: { id: string; title: string }[];
  lessons: { id: string; moduleId: string }[];
};

test("aulas do plano: só ligam a aula OFICIAL existente, e só as de título idêntico (D183)", () => {
  const ids = new Set(official.lessons.map((l) => l.id));
  for (const ref of Object.values(LESSON_REFS)) {
    assert.ok(ref.catalogLessonId === null || ids.has(ref.catalogLessonId), `${ref.id} → ${ref.catalogLessonId} não existe no catálogo oficial`);
  }
  const linked = Object.fromEntries(Object.values(LESSON_REFS).filter((r) => r.catalogLessonId).map((r) => [r.id, r.catalogLessonId]));
  assert.deepEqual(linked, { "aula-cadastro-tiktok-shop": "l-como-se-cadastrar-no-tiktok-shop", "aula-vitrine": "l-como-criar-sua-vitrine-no-perfil-e-adicionar-produtos", "aula-link-produto": "l-como-colocar-o-link-do-produto-no-seu-video", "aula-sacar-dinheiro": "l-como-sacar-dinheiro-prazos", "aula-metricas-na-pratica": "l-como-ver-suas-metricas-na-pratica" }, "mudou a ligação? registre a decisão (docs/CATALOGO_AULAS_R2.md)");
});

test("“Módulo 4 (NUMI)” do PDF não é presumido igual a m-numi-produto (ordem do catálogo é outra)", () => {
  const idx = official.modules.findIndex((m) => m.id === "m-numi-produto");
  assert.ok(idx >= 0);
  assert.notEqual(idx, 3, "se virou o 4º módulo, a equipe ainda precisa confirmar a equivalência");
  assert.equal(LESSON_REFS["modulo-4-numi"].catalogLessonId, null);
});

test("prints: inventário completo pelo ID estável; nenhum print aprovado inventado", () => {
  const needs = printInventory();
  assert.ok(needs.length > 0);
  for (const n of needs) {
    assert.match(n.itemId, /^(t|ref)-s-b\d\d-[a-z0-9-]+$/, n.itemId);
    for (const p of scalePrintsFor(n.itemId)) assert.ok(p.src.startsWith("/jornada/scale/"), p.src);
  }
});

test("PostIQ: sem URL aprovada, sem botão (nada inventado)", () => {
  if (POSTIQ.url === null) {
    assert.equal(POSTIQ.approvedBy, null);
  } else {
    assert.match(POSTIQ.url, /^https:\/\//);
    assert.ok(POSTIQ.approvedBy && POSTIQ.approvedAt);
  }
});
