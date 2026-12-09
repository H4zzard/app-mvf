/**
 * Estado inicial que o SERVIDOR entrega à sessão do navegador (Etapa 06). Puro.
 * Só dados da própria aluna; nada de revisão de outra conta, papel, grupo ou pendências internas.
 */
import type { FirstAccessState } from "../triagem/flow.ts";
import { restoreFirstAccess } from "./commands.ts";
import type { ScaleServerState } from "./db-store.ts";
import type { ScaleRecord } from "./storage.ts";

export type ScaleBoot =
  | { mode: "memoria" }
  | {
      mode: "persistido";
      triage: FirstAccessState | null;
      triageRevision: number;
      /** Já existe plano salvo para as respostas entregues (abre direto, sem animar de novo). */
      generatedJourneyId: string | null;
      record: ScaleRecord | null;
      recordRevision: number;
      /** Aluna do fluxo antigo com transição por convite (A7): convite opcional, nunca forçado. */
      invite: boolean;
    };

export function bootFromState(s: ScaleServerState, invite = false): ScaleBoot {
  const t = s.triage;
  return {
    mode: "persistido",
    triage: t
      ? restoreFirstAccess({
          status: t.status,
          answers: t.answers,
          team: s.team,
          setup: t.setup,
          videos: t.videos,
          cursor: t.cursor,
          privacyVersion: t.privacyVersion,
          privacyAckAt: t.privacyAckAt,
          updatedAt: t.updatedAt,
        })
      : null,
    triageRevision: t?.revision ?? 0,
    generatedJourneyId: t?.generation.status === "concluida" ? t.generation.journeyId : null,
    record: s.record,
    recordRevision: s.recordRevision,
    invite,
  };
}
