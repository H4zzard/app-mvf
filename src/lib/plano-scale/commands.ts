/**
 * Comandos do plano MVF SCALE (Etapa 06): a MESMA regra roda na sessão em memória (desenvolvimento)
 * e no servidor (persistência real). Puro: sem React, sem rede, sem `Date` (a hora chega de fora;
 * no servidor é SEMPRE a hora do servidor, nunca a do navegador).
 *
 * - `parseCommand` / `parseDraft` validam o formato de tudo que chega do navegador (entrada não
 *   confiável). Nada de plano vindo do cliente: só a intenção (“concluir a tarefa X”).
 * - `applyCommand` revalida a ação no motor (tarefa existe no plano atual, não está bloqueada,
 *   B28 só pela conferência, produto conhecido…).
 */
import { QUESTIONS, ALL_FIELDS, type FieldId, type TriagemAnswers } from "../triagem/questions.ts";
import { EMPTY_ACCOUNT_SETUP, HANDLE_MAX, type AccountSetupState, type Declaration, type Review } from "../triagem/account-setup.ts";
import { buildFlow, initialFirstAccessState, type FirstAccessState, type FlowStepId, type VideoStatus } from "../triagem/flow.ts";
import { buildSubmission } from "../triagem/contract.ts";
import { sanitizeTriagemDraft } from "../triagem/rules.ts";
import { PRIVACY_NOTICE } from "../../config/primeiro-acesso.ts";
import { buildScalePlan } from "./engine.ts";
import { applyProgress, concludeMany, type ProgressAction } from "./progress.ts";
import { reviewTaskIds, REVIEW_PARTS, type ReviewPart } from "./profile-kit.ts";
import { confirmProtection, guardProgressAction, isDiagnosisId } from "./protecao-ajuste.ts";
import { workspaceOf, type ScaleRecord } from "./storage.ts";
import { reduceWorkspace, type WorkspaceAction } from "./workspace.ts";
import type { ScalePlan } from "./types.ts";

/* ------------------------------------------------------------------ */
/* Comandos                                                             */
/* ------------------------------------------------------------------ */

type NoAt<T> = T extends unknown ? Omit<T, "at"> : never;

export type ScaleCommand =
  | { type: "progress"; action: NoAt<ProgressAction> }
  | { type: "protection" }
  | { type: "review"; part: ReviewPart }
  | { type: "workspace"; action: NoAt<WorkspaceAction> };

export type CommandResult =
  | { ok: true; record: ScaleRecord; changed: boolean; analysisId?: string }
  | { ok: false; reason: string };

export const planOfRecord = (record: ScaleRecord, now: string): ScalePlan => buildScalePlan(record.input, record.progress, { now });

/** Aplica um comando ao registro. `now` = hora do servidor (ou do relógio local na memória). */
export function applyCommand(record: ScaleRecord, cmd: ScaleCommand, now: string, knownProductIds: ReadonlySet<string>): CommandResult {
  const plan = planOfRecord(record, now);
  const withProgress = (r: { ok: true; progress: ScaleRecord["progress"] } | { ok: false; reason: string }): CommandResult => {
    if (!r.ok) return r;
    if (r.progress === record.progress) return { ok: true, record, changed: false };
    return { ok: true, record: { ...record, progress: r.progress, savedAt: now }, changed: true };
  };
  switch (cmd.type) {
    case "progress": {
      const action = { ...cmd.action, at: now } as ProgressAction;
      const guard = guardProgressAction(action);
      if (guard) return { ok: false, reason: guard };
      return withProgress(applyProgress(plan, record.progress, action));
    }
    case "protection":
      return withProgress(confirmProtection(plan, record.progress, workspaceOf(record).protection, now));
    case "review":
      return withProgress(concludeMany(plan, record.progress, reviewTaskIds(cmd.part, record.input.perfil.modo === "ia_100"), now));
    case "workspace": {
      const current = workspaceOf(record);
      const r = reduceWorkspace(current, { ...cmd.action, at: now } as WorkspaceAction, knownProductIds);
      if (!r.ok) return r;
      if (r.workspace === current) return { ok: true, record, changed: false, analysisId: r.analysisId };
      return { ok: true, record: { ...record, workspace: r.workspace, savedAt: now }, changed: true, analysisId: r.analysisId };
    }
  }
}

/* ------------------------------------------------------------------ */
/* Validação de formato (entrada não confiável)                         */
/* ------------------------------------------------------------------ */

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isStr = (v: unknown, max: number): v is string => typeof v === "string" && v.length <= max;
const isBool = (v: unknown): v is boolean => typeof v === "boolean";
const isId = (v: unknown): v is string => typeof v === "string" && /^[a-z0-9-]{1,80}$/.test(v);
const isTaskId = (v: unknown): v is string => typeof v === "string" && /^t-[a-z0-9-]{1,60}$/.test(v);
const numOrNull = (v: unknown, max: number) => v === null || (typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= max);
const yesNoNull = (v: unknown) => v === null || typeof v === "boolean";
const onlyKeys = (o: Record<string, unknown>, keys: readonly string[]) => Object.keys(o).every((k) => keys.includes(k));

function parseAnalysis(v: unknown): boolean {
  if (!isObj(v)) return false;
  const keys = ["name", "productId", "ctrPercent", "conversionPercent", "conversionFrom", "creators", "storeSales", "hasReviews", "affinity", "addedValue", "storeNotes", "linkNotes"];
  if (!onlyKeys(v, keys)) return false;
  const cf = v.conversionFrom;
  return (
    isStr(v.name, 200) &&
    (v.productId === null || isId(v.productId)) &&
    numOrNull(v.ctrPercent, 100) &&
    numOrNull(v.conversionPercent, 100) &&
    (cf === null || (isObj(cf) && onlyKeys(cf, ["purchases", "carts"]) && numOrNull(cf.purchases, 1e9) && numOrNull(cf.carts, 1e9))) &&
    numOrNull(v.creators, 1e9) &&
    numOrNull(v.storeSales, 1e12) &&
    yesNoNull(v.hasReviews) &&
    yesNoNull(v.affinity) &&
    yesNoNull(v.addedValue) &&
    isStr(v.storeNotes, 600) &&
    isStr(v.linkNotes, 600)
  );
}

function parseWorkspaceAction(a: Record<string, unknown>): NoAt<WorkspaceAction> | null {
  const variant = a.variant === "imagem" || a.variant === "ia" ? a.variant : null;
  switch (a.type) {
    case "choose-product": {
      const p = a.pick;
      if (!variant || !isObj(p) || !(a.analysisId === undefined || a.analysisId === null || isId(a.analysisId))) return null;
      if (p.source === "marketplace" && isId(p.productId) && isStr(p.name, 200)) {
        return { type: "choose-product", variant, pick: { source: "marketplace", productId: p.productId, name: p.name }, analysisId: (a.analysisId as string | null | undefined) ?? null };
      }
      if (p.source === "manual" && isStr(p.name, 200)) return { type: "choose-product", variant, pick: { source: "manual", name: p.name }, analysisId: (a.analysisId as string | null | undefined) ?? null };
      return null;
    }
    case "clear-product":
      return variant ? { type: "clear-product", variant } : null;
    case "ai-references":
      return isStr(a.references, 600) && isBool(a.authorizedImagesOnly) ? { type: "ai-references", references: a.references, authorizedImagesOnly: a.authorizedImagesOnly } : null;
    case "save-analysis":
      if (!parseAnalysis(a.analysis) || !(a.replaceId === undefined || isId(a.replaceId))) return null;
      return { type: "save-analysis", analysis: a.analysis as Extract<WorkspaceAction, { type: "save-analysis" }>["analysis"], ...(a.replaceId ? { replaceId: a.replaceId as string } : {}) };
    case "remove-analysis":
      return isId(a.id) ? { type: "remove-analysis", id: a.id } : null;
    case "content-start":
      return a.startWith === null || a.startWith === "falado" || a.startWith === "broll_pov" ? { type: "content-start", startWith: a.startWith } : null;
    case "set-per-day":
      // O valor é conferido contra a tabela do método em `reduceWorkspace`.
      return a.perDay === null || typeof a.perDay === "number" ? ({ type: "set-per-day", perDay: a.perDay } as NoAt<WorkspaceAction>) : null;
    case "protection-check":
      return typeof a.index === "number" && isBool(a.checked) ? { type: "protection-check", index: a.index, checked: a.checked } : null;
    case "protection-sample":
      return a.value === null || a.value === "entendi" || a.value === "nao_se_aplica" ? { type: "protection-sample", value: a.value } : null;
    case "set-diagnosis":
      return a.situation === null || isDiagnosisId(a.situation) ? { type: "set-diagnosis", situation: a.situation } : null;
    case "save-optimization": {
      const n = a.note;
      if (!isObj(n) || !onlyKeys(n, ["product", "video", "result", "keep", "change"])) return null;
      if (!(isStr(n.product, 400) && isStr(n.video, 400) && isStr(n.result, 400) && isStr(n.keep, 400) && isStr(n.change, 400))) return null;
      return { type: "save-optimization", note: { product: n.product, video: n.video, result: n.result, keep: n.keep, change: n.change } };
    }
    case "remove-optimization":
      return isId(a.id) ? { type: "remove-optimization", id: a.id } : null;
    default:
      return null;
  }
}

/** Valida o formato de um comando vindo do navegador. `null` = recusado. */
export function parseCommand(raw: unknown): ScaleCommand | null {
  if (!isObj(raw)) return null;
  switch (raw.type) {
    case "progress": {
      const a = raw.action;
      if (!isObj(a)) return null;
      if (a.type === "marco_mil_seguidores") return { type: "progress", action: { type: "marco_mil_seguidores" } };
      if ((a.type === "concluir" || a.type === "adiar" || a.type === "reabrir") && isTaskId(a.taskId)) return { type: "progress", action: { type: a.type, taskId: a.taskId } };
      return null;
    }
    case "protection":
      return { type: "protection" };
    case "review":
      return (REVIEW_PARTS as readonly unknown[]).includes(raw.part) ? { type: "review", part: raw.part as ReviewPart } : null;
    case "workspace": {
      if (!isObj(raw.action)) return null;
      const action = parseWorkspaceAction(raw.action);
      return action ? { type: "workspace", action } : null;
    }
    default:
      return null;
  }
}

/* ------------------------------------------------------------------ */
/* Rascunho da triagem                                                  */
/* ------------------------------------------------------------------ */

export const DRAFT_LIMITS = { text: 400, items: 12 } as const;

const TEAM_FIELDS = new Set<FieldId>(QUESTIONS.filter((q) => q.usage === "equipe").map((q) => q.id));
const KNOWN_FIELDS = new Set<FieldId>(ALL_FIELDS.map((f) => f.id));

export interface TriageDraft {
  /** Respostas que podem ir ao motor (validação completa só na entrega, por `buildSubmission`). */
  answers: TriagemAnswers;
  /** Perguntas 3–6: gravadas em tabela separada, só para a equipe. */
  team: TriagemAnswers;
  setup: AccountSetupState;
  videos: Record<string, VideoStatus>;
  cursor: FlowStepId;
  /** A aluna marcou o aviso de dados NESTA versão (a hora é do servidor). */
  privacyAccepted: boolean;
}

const DECLARATIONS: readonly Declaration[] = ["pendente", "ja_fiz", "fazer_depois"];
const REVIEWS: readonly Review[] = ["nao_conferido", "esta_certo", "ajustar"];
const VIDEO_STATUS: readonly VideoStatus[] = ["pendente", "assistido", "simulado"];

function parseSetup(v: unknown): AccountSetupState | null {
  if (!isObj(v) || !isObj(v.foto) || !isObj(v.nome_arroba) || !isObj(v.bio) || !isObj(v.fields)) return null;
  const d = (x: unknown) => (DECLARATIONS as readonly unknown[]).includes(x);
  const r = (x: unknown) => (REVIEWS as readonly unknown[]).includes(x);
  const { foto, nome_arroba: na, bio, fields: f } = v;
  if (!(d(foto.declaration) && r(foto.review) && d(na.declaration) && r(na.nameReview) && r(na.handleReview) && d(bio.declaration) && r(bio.review))) return null;
  if (!(isStr(f.profileName, 80) && isStr(f.handle, HANDLE_MAX + 1) && isStr(f.characterName, 80) && isStr(f.bioText, 200))) return null;
  if (!(f.handleOrigin === null || f.handleOrigin === "existente" || f.handleOrigin === "escolhido")) return null;
  if (!(f.bioModelId === null || isId(f.bioModelId))) return null;
  return {
    foto: { declaration: foto.declaration as Declaration, review: foto.review as Review },
    nome_arroba: { declaration: na.declaration as Declaration, nameReview: na.nameReview as Review, handleReview: na.handleReview as Review },
    bio: { declaration: bio.declaration as Declaration, review: bio.review as Review },
    fields: {
      profileName: f.profileName,
      handle: f.handle,
      handleOrigin: f.handleOrigin,
      characterName: f.characterName,
      bioModelId: f.bioModelId,
      bioText: f.bioText,
    },
  };
}

const CURSOR_RE = /^(video_boas_vindas|video_tribo|intro_plano|estrutura_conta|revisao|concluida|pergunta:[a-z0-9_]{1,40})$/;

/**
 * Valida e separa o rascunho vindo do navegador. Só campos conhecidos; textos e listas com limite;
 * perguntas da equipe vão para `team`. Não decide aplicabilidade (isso é da entrega).
 */
export function parseDraft(raw: unknown): TriageDraft | null {
  if (!isObj(raw) || !isObj(raw.answers) || !isObj(raw.videos)) return null;
  const answers: TriagemAnswers = {};
  const team: TriagemAnswers = {};
  for (const [k, v] of Object.entries(raw.answers)) {
    if (!KNOWN_FIELDS.has(k as FieldId)) return null;
    let value: string | string[];
    if (typeof v === "string" && v.length <= DRAFT_LIMITS.text) value = v;
    else if (Array.isArray(v) && v.length <= DRAFT_LIMITS.items && v.every((x) => isStr(x, 80))) value = [...(v as string[])];
    else return null;
    (TEAM_FIELDS.has(k as FieldId) ? team : answers)[k as FieldId] = value;
  }
  const setup = raw.setup === undefined ? EMPTY_ACCOUNT_SETUP : parseSetup(raw.setup);
  if (!setup) return null;
  const videos: Record<string, VideoStatus> = {};
  for (const [k, v] of Object.entries(raw.videos)) {
    if (!/^[a-z_]{1,30}$/.test(k) || !(VIDEO_STATUS as readonly unknown[]).includes(v)) return null;
    videos[k] = v as VideoStatus;
  }
  const cursor = typeof raw.cursor === "string" && CURSOR_RE.test(raw.cursor) ? (raw.cursor as FlowStepId) : null;
  if (!cursor) return null;
  return { answers, team, setup, videos, cursor, privacyAccepted: raw.privacyAccepted === true };
}

/** Junta respostas e dados da equipe (só no servidor, para validar a entrega completa). */
export const mergeTeam = (d: Pick<TriageDraft, "answers" | "team">): TriagemAnswers => ({ ...d.answers, ...d.team });

/* ------------------------------------------------------------------ */
/* Ida e volta do rascunho (navegador ⇄ servidor)                        */
/* ------------------------------------------------------------------ */

/** O que o navegador envia para autosalvar (formato validado de novo por `parseDraft`). */
export function draftPayload(state: FirstAccessState): Record<string, unknown> {
  return {
    answers: state.answers,
    setup: state.setup,
    videos: state.videos,
    cursor: state.cursor === "concluida" ? "revisao" : state.cursor,
    privacyAccepted: state.consent?.noticeVersion === PRIVACY_NOTICE.version,
  };
}

export interface StoredTriageView {
  status: "draft" | "completed";
  answers: TriagemAnswers;
  team: TriagemAnswers | null;
  setup: AccountSetupState | null;
  videos: Record<string, VideoStatus>;
  cursor: FlowStepId;
  privacyVersion: string | null;
  privacyAckAt: string | null;
  updatedAt: string;
}

/**
 * Reconstrói o estado da tela a partir do que está gravado (retomada em outro aparelho).
 * Triagem entregue volta como concluída (com a entrega recalculada pelas MESMAS regras);
 * aviso de outra versão não vale como aceito (precisa marcar de novo).
 */
export function restoreFirstAccess(t: StoredTriageView): FirstAccessState {
  const base = initialFirstAccessState();
  // Compatibilidade entre versões da triagem (D178): só ficam respostas de perguntas que ainda existem,
  // com opção ainda válida. Pergunta removida não bloqueia; alternativa que mudou volta a ser pedida.
  const answers = sanitizeTriagemDraft({ ...t.answers, ...(t.team ?? {}) });
  const setup = t.setup ?? EMPTY_ACCOUNT_SETUP;
  const consent = t.privacyAckAt && t.privacyVersion === PRIVACY_NOTICE.version ? { noticeVersion: t.privacyVersion, acceptedAt: t.privacyAckAt } : null;
  const videos = { ...base.videos };
  for (const k of Object.keys(videos) as (keyof typeof videos)[]) {
    const v = t.videos[k];
    if (v === "assistido" || v === "simulado") videos[k] = v;
  }
  const state: FirstAccessState = { ...base, answers, setup, consent, videos, cursor: t.cursor };
  if (t.status === "completed" && consent) {
    const sub = buildSubmission(answers, setup);
    if (sub.ok) return { ...state, status: "triagem_concluida_dev", cursor: "concluida", submission: { ...sub.submission, submittedAt: t.updatedAt } };
  }
  // Cursor que não existe mais no fluxo (respostas mudaram): volta para a revisão.
  return buildFlow(answers).includes(state.cursor) ? state : { ...state, cursor: "revisao" };
}
