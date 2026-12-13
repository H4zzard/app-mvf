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

/** De onde veio o nome mostrado na Gestão (D190). Nunca do e-mail; a compra não guarda nome. */
export type NameSource = "jornada" | "triagem" | "perfil" | "questionario" | "conta";
export const NAME_SOURCE_LABEL: Record<NameSource, string> = {
  jornada: "informado no quiz da jornada",
  triagem: "informado na triagem SCALE",
  perfil: "do perfil",
  questionario: "informado no questionário anterior",
  conta: "do cadastro da conta",
};
/** Conta sem nome informado em nenhuma fonte: a tela mostra o e-mail + este aviso (nunca inventa a partir do e-mail). */
export const NAME_PENDING = "nome ainda não informado";
const nameSourceOf = (v: unknown): NameSource | null => (typeof v === "string" && v in NAME_SOURCE_LABEL ? (v as NameSource) : null);
/** Nome vindo do banco: texto aparado, sem vazio. */
export const cleanName = (v: unknown): string | null => {
  if (typeof v !== "string") return null;
  const t = v.replace(/\s+/g, " ").trim().slice(0, 80);
  return t ? t : null;
};

export interface StudentRow {
  userId: string;
  /** `null` = nenhum nome informado (mostrar e-mail + `NAME_PENDING`). */
  name: string | null;
  nameSource: NameSource | null;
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
      name: cleanName(o.display_name),
      nameSource: cleanName(o.display_name) ? nameSourceOf(o.name_source) : null,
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
  name: string | null;
  nameSource: NameSource | null;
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
    name: cleanName(p.display_name),
    nameSource: cleanName(p.display_name) ? nameSourceOf(p.name_source) : null,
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

/* ---------------- Reinício da jornada da Dani (D190) ---------------- */

export interface DaniResetPreview {
  /** 2 = banco com a D196 (reinício para qualquer conta + modo de teste); 1 = só D190 (exige jornada existente). */
  schema: 1 | 2;
  exists: boolean;
  revision: number;
  resets: number;
  answers: number;
  plan: boolean;
  videos: number;
  presentation: boolean;
  done: number;
  team: boolean;
  archives: number;
  updatedAt: string | null;
  /** Fluxo antigo: questionário concluído e plano anterior ativo (só leitura; uma CÓPIA vai para o arquivo). */
  legacy: { onboarding: boolean; plan: boolean };
  /** Modo de teste da jornada desta conta (D196). */
  testAccess: { enabled: boolean; updatedAt: string | null };
}

/** Pode reiniciar? Com a D196, sempre (qualquer conta). No banco antigo, só se a jornada da Dani já existe. */
export const canResetQuiz = (p: Pick<DaniResetPreview, "schema" | "exists">) => p.schema >= 2 || p.exists;

export function toDaniResetPreview(raw: unknown): DaniResetPreview | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const schema: 1 | 2 = r.schema === 2 ? 2 : 1;
  const lg = r.legacy && typeof r.legacy === "object" ? (r.legacy as Record<string, unknown>) : {};
  const ta = r.test_access && typeof r.test_access === "object" ? (r.test_access as Record<string, unknown>) : {};
  const legacy = { onboarding: lg.onboarding === true, plan: lg.plan === true };
  const testAccess = { enabled: ta.enabled === true, updatedAt: typeof ta.updated_at === "string" ? ta.updated_at : null };
  if (r.exists !== true)
    return { schema, exists: false, revision: 0, resets: 0, answers: 0, plan: false, videos: 0, presentation: false, done: 0, team: false, archives: num(r.archives), updatedAt: null, legacy, testAccess };
  return {
    schema,
    exists: true,
    revision: num(r.revision),
    resets: num(r.resets),
    answers: num(r.answers),
    plan: r.plan === true,
    videos: num(r.videos),
    presentation: r.presentation === true,
    done: num(r.done),
    team: r.team === true,
    archives: num(r.archives),
    updatedAt: typeof r.updated_at === "string" ? r.updated_at : null,
    legacy,
    testAccess,
  };
}

export const DANI_RESET_RESTARTS = [
  "Respostas do quiz da jornada (inclusive as respostas para a equipe) e a pergunta em que ela parou",
  "Plano montado, “Mudei de fase”, próximo passo e estado da montagem do plano",
  "Vídeos de boas-vindas e apresentação (inclusive pulos do modo de teste)",
  "Progresso do mapa (“Já fiz”, “Fazer depois”, “Cheguei a 1.000”) e ferramentas dos cards",
  "No próximo acesso em que a jornada estiver liberada para a conta, ela começa pelo quiz oficial (o plano anterior deixa de ser a porta de entrada)",
] as const;

export const DANI_RESET_PRESERVES = [
  "Tudo o que foi reiniciado fica arquivado (com data, responsável e motivo)",
  "Acesso, compra e papéis da conta",
  "Questionário e plano anteriores: uma cópia vai para o arquivo e os originais não são apagados (enquanto a jornada nova não estiver liberada para a conta, ela continua usando o plano anterior)",
  "Triagem e plano MVF SCALE, progresso das aulas, aulas concluídas e favoritos",
  "Conversas com a Nina, roteiros, jornadas arquivadas e histórico de auditoria",
] as const;
