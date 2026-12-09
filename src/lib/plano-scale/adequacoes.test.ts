/**
 * Adequações editoriais para produção (D171): só TEXTO. IDs, condições, itens e progresso iguais.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { STRUCTURAL_BLOCKS, BLOCKER_TEXTS, THIRTY_DAY_TABLE } from "./catalog.ts";
import { buildScalePlan, EMPTY_PROGRESS } from "./engine.ts";
import { SCENARIOS } from "../triagem/scenarios.ts";
import { buildSubmission } from "../triagem/contract.ts";
import { EMPTY_ACCOUNT_SETUP } from "../triagem/account-setup.ts";

const block = (id: string) => STRUCTURAL_BLOCKS.find((b) => b.id === id)!;
const text = (id: string, key: string) => block(id).items.find((i) => i.key === key)!.text;
const all = (id: string) => JSON.stringify(block(id).items.map((i) => [i.text, i.options ?? []]));

test("B12: sem a afirmação não confirmada sobre o dia de pagamento", () => {
  assert.equal(text("B12", "dinheiro-3"), "Veja o saldo e os prazos na área de saque do TikTok Shop.");
  assert.doesNotMatch(JSON.stringify(STRUCTURAL_BLOCKS), /quarta-feira|quartas-feiras/i);
});

test("B02/B03: tipo de conta é recomendação do método, não requisito universal; segurança preservada", () => {
  assert.doesNotMatch(all("B02") + all("B03"), /nunca comercial|mude para pessoal\./);
  assert.match(text("B02", "3"), /^Recomendação do método/);
  assert.match(text("B02", "4"), /verificação em duas etapas/);
  assert.match(text("B03", "4"), /verificação em duas etapas/);
});

test("B07: marco de 1.000 e meta de 7 dias preservados, sem garantia de liberação", () => {
  assert.match(text("B07", "intro"), /1\.000 seguidores/);
  assert.match(text("B07", "intro"), /7 dias/);
  assert.match(text("B07", "intro"), /não garante a liberação/);
});

test("B09/B10/B11: caminhos como referência; sem garantia de aprovação ou prazo", () => {
  assert.match(text("B09", "intro"), /referência e podem mudar conforme a versão do aplicativo/);
  assert.doesNotMatch(text("B09", "intro"), /print/, "não promete print que ainda não existe");
  assert.match(text("B10", "2"), /não garante a aprovação/);
  assert.match(text("B11", "intro"), /referência e podem mudar/);
});

test("B13: critérios exatos como metodologia MVF", () => {
  assert.match(text("B13", "4"), /CTR de pelo menos 4%; conversão de pelo menos 10%.*no máximo 2\.000 criadores/);
  assert.match(text("B13", "4"), /não são exigências do TikTok/);
});

test("B28: seis cuidados + confirmação; sem prometer ausência de punição", () => {
  const regras = block("B28").items.find((i) => i.key === "regras")!;
  assert.equal(regras.options!.length, 6);
  assert.match(regras.text, /não garantem que não haverá punição/);
  assert.ok(block("B28").items.some((i) => i.key === "confirmar" && i.kind === "confirmacao"));
});

test("B01 continua retido e fora do plano das alunas; exemplo da Dani continua oculto", () => {
  assert.equal(block("B01").editorial, "aguarda_aprovacao_operacional");
  const sub = buildSubmission(SCENARIOS.A_zero_fora_do_brasil, EMPTY_ACCOUNT_SETUP);
  assert.ok(sub.ok);
  if (!sub.ok) return;
  const plan = buildScalePlan(sub.submission.planInput, EMPTY_PROGRESS, { now: "2026-12-09T12:00:00.000Z" });
  assert.ok(!plan.stages.some((s) => s.blocks.some((b) => b.blockId === "B01")));
  assert.ok(!/VPN|Dani/.test(JSON.stringify(plan)));
});

test("ortografia corrigida sem mudar o sentido", () => {
  const txt = JSON.stringify([STRUCTURAL_BLOCKS.map((b) => b.items.map((i) => [i.text, i.group ?? "", i.options ?? []])), BLOCKER_TEXTS, THIRTY_DAY_TABLE]);
  assert.doesNotMatch(txt, /\b(voce|metodo|multiplicacao|automatico|campeao|conteudo|videos)\b/);
  assert.doesNotMatch(txt, /\besta performando/);
});
