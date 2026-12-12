import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { daniPersistBlock, DANI_PRIVACY_PENDING } from "./liberacao.ts";
import { DANI_PRIVACY_NOTICE } from "../../config/jornada-dani.ts";
import { checkEnv } from "../config/preflight.ts";

test("lançamento sem o aviso da jornada aprovado: nada grava; homologação segue o portão SCALE", () => {
  assert.equal(daniPersistBlock("lancamento", "aguardando_aprovacao"), DANI_PRIVACY_PENDING);
  assert.equal(daniPersistBlock("lancamento", "aprovado"), null);
  assert.equal(daniPersistBlock("homologacao", "aguardando_aprovacao"), null);
});

test("o aviso da jornada continua pendente (aprovar só com o operador) e o servidor aplica a trava", () => {
  assert.equal(DANI_PRIVACY_NOTICE.status, "aguardando_aprovacao");
  const server = readFileSync(new URL("./server.ts", import.meta.url), "utf8");
  assert.match(server, /if \(daniPersistBlock\(gate\.envMode, DANI_PRIVACY_NOTICE\.status\)\) return null;/);
});

test("preflight avisa que a jornada fica fechada no lançamento com o aviso pendente", () => {
  const env = { MVF_SCALE_MODE: "lancamento" };
  const ok = { methodology: "aprovado", firstAccessVideos: "aprovado", legacyTransition: "aprovado", privacyNotice: "aprovado" } as const;
  assert.ok(checkEnv(env, "producao", ok, "manter", "aguardando_aprovacao").some((f) => f.key === "DANI_PRIVACY_NOTICE" && f.level === "warn"));
  assert.ok(!checkEnv(env, "producao", ok, "manter", "aprovado").some((f) => f.key === "DANI_PRIVACY_NOTICE"));
});
