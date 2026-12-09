/**
 * Portão de ativação do MVF SCALE (Etapa 06). Puro e determinístico: recebe os fatos já
 * verificados NO SERVIDOR e decide o modo. Não depende só de `NODE_ENV`.
 *
 * Modos:
 * - `memoria`: só desenvolvimento local (demo ou `MVF_TRIAGEM_OFICIAL`), como nas Etapas 01–05.
 *   Nada é gravado; some ao recarregar.
 * - `persistido`: conta real, banco real. Exige TODOS: ambiente autorizado (`MVF_SCALE_MODE`),
 *   Supabase + chave de servidor, aluna autenticada com matrícula ativa, schema SCALE presente
 *   (versão conferida), grupo controlado (homologação) ou aprovações completas (lançamento) e a
 *   regra de transição das alunas antigas.
 * - `desligado`: qualquer outra situação (falha fechada; o fluxo atual continua).
 */
import type { ApprovalStatus, LegacyDecision, ScaleApprovals } from "../../config/scale-lancamento.ts";

export type Env = Record<string, string | undefined>;

export type ScaleEnvMode = "desligado" | "homologacao" | "lancamento";

/** Lido só do servidor. Valor desconhecido = desligado. */
export function scaleEnvMode(env: Env): ScaleEnvMode {
  const v = env.MVF_SCALE_MODE?.trim();
  return v === "homologacao" || v === "lancamento" ? v : "desligado";
}

/**
 * Transição das alunas com o plano antigo (A7). Convite só quando a decisão VERSIONADA (`SCALE_LEGACY_DECISION`)
 * e a variável `MVF_SCALE_LEGACY` dizem "convite"; qualquer outra combinação = manter (falha fechada, D175).
 */
export type LegacyPolicy = LegacyDecision;
export function legacyPolicy(env: Env, decision: LegacyDecision): LegacyPolicy {
  return decision === "convite" && env.MVF_SCALE_LEGACY?.trim() === "convite" ? "convite" : "manter";
}

/** Desenvolvimento local em memória (mesma regra de antes da Etapa 06). */
export function memoryModeAllowed(env: Env): boolean {
  return env.NODE_ENV === "development" && (env.MVF_DEMO_MODE === "true" || env.MVF_TRIAGEM_OFICIAL === "true");
}

export interface ScaleGateFacts {
  env: Env;
  viewer: "demo" | "member" | "outro";
  /** Supabase configurado E chave de servidor presente (sem imprimir valores). */
  serverStore: boolean;
  /** Versão lida do banco (`scale_schema_version`); null = ausente ou falhou. */
  schemaVersion: number | null;
  expectedSchemaVersion: number;
  /** Linha em `scale_rollout` (grupo controlado). */
  cohort: { enabled: boolean } | null;
  /** Tem plano do fluxo antigo (user_plan_snapshots ativo). */
  hasLegacyPlan: boolean;
  /** Já começou a jornada SCALE (rascunho ou plano gravado): o convite já foi aceito. */
  hasScaleData: boolean;
  approvals: ScaleApprovals & { privacyNotice: ApprovalStatus };
  /** Decisão A7 versionada (`SCALE_LEGACY_DECISION`). */
  legacyDecision: LegacyDecision;
}

export type ScaleGate =
  | { mode: "memoria"; allowVideoSimulation: true }
  | {
      mode: "persistido";
      envMode: Exclude<ScaleEnvMode, "desligado">;
      allowVideoSimulation: false;
      /** Aluna antiga ainda não aceitou: mostrar convite, não forçar a jornada nova. */
      invite: boolean;
      /** Pendências visíveis só para a equipe (homologação). */
      pending: string[];
    }
  | { mode: "desligado"; reason: string };

const PENDING_LABEL: Record<keyof ScaleGateFacts["approvals"], string> = {
  methodology: "metodologia aguardando aprovação",
  firstAccessVideos: "vídeos do primeiro acesso (A5) aguardando aprovação",
  legacyTransition: "transição das alunas antigas (A7) aguardando aprovação",
  privacyNotice: "aviso de uso de dados (A6) aguardando aprovação",
};

export function decideScaleGate(f: ScaleGateFacts): ScaleGate {
  const envMode = scaleEnvMode(f.env);
  // Desenvolvimento local sem banco: memória (como nas Etapas 01–05). Nunca com MVF_SCALE_MODE ligado.
  if (envMode === "desligado") {
    if (memoryModeAllowed(f.env) && (f.viewer === "demo" || f.viewer === "member")) return { mode: "memoria", allowVideoSimulation: true };
    return { mode: "desligado", reason: "ambiente não autorizado" };
  }
  if (f.viewer !== "member") return { mode: "desligado", reason: "sem sessão de aluna com matrícula ativa" };
  if (!f.serverStore) return { mode: "desligado", reason: "persistência do servidor não configurada" };
  if (f.schemaVersion !== f.expectedSchemaVersion) return { mode: "desligado", reason: "migration SCALE ausente ou em outra versão" };

  const pending = (Object.keys(PENDING_LABEL) as (keyof typeof PENDING_LABEL)[]).filter((k) => f.approvals[k] !== "aprovado").map((k) => PENDING_LABEL[k]);
  const inCohort = f.cohort?.enabled === true;
  if (envMode === "homologacao") {
    if (!inCohort) return { mode: "desligado", reason: "conta fora do grupo de homologação" };
  } else {
    if (pending.length > 0) return { mode: "desligado", reason: "aprovações pendentes para o lançamento" };
    // Lançamento gradual: só o grupo controlado, até a equipe decidir abrir para todas.
    if (!inCohort && f.env.MVF_SCALE_ROLLOUT?.trim() !== "todas") return { mode: "desligado", reason: "conta fora do grupo de lançamento" };
  }

  let invite = false;
  if (f.hasLegacyPlan && !f.hasScaleData) {
    if (legacyPolicy(f.env, f.legacyDecision) === "manter") return { mode: "desligado", reason: "aluna do fluxo antigo (transição: manter)" };
    invite = true;
  }
  return { mode: "persistido", envMode, allowVideoSimulation: false, invite, pending: envMode === "homologacao" ? pending : [] };
}
