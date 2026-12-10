/**
 * Gestão REAL (Etapa 06, Marco 06.4): validação de parâmetros e projeções para as telas da equipe.
 * Puro (imports relativos `.ts`). O que sai daqui é o que a tela mostra: nada de metadado técnico
 * (provedor, modelo, tokens), nada de dados da equipe sem a permissão própria.
 */
import { buildScalePlan } from "../plano-scale/engine.ts";
import { progressPercent } from "../plano-scale/home.ts";
import type { TriagemPlanInput } from "../triagem/contract.ts";
import type { ScaleProgress } from "../plano-scale/types.ts";

export const STUDENTS_PAGE_SIZE = 20;
export const SEARCH_MAX = 80;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** Filtros da lista (D182). “Compradoras” = direito vindo da Kiwify; acesso manual nunca conta como venda. */
export const ACCOUNT_FILTERS = [
  { id: "todas", label: "Todas" },
  { id: "compradoras", label: "Compradoras" },
  { id: "manual", label: "Acesso manual" },
  { id: "equipe", label: "Equipe" },
  { id: "teste", label: "Contas de teste" },
  { id: "inativas", label: "Inativas" },
] as const;
export type AccountFilter = (typeof ACCOUNT_FILTERS)[number]["id"];
const FILTER_IDS = new Set<string>(ACCOUNT_FILTERS.map((f) => f.id));

/** `?q=&filtro=&pagina=` → busca limpa (sem controle, até 80), filtro conhecido e página ≥ 1 (até 500). */
export function parseListParams(sp: Record<string, string | string[] | undefined>): { search: string; filter: AccountFilter; page: number; offset: number } {
  const q = (first(sp.q) ?? "").replace(/[\u0000-\u001F\u007F]/g, " ").trim().slice(0, SEARCH_MAX);
  const f = first(sp.filtro) ?? "todas";
  const n = Number.parseInt(first(sp.pagina) ?? "1", 10);
  const page = Number.isFinite(n) && n >= 1 && n <= 500 ? n : 1;
  return { search: q, filter: FILTER_IDS.has(f) ? (f as AccountFilter) : "todas", page, offset: (page - 1) * STUDENTS_PAGE_SIZE };
}

export const isUuid = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);

export interface StudentRow {
  userId: string;
  name: string;
  email: string;
  hasAccess: boolean;
  triage: "rascunho" | "entregue" | "sem triagem";
  hasPlan: boolean;
  methodologyVersion: string | null;
  updatedAt: string | null;
  cohort: boolean;
  access: AccountAccess;
}

export type StaffRole = "admin" | "expert" | "support" | "moderator" | "partner";
export const ROLE_LABELS: Record<StaffRole, string> = { admin: "Admin", expert: "Expert", support: "Suporte", moderator: "Moderação", partner: "Parceria" };

/** Como a conta chegou e em que situação está (lido do banco; o banco é a fonte da regra). */
export interface AccountAccess {
  kiwify: boolean;
  manual: boolean;
  state: "ativo" | "revogado" | "sem_acesso";
  roles: StaffRole[];
  testLabel: string | null;
  rollout: boolean;
}

const obj = (v: unknown): Record<string, unknown> => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const str = (v: unknown) => (typeof v === "string" ? v : null);

export function toAccess(raw: unknown, fallback: { hasAccess: boolean; rollout: boolean } = { hasAccess: false, rollout: false }): AccountAccess {
  const a = obj(raw);
  const roles = (Array.isArray(a.roles) ? a.roles : []).filter((r): r is StaffRole => typeof r === "string" && r in ROLE_LABELS);
  const state = a.state === "ativo" || a.state === "revogado" || a.state === "sem_acesso" ? a.state : fallback.hasAccess ? "ativo" : "sem_acesso";
  return {
    kiwify: a.kiwify === true,
    manual: a.manual === true,
    state,
    roles: [...new Set(roles)],
    testLabel: str(a.test_label),
    rollout: typeof a.rollout === "boolean" ? a.rollout : fallback.rollout,
  };
}

/** Rótulo curto da origem do acesso (a conta pode ter mais de uma). */
export function accessOrigins(a: AccountAccess): string[] {
  const out: string[] = [];
  if (a.kiwify) out.push("Compra Kiwify");
  if (a.manual) out.push("Acesso manual");
  if (!a.kiwify && !a.manual && a.roles.length) out.push("Equipe");
  return out;
}

export const ACCESS_STATE_LABEL: Record<AccountAccess["state"], string> = { ativo: "Acesso ativo", revogado: "Acesso revogado", sem_acesso: "Sem acesso ativo" };

export function toStudentRows(raw: unknown): StudentRow[] {
  return (Array.isArray(raw) ? raw : []).map((r) => {
    const o = obj(r);
    return {
      userId: String(o.user_id ?? ""),
      name: str(o.display_name) ?? "(sem nome)",
      email: str(o.email) ?? "",
      hasAccess: o.has_access === true,
      triage: o.triage_status === "completed" ? "entregue" : o.triage_status === "draft" ? "rascunho" : "sem triagem",
      hasPlan: typeof o.record_revision === "number",
      methodologyVersion: str(o.methodology_version),
      updatedAt: str(o.updated_at),
      cohort: o.rollout === true,
      access: toAccess(o.access, { hasAccess: o.has_access === true, rollout: o.rollout === true }),
    };
  });
}

export interface StudentDetail {
  name: string;
  email: string;
  hasAccess: boolean;
  access: AccountAccess;
  triage: { status: "rascunho" | "entregue"; answers: Record<string, unknown>; privacyVersion: string | null; privacyAckAt: string | null; updatedAt: string | null } | null;
  /** Só com `students:sensitive` (e o banco confere de novo). */
  team: Record<string, unknown> | null;
  plan: {
    revision: number;
    journeyId: string;
    methodologyVersion: string;
    engineVersion: string;
    percent: number;
    done: number;
    total: number;
    next: string | null;
    stale: boolean;
    updatedAt: string | null;
  } | null;
  history: { revision: number; journeyId: string; methodologyVersion: string; createdAt: string }[];
}

/**
 * Projeta o detalhe. O plano é RECALCULADO pelo motor a partir das entradas gravadas (a mesma regra
 * que a aluna vê). `stale` = gravado com outra versão da metodologia (replanejar decide).
 */
export function toStudentDetail(raw: unknown, now: string, currentMethodology: string): StudentDetail | null {
  const d = obj(raw);
  const p = obj(d.profile);
  if (!d.profile) return null;
  const t = d.triage ? obj(d.triage) : null;
  const r = d.record ? obj(d.record) : null;
  let plan: StudentDetail["plan"] = null;
  if (r) {
    try {
      const built = buildScalePlan(obj(r.plan_input) as unknown as TriagemPlanInput, obj(r.progress) as unknown as ScaleProgress, { now });
      plan = {
        revision: Number(r.revision),
        journeyId: String(r.journey_id),
        methodologyVersion: String(r.methodology_version),
        engineVersion: String(r.engine_version),
        percent: progressPercent(built),
        done: built.progress.done,
        total: built.progress.total,
        next: built.nextAction.kind === "tarefa" ? (built.tasks[built.nextAction.taskId]?.text ?? null) : null,
        stale: String(r.methodology_version) !== currentMethodology,
        updatedAt: str(r.updated_at),
      };
    } catch {
      plan = null;
    }
  }
  return {
    name: str(p.display_name) ?? "(sem nome)",
    email: str(p.email) ?? "",
    hasAccess: p.has_access === true,
    access: toAccess(d.access, { hasAccess: p.has_access === true, rollout: false }),
    triage: t
      ? {
          status: t.status === "completed" ? "entregue" : "rascunho",
          answers: obj(t.answers),
          privacyVersion: str(t.privacy_version),
          privacyAckAt: str(t.privacy_ack_at),
          updatedAt: str(t.updated_at),
        }
      : null,
    team: d.team ? obj(d.team) : null,
    plan,
    history: (Array.isArray(d.history) ? d.history : []).map((h) => {
      const o = obj(h);
      return { revision: Number(o.revision), journeyId: String(o.journey_id), methodologyVersion: String(o.methodology_version), createdAt: String(o.created_at) };
    }),
  };
}

/* ------------------------------ Nina ------------------------------ */

export interface StaffMessage {
  author: "Aluna" | "Nina" | "Sistema";
  text: string;
  at: string;
}

/** Só autor, texto e hora. Provedor, modelo, tokens, fontes e botões internos nunca saem daqui. */
export function toStaffMessages(raw: unknown): StaffMessage[] {
  return (Array.isArray(raw) ? raw : []).map((m) => {
    const o = obj(m);
    const role = o.sender ?? o.role;
    return {
      author: role === "student" || role === "user" ? "Aluna" : role === "assistant" ? "Nina" : "Sistema",
      text: typeof o.content === "string" ? o.content : "",
      at: String(o.created_at ?? ""),
    };
  });
}

export interface StaffConversationRow {
  id: string;
  status: string;
  category: string | null;
  handoff: boolean;
  startedAt: string;
  closedAt: string | null;
  messages: number;
}

export function toConversationRows(raw: unknown): StaffConversationRow[] {
  return (Array.isArray(raw) ? raw : []).map((r) => {
    const o = obj(r);
    return {
      id: String(o.id ?? ""),
      status: String(o.status ?? ""),
      category: str(o.category),
      handoff: Boolean(o.handoff_requested_at),
      startedAt: String(o.started_at ?? ""),
      closedAt: str(o.closed_at),
      messages: Number(o.message_count ?? 0),
    };
  });
}

/* ---------------- Reinício da triagem de contas de teste (D178) ---------------- */

export interface ResetPreview {
  isTestAccount: boolean;
  testLabel: string | null;
  triageStatus: "draft" | "completed" | null;
  triageAnswered: number;
  triageRevision: number;
  privacyVersion: string | null;
  hasTeamAnswers: boolean;
  hasRecord: boolean;
  recordRevision: number;
  historyCount: number;
  hasOldPlan: boolean;
  archives: number;
}

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : Number(v ?? 0) || 0);

export function toResetPreview(raw: unknown): ResetPreview | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  return {
    isTestAccount: r.is_test_account === true,
    testLabel: typeof r.test_label === "string" ? r.test_label : null,
    triageStatus: r.triage_status === "completed" ? "completed" : r.triage_status === "draft" ? "draft" : null,
    triageAnswered: num(r.triage_answered),
    triageRevision: num(r.triage_revision),
    privacyVersion: typeof r.privacy_version === "string" ? r.privacy_version : null,
    hasTeamAnswers: r.has_team_answers === true,
    hasRecord: r.has_record === true,
    recordRevision: num(r.record_revision),
    historyCount: num(r.history_count),
    hasOldPlan: r.has_old_plan === true,
    archives: num(r.archives),
  };
}

/** O que o reinício faz e o que preserva (texto da tela; o banco é a fonte da regra). */
export const RESET_RESTARTS = [
  "Respostas da triagem e da estruturação do perfil",
  "Vídeos do primeiro acesso (voltam a pendentes)",
  "Ciência do aviso de dados (será pedida de novo)",
  "Perguntas 3 a 6 desta conta",
  "Plano de ação SCALE, progresso e anotações do plano",
] as const;

export const RESET_PRESERVES = [
  "Conta de login, matrícula e compra",
  "Papéis e grupo de ativação",
  "Plano anterior (questionário antigo) e o progresso dele",
  "Histórico de planos SCALE e a cópia arquivada desta jornada",
  "Conversas com a Nina e as demais funcionalidades",
  "Dados de todas as outras alunas",
] as const;

export const RESET_REASON_MIN = 3;
export const RESET_REASON_MAX = 200;
