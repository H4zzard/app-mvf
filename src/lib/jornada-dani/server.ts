import "server-only";
import { cache } from "react";
import { getViewer } from "@/lib/auth/viewer";
import { getScaleContext } from "@/lib/plano-scale/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { lessonDurationSec } from "@/lib/aulas-r2/server";
import { DANI_PRIVACY_NOTICE, DANI_SKIP_FOR_ALL, WELCOME_VIDEO_LESSONS } from "@/config/jornada-dani";
import { daniPersistBlock } from "./liberacao.ts";
import type { VideoSlot } from "./boas-vindas.ts";
import { daniSchemaVersion, DANI_SCHEMA_VERSION, loadDaniState, type DaniRpc } from "./db-store.ts";
import { EMPTY_JOURNEY, type ApplyContext, type DaniJourneyState } from "./registro.ts";
import { cardLimits } from "./cards-data.ts";

/**
 * Servidor da jornada da Dani (D185). Mesmo portão do SCALE (`getScaleContext`, decidido por requisição):
 * - `memoria`: só desenvolvimento local; nada é gravado e tudo some ao recarregar;
 * - `persistido`: conta real no grupo autorizado E migration `dani_*` presente (versão conferida);
 * - no modo `lancamento`, também o aviso de uso de dados da jornada aprovado (`daniPersistBlock`, D189);
 * - alunas antigas (plano anterior) também entram (transição autorizada, D190); nada antigo é convertido;
 * - qualquer outro caso: `null` → 404 (falha fechada). A porta de entrada só manda para cá quando a jornada
 *   pode ser concluída (`daniEntryBlockers`, D190).
 */
export type DaniContext =
  | { mode: "memoria"; state: DaniJourneyState; test: false; skip: false }
  /** `test` = modo de teste da equipe (aviso de respostas fictícias); `skip` = atalhos de pular liberados (D196/D208). */
  | { mode: "persistido"; userId: string; rpc: DaniRpc; state: DaniJourneyState; test: boolean; skip: boolean };

function adminRpc(): DaniRpc | null {
  const admin = createSupabaseAdminClient();
  if (!admin) return null;
  return async (fn, args) => {
    const { data, error } = await admin.rpc(fn, args);
    if (error) throw Object.assign(new Error(error.message), { code: error.code });
    return data;
  };
}

/**
 * Modo de teste da jornada (D196), ligado pela equipe na Gestão para UMA conta (`dani_test_access`). Lido no
 * servidor com o `userId` da sessão verificada. Função ausente (migration não aplicada) ou falha → desligado
 * (falha fechada: sem atalho de teste).
 */
async function testAccessEnabled(rpc: DaniRpc, userId: string): Promise<boolean> {
  try {
    return (await rpc("dani_test_access_enabled", { p_user: userId })) === true;
  } catch {
    return false;
  }
}

export const getDaniContext = cache(async (): Promise<DaniContext | null> => {
  const ctx = await getScaleContext();
  // Portão próprio da jornada (D190): o do SCALE sem a regra A7 “manter” (alunas antigas também entram).
  const { gate, member } = ctx.dani;
  if (gate.mode === "memoria") return { mode: "memoria", state: EMPTY_JOURNEY, test: false, skip: false };
  const viewer = await getViewer();
  if (viewer.kind !== "member") return null;
  const rpc: DaniRpc | null = member && member.userId === viewer.userId ? member.rpc : adminRpc();
  if (!rpc) return null;
  // D196: conta autorizada pela equipe para TESTAR a jornada (independente do portão SCALE, do modo demo e da
  // aprovação do aviso). A tela avisa que é teste e pede respostas fictícias; nada é publicado.
  const test = await testAccessEnabled(rpc, viewer.userId);
  if (!test) {
    if (gate.mode !== "persistido" || !member || member.userId !== viewer.userId) return null;
    if (daniPersistBlock(gate.envMode, DANI_PRIVACY_NOTICE.status)) return null;
  }
  if ((await daniSchemaVersion(rpc)) !== DANI_SCHEMA_VERSION) return null;
  return { mode: "persistido", userId: viewer.userId, rpc, state: await loadDaniState(rpc, viewer.userId), test, skip: test || DANI_SKIP_FOR_ALL };
});

/** Duração real do vídeo de cada tela (manifesto do R2); V1 sem vídeo → null. */
export function welcomeDuration(slot: VideoSlot): number | null {
  const lesson = WELCOME_VIDEO_LESSONS[slot];
  return lesson ? lessonDurationSec(lesson) : null;
}

/** Contexto do redutor: hora do SERVIDOR, duração dos vídeos e tamanho de cada card (catálogo). */
export const applyContext = (test = false): ApplyContext => ({ now: new Date().toISOString(), durationSec: welcomeDuration, cardLimits, test });
