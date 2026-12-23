import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { daniPersistBlock, DANI_PRIVACY_PENDING } from "./liberacao.ts";
import { DANI_PRIVACY_NOTICE, DANI_RELEASE, DANI_SKIP_FOR_ALL } from "../../config/jornada-dani.ts";
import { resolveScaleContext, type ScaleContextDeps } from "../plano-scale/context.ts";
import { checkEnv } from "../config/preflight.ts";

test("lançamento sem o aviso da jornada aprovado: nada grava; homologação segue o portão SCALE", () => {
  assert.equal(daniPersistBlock("lancamento", "aguardando_aprovacao"), DANI_PRIVACY_PENDING);
  assert.equal(daniPersistBlock("lancamento", "aprovado"), null);
  assert.equal(daniPersistBlock("homologacao", "aguardando_aprovacao"), null);
});

test("D208: aviso da jornada aprovado pelo operador (registrado em DECISOES) e o servidor mantém a trava", () => {
  assert.equal(DANI_PRIVACY_NOTICE.status, "aprovado");
  assert.match(readFileSync("docs/DECISOES.md", "utf8"), /D208[\s\S]*DANI_PRIVACY_NOTICE[\s\S]*aprovad/);
  const server = readFileSync(new URL("./server.ts", import.meta.url), "utf8");
  assert.match(server, /if \(daniPersistBlock\(gate\.envMode, DANI_PRIVACY_NOTICE\.status\)\) return null;/);
});

test("preflight avisa que a jornada fica fechada no lançamento com o aviso pendente", () => {
  const env = { MVF_SCALE_MODE: "lancamento" };
  const ok = { methodology: "aprovado", firstAccessVideos: "aprovado", legacyTransition: "aprovado", privacyNotice: "aprovado" } as const;
  assert.ok(checkEnv(env, "producao", ok, "manter", "aguardando_aprovacao").some((f) => f.key === "DANI_PRIVACY_NOTICE" && f.level === "warn"));
  assert.ok(!checkEnv(env, "producao", ok, "manter", "aprovado").some((f) => f.key === "DANI_PRIVACY_NOTICE"));
});

const deps = (over: Partial<ScaleContextDeps>): ScaleContextDeps => ({
  env: {},
  viewer: { kind: "member", userId: "u-1" },
  approvals: { methodology: "aprovado", firstAccessVideos: "aprovado", legacyTransition: "aprovado", privacyNotice: "aguardando_aprovacao" },
  legacyDecision: "manter",
  rpc: async () => {
    throw new Error("não deveria consultar o SCALE com o ambiente desligado");
  },
  hasLegacyPlan: async () => true,
  ...over,
});

test("D208: jornada liberada para TODAS as contas reais, sem depender do portão SCALE; o SCALE fica como estava", async () => {
  assert.equal(DANI_RELEASE, "todas");
  assert.equal(DANI_SKIP_FOR_ALL, true);
  const open = await resolveScaleContext(deps({ daniRelease: "todas" }));
  assert.equal(open.gate.mode, "desligado", "SCALE continua desligado");
  assert.equal(open.dani.gate.mode, "persistido");
  assert.equal(open.dani.member?.userId, "u-1");
  // Regra anterior (portão) intacta; visitante/demo e servidor sem rpc nunca abrem.
  assert.equal((await resolveScaleContext(deps({ daniRelease: "portao" }))).dani.gate.mode, "desligado");
  assert.equal((await resolveScaleContext(deps({ daniRelease: "todas", viewer: { kind: "outro" } }))).dani.gate.mode, "desligado");
  assert.equal((await resolveScaleContext(deps({ daniRelease: "todas", rpc: null }))).dani.gate.mode, "desligado");
  // Desenvolvimento em memória continua em memória.
  const dev = await resolveScaleContext(deps({ daniRelease: "todas", viewer: { kind: "demo" }, env: { NODE_ENV: "development", MVF_DEMO_MODE: "true" } }));
  assert.equal(dev.dani.gate.mode, "memoria");
});

test("D208: atalhos de pular para todas = os MESMOS do teste (pulo à parte, nunca assistido/publicado)", () => {
  const server = readFileSync(new URL("./server.ts", import.meta.url), "utf8");
  assert.match(server, /skip: test \|\| DANI_SKIP_FOR_ALL/);
  const actions = readFileSync("src/app/(app)/jornada/actions.ts", "utf8");
  assert.equal((actions.match(/!ctx\.skip\) return \{ ok: false, message: REJECTION_MESSAGE\["so-teste"\] \}/g) ?? []).length, 2);
  assert.doesNotMatch(actions, /applyContext\(ctx\.test\)/);
  const welcome = readFileSync("src/components/jornada-dani/welcome-screen.tsx", "utf8");
  assert.match(welcome, /p\.test \? TEST_MODE : SKIP_LABELS/);
});
