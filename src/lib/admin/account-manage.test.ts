/** Gerenciar conta pela Gestão (D207): travas de papel e turma, resumo do acesso e fronteiras do servidor. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { TURMAS } from "../../config/turmas.ts";
import { decideRoleChange, decideTurmaChange, summarizeAccess, type EntitlementRow } from "./account-manage.ts";

const read = (p: string) => readFileSync(p, "utf8");
const MVF = TURMAS.find((t) => t.id === "mvf")!.productIds[0];
const SCALE = TURMAS.find((t) => t.id === "scale")!.productIds[0];
const base = { actorId: "a", targetId: "b", grant: true, currentRoles: [] as string[], adminCount: 2 };

test("papéis: só os da equipe; ninguém tira o próprio admin; o último admin fica; sem mudança é recusado", () => {
  assert.deepEqual(decideRoleChange({ ...base, role: "support" }), { ok: true, role: "support" });
  for (const role of ["student", "partner", "dono", null]) assert.deepEqual(decideRoleChange({ ...base, role }), { ok: false, error: "papel_invalido" }, String(role));
  assert.deepEqual(decideRoleChange({ ...base, role: "admin", grant: false, currentRoles: ["admin"], targetId: "a" }), { ok: false, error: "proprio_admin" });
  assert.deepEqual(decideRoleChange({ ...base, role: "admin", grant: false, currentRoles: ["admin"], adminCount: 1 }), { ok: false, error: "ultimo_admin" });
  assert.deepEqual(decideRoleChange({ ...base, role: "admin", grant: false, currentRoles: ["admin"] }), { ok: true, role: "admin" });
  assert.deepEqual(decideRoleChange({ ...base, role: "moderator", grant: false, currentRoles: ["moderator"], targetId: "a" }), { ok: true, role: "moderator" }, "pode tirar outros papéis de si");
  assert.deepEqual(decideRoleChange({ ...base, role: "expert", currentRoles: ["expert"] }), { ok: false, error: "sem_mudanca" });
});

const row = (over: Partial<EntitlementRow>): EntitlementRow => ({ orderId: "k-1", productId: MVF, source: "kiwify", state: "active", ...over });

test("resumo do acesso: compra × manual, turma efetiva (SCALE vence), revogado não conta", () => {
  const s = summarizeAccess([row({}), row({ orderId: "manual-abc", productId: SCALE, source: "manual" })]);
  assert.equal(s.kiwifyTurma, "mvf");
  assert.equal(s.turma, "scale");
  assert.deepEqual(s.manual, { orderId: "manual-abc", active: true, turma: "scale" });
  const off = summarizeAccess([row({ state: "revoked" })]);
  assert.equal(off.kiwifyActive, false);
  assert.equal(off.turma, null);
});

test("turma: compra SCALE não é rebaixada; liberar SCALE para compradora MVF; sem mudança é recusado", () => {
  const scaleBuyer = summarizeAccess([row({ productId: SCALE })]);
  assert.deepEqual(decideTurmaChange(scaleBuyer, "mvf"), { ok: false, error: "compra_scale" });
  assert.deepEqual(decideTurmaChange(scaleBuyer, "scale"), { ok: false, error: "sem_mudanca" });
  const mvfBuyer = summarizeAccess([row({})]);
  assert.deepEqual(decideTurmaChange(mvfBuyer, "scale"), { ok: true, turma: "scale" });
  assert.deepEqual(decideTurmaChange(mvfBuyer, "mvf"), { ok: false, error: "sem_mudanca" });
  const revokedManual = summarizeAccess([row({ orderId: "manual-x", source: "manual", state: "revoked" })]);
  assert.deepEqual(decideTurmaChange(revokedManual, "mvf"), { ok: true, turma: "mvf" }, "escolher a turma reativa o acesso manual");
  assert.deepEqual(decideTurmaChange(mvfBuyer, "outra"), { ok: false, error: "turma_invalida" });
});

test("fronteiras: cada operação reconfere admin no servidor, audita e nunca registra e-mail", () => {
  const srv = read("src/lib/contas-manuais/gerenciar.ts");
  assert.match(srv, /^import "server-only";/);
  assert.match(srv, /gestaoViewer\("students:manage"\)/);
  for (const fn of ["loadAccountManagement", "setAccountRole", "setAccountTurma", "setManualAccess", "resendInvite"]) {
    const body = srv.slice(srv.indexOf(`export async function ${fn}`)).split(/\nexport async function /)[0];
    assert.match(body, /await context\(\)/, fn);
    if (fn !== "loadAccountManagement") assert.match(body, /audit\(c\.db/, fn);
  }
  assert.match(srv, /shouldCreateUser: false/);
  assert.doesNotMatch(srv.slice(srv.indexOf("async function audit")), /details: \{[^}]*email/);
  // A trava do último admin é conferida de novo depois de remover (concorrência).
  assert.match(srv, /Trava do último admin conferida de novo DEPOIS/);
  const ui = read("src/components/gestao/account-manager.tsx");
  assert.doesNotMatch(ui, /from ["'][^"']*(supabase|contas-manuais)|process\.env/);
});
