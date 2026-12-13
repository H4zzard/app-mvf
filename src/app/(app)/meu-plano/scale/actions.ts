"use server";

import { authorizeScaleAction } from "@/lib/plano-scale/server";
import { parseCommand, parseDraft } from "@/lib/plano-scale/commands";
import { generateFromStoredDraft, runScaleCommand, saveTriageDraft } from "@/lib/plano-scale/db-store";
import { bootFromState, type ScaleBoot } from "@/lib/plano-scale/boot";
import type { ScaleRecord } from "@/lib/plano-scale/storage";
import { marketplaceAccess } from "@/lib/products/access";
import { isVisibleIn } from "@/lib/products";
import { effectiveProductCatalog } from "@/lib/gestao-conteudo/published";

/**
 * Server Actions do MVF SCALE (Etapa 06). Cada chamada:
 * 1) reautoriza sessão + matrícula + portão (`authorizeScaleAction`);
 * 2) valida o formato do que veio do navegador (`parseDraft` / `parseCommand`);
 * 3) aplica no motor sobre o estado GRAVADO, com a hora do servidor;
 * 4) grava com controle de revisão. Nunca recebe plano, entrada do motor, data ou ID de usuária.
 * Sem logs com respostas, e-mail ou payload.
 */

export type DraftActionResult = { ok: true; revision: number } | { ok: false; message: string; boot?: ScaleBoot };

export async function saveScaleDraftAction(expectedRevision: number, raw: unknown): Promise<DraftActionResult> {
  const auth = await authorizeScaleAction();
  if (!auth.ok) return { ok: false, message: auth.message };
  if (!Number.isInteger(expectedRevision) || expectedRevision < 0) return { ok: false, message: "Pedido inválido." };
  const draft = parseDraft(raw);
  if (!draft) return { ok: false, message: "Não conseguimos ler suas respostas. Recarregue a página." };
  // Simulação de vídeo é só do desenvolvimento em memória; aqui nunca vale como assistido.
  for (const k of Object.keys(draft.videos)) if (draft.videos[k] === "simulado") draft.videos[k] = "pendente";
  const r = await saveTriageDraft(auth.rpc, auth.userId, expectedRevision, draft, new Date().toISOString());
  if (r.ok) return r;
  return { ok: false, message: r.message, boot: "state" in r && r.state ? bootFromState(r.state) : undefined };
}

export type RecordActionResult = { ok: true; record: ScaleRecord; revision: number; analysisId?: string } | { ok: false; message: string; boot?: ScaleBoot };

export async function generateScalePlanAction(): Promise<RecordActionResult> {
  const auth = await authorizeScaleAction();
  if (!auth.ok) return { ok: false, message: auth.message };
  const r = await generateFromStoredDraft(auth.rpc, auth.userId, new Date().toISOString());
  if (r.ok) return { ok: true, record: r.record, revision: r.revision };
  return { ok: false, message: r.message };
}

/**
 * `knownRevision`: última revisão do plano que ESTE aparelho leu. Depois de um reinício (D178), um
 * aparelho com a jornada anterior recebe o estado atual em vez de alterar o plano novo.
 */
export async function scaleCommandAction(raw: unknown, knownRevision?: number): Promise<RecordActionResult> {
  const auth = await authorizeScaleAction();
  if (!auth.ok) return { ok: false, message: auth.message };
  const cmd = parseCommand(raw);
  if (!cmd) return { ok: false, message: "Pedido inválido." };
  if (knownRevision !== undefined && (!Number.isInteger(knownRevision) || knownRevision < 0)) return { ok: false, message: "Pedido inválido." };
  // Produtos que ESTA aluna pode ver (mesma regra do Marketplace), decididos aqui.
  const access = await marketplaceAccess();
  const known = new Set(access ? (await effectiveProductCatalog()).all().filter((p) => isVisibleIn(p, access.scope)).map((p) => p.id) : []);
  const r = await runScaleCommand(auth.rpc, auth.userId, cmd, new Date().toISOString(), known, knownRevision);
  if (r.ok) return r;
  return { ok: false, message: r.message, boot: "state" in r && r.state ? bootFromState(r.state) : undefined };
}
