import "server-only";
import { getViewer } from "@/lib/auth/viewer";
import { can, type Permission } from "@/lib/auth/permissions";
import { readConfig } from "@/lib/config/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { gestaoRealAllowed } from "./access.ts";
import { RESET_REASON_MAX, RESET_REASON_MIN, STUDENTS_PAGE_SIZE, type AccountFilter, isUuid, toConversationRows, toDaniResetPreview, toResetPreview, toStaffMessages, toStudentDetail, toStudentRows, type DaniResetPreview, type ResetPreview, type StudentDetail, type StudentRow } from "./gestao-real.ts";
import { METHODOLOGY_VERSION } from "@/lib/plano-scale/catalog";
import { journeyFromRow } from "@/lib/jornada-dani/db-store";
import { daniGestaoSummary, type DaniGestaoSummary } from "@/lib/jornada-dani/gestao";

/**
 * Gestão REAL (Etapa 06). Três barreiras em toda leitura: (1) modo real ligado, (2) `can()` com o
 * papel lido do banco, (3) a função SQL confere o papel de novo com a SESSÃO da equipe e registra
 * em admin_audit_log. Nunca usa service role aqui (o banco precisa saber QUEM leu).
 */
export type GestaoError = "indisponivel" | "sem_permissao" | "nao_encontrado" | "falha" | "banco_desatualizado";

export async function gestaoViewer(permission: Permission): Promise<{ ok: true; roles: string[] } | { ok: false; error: GestaoError }> {
  if (!gestaoRealAllowed(readConfig())) return { ok: false, error: "indisponivel" };
  const viewer = await getViewer();
  if (viewer.kind !== "member") return { ok: false, error: "sem_permissao" };
  if (!can(viewer.roles, permission)) return { ok: false, error: "sem_permissao" };
  return { ok: true, roles: viewer.roles };
}

/**
 * Contas autorizadas (D182): compradoras, acesso manual, equipe, contas de teste, grupo e quem já tem
 * jornada SCALE. Busca em toda a base autorizada (no banco, antes da paginação). Sem a migration
 * 20261211120000 a tela avisa (nunca mostra uma lista parcial como se fosse completa).
 */
export async function listScaleStudents(search: string, filter: AccountFilter, offset: number): Promise<{ ok: true; rows: StudentRow[]; hasMore: boolean } | { ok: false; error: GestaoError }> {
  const auth = await gestaoViewer("students:read");
  if (!auth.ok) return auth;
  const supabase = await createSupabaseServerClient();
  // Um a mais para saber se há próxima página.
  const { data, error } = await supabase.rpc("scale_admin_accounts", { p_search: search, p_filter: filter, p_limit: STUDENTS_PAGE_SIZE + 1, p_offset: offset });
  if (error) return { ok: false, error: error.code === "42501" ? "sem_permissao" : isMissingFunction(error) ? "banco_desatualizado" : "falha" };
  const rows = toStudentRows(data);
  return { ok: true, rows: rows.slice(0, STUDENTS_PAGE_SIZE), hasMore: rows.length > STUDENTS_PAGE_SIZE };
}

const isMissingFunction = (e: { code?: string; message?: string }) =>
  e.code === "PGRST202" || e.code === "42883" || /Could not find the function/i.test(e.message ?? "");

export async function getScaleStudent(id: string, includeTeam: boolean): Promise<{ ok: true; detail: StudentDetail; canSensitive: boolean } | { ok: false; error: GestaoError }> {
  const auth = await gestaoViewer("students:read");
  if (!auth.ok) return auth;
  if (!isUuid(id)) return { ok: false, error: "nao_encontrado" };
  const canSensitive = can(auth.roles as never, "students:sensitive");
  if (includeTeam && !canSensitive) return { ok: false, error: "sem_permissao" };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("scale_admin_detail", { p_student: id, p_include_team: includeTeam });
  if (error) return { ok: false, error: error.code === "42501" ? "sem_permissao" : error.code === "P0002" ? "nao_encontrado" : "falha" };
  const detail = toStudentDetail(data, new Date().toISOString(), METHODOLOGY_VERSION);
  return detail ? { ok: true, detail, canSensitive } : { ok: false, error: "nao_encontrado" };
}

/**
 * Jornada da Dani (D189): mesma sessão da equipe e mesmas barreiras de `getScaleStudent`; respostas comerciais
 * (Q3–Q6/Q22) só com `students:sensitive` E pedido explícito. Sem a migration 20261216120000 → `banco_desatualizado`
 * (a tela avisa; nunca mostra “sem jornada” por engano). `summary: null` = conta sem jornada nova.
 */
export async function getDaniStudent(id: string, includeTeam: boolean): Promise<{ ok: true; summary: DaniGestaoSummary | null } | { ok: false; error: GestaoError }> {
  const auth = await gestaoViewer("students:read");
  if (!auth.ok) return auth;
  if (!isUuid(id)) return { ok: false, error: "nao_encontrado" };
  if (includeTeam && !can(auth.roles as never, "students:sensitive")) return { ok: false, error: "sem_permissao" };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("dani_admin_detail", { p_student: id, p_include_team: includeTeam });
  if (error) return { ok: false, error: error.code === "42501" ? "sem_permissao" : error.code === "P0002" ? "nao_encontrado" : isMissingFunction(error) ? "banco_desatualizado" : "falha" };
  return { ok: true, summary: daniGestaoSummary(journeyFromRow(data), includeTeam) };
}

export async function listNinaConversations(filters: { status: string | null; idPrefix: string | null; handoffOnly: boolean }) {
  const auth = await gestaoViewer("support:history");
  if (!auth.ok) return auth;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("support_admin_list", {
    p_status: filters.status,
    p_from: null,
    p_to: null,
    p_id_prefix: filters.idPrefix,
    p_handoff_only: filters.handoffOnly,
    p_limit: 50,
  });
  if (error) return { ok: false as const, error: (error.code === "42501" ? "sem_permissao" : "falha") as GestaoError };
  return { ok: true as const, rows: toConversationRows(data) };
}

export async function getNinaConversation(id: string) {
  const auth = await gestaoViewer("support:history");
  if (!auth.ok) return auth;
  if (!isUuid(id)) return { ok: false as const, error: "nao_encontrado" as GestaoError };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("support_admin_get", { p_conversation: id });
  if (error) return { ok: false as const, error: (error.code === "42501" ? "sem_permissao" : "falha") as GestaoError };
  if (!data) return { ok: false as const, error: "nao_encontrado" as GestaoError };
  const d = data as { conversation?: { status?: string; started_at?: string; closed_at?: string | null }; messages?: unknown };
  return {
    ok: true as const,
    conversation: { status: String(d.conversation?.status ?? ""), startedAt: String(d.conversation?.started_at ?? ""), closedAt: d.conversation?.closed_at ?? null },
    messages: toStaffMessages(d.messages),
  };
}

/* ---------------- Reinício da triagem de contas de teste (D178) ---------------- */

/** Prévia: só admin (`students:reset`); o banco confere o papel de novo e registra a consulta. */
export async function getResetPreview(id: string): Promise<{ ok: true; preview: ResetPreview } | { ok: false; error: GestaoError }> {
  const auth = await gestaoViewer("students:reset");
  if (!auth.ok) return auth;
  if (!isUuid(id)) return { ok: false, error: "nao_encontrado" };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("scale_admin_reset_preview", { p_student: id });
  if (error) return { ok: false, error: error.code === "42501" ? "sem_permissao" : error.code === "P0002" ? "nao_encontrado" : "falha" };
  const preview = toResetPreview(data);
  return preview ? { ok: true, preview } : { ok: false, error: "falha" };
}

export type ResetOutcome =
  | { ok: true; archiveId: number }
  | { ok: false; error: GestaoError | "nao_teste" | "mudou" | "nada" | "invalido" };

/**
 * Reinicia a triagem de UMA conta de teste. Reautoriza no servidor; o banco confere papel, lista de
 * teste, revisões (da prévia) e grava tudo numa transação, com arquivo e auditoria. Sessão da equipe.
 */
export async function resetTestTriage(input: { id: string; triageRevision: number; recordRevision: number; reason: string }): Promise<ResetOutcome> {
  const auth = await gestaoViewer("students:reset");
  if (!auth.ok) return auth;
  const reason = input.reason.trim();
  if (!isUuid(input.id) || !Number.isInteger(input.triageRevision) || !Number.isInteger(input.recordRevision) || input.triageRevision < 0 || input.recordRevision < 0) {
    return { ok: false, error: "invalido" };
  }
  if (reason.length < RESET_REASON_MIN || reason.length > RESET_REASON_MAX) return { ok: false, error: "invalido" };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("scale_admin_reset_triage", {
    p_student: input.id,
    p_expected_triage_revision: input.triageRevision,
    p_expected_record_revision: input.recordRevision,
    p_reason: reason,
  });
  if (error) {
    const msg = error.message ?? "";
    if (/not_test_account/.test(msg)) return { ok: false, error: "nao_teste" };
    if (error.code === "40001" || /revision_conflict/.test(msg)) return { ok: false, error: "mudou" };
    if (/nothing_to_reset/.test(msg)) return { ok: false, error: "nada" };
    if (error.code === "42501") return { ok: false, error: "sem_permissao" };
    return { ok: false, error: "falha" };
  }
  const archiveId = Number((data as { archive_id?: unknown } | null)?.archive_id);
  return Number.isFinite(archiveId) ? { ok: true, archiveId } : { ok: false, error: "falha" };
}

/* ---------------- Reinício da jornada da Dani (D190) ---------------- */

/** Prévia do reinício da jornada da Dani (só admin; banco confere de novo e audita). Função ausente → `banco_desatualizado`. */
export async function getDaniResetPreview(id: string): Promise<{ ok: true; preview: DaniResetPreview } | { ok: false; error: GestaoError }> {
  const auth = await gestaoViewer("students:reset");
  if (!auth.ok) return auth;
  if (!isUuid(id)) return { ok: false, error: "nao_encontrado" };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("dani_admin_reset_preview", { p_student: id });
  if (error) {
    return { ok: false, error: error.code === "42501" ? "sem_permissao" : error.code === "P0002" ? "nao_encontrado" : isMissingFunction(error) ? "banco_desatualizado" : "falha" };
  }
  const preview = toDaniResetPreview(data);
  return preview ? { ok: true, preview } : { ok: false, error: "falha" };
}

export type DaniResetOutcome = { ok: true; archiveId: number } | { ok: false; error: GestaoError | "mudou" | "nada" | "invalido" };

/**
 * Reinicia a jornada da Dani de UMA conta (real ou de teste). Reautoriza no servidor (`students:reset`);
 * o banco confere papel admin e a revisão vista na prévia, arquiva, limpa e audita numa transação.
 */
export async function resetDaniJourney(input: { id: string; revision: number; reason: string }): Promise<DaniResetOutcome> {
  const auth = await gestaoViewer("students:reset");
  if (!auth.ok) return auth;
  const reason = input.reason.trim();
  // Revisão 0 = conta sem jornada da Dani (D196: o reinício cria a jornada vazia e deixa o quiz pendente).
  if (!isUuid(input.id) || !Number.isInteger(input.revision) || input.revision < 0) return { ok: false, error: "invalido" };
  if (reason.length < RESET_REASON_MIN || reason.length > RESET_REASON_MAX) return { ok: false, error: "invalido" };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("dani_admin_reset", { p_student: input.id, p_expected_revision: input.revision, p_reason: reason });
  if (error) {
    const msg = error.message ?? "";
    if (error.code === "40001" || /revision_conflict/.test(msg)) return { ok: false, error: "mudou" };
    if (/nothing_to_reset/.test(msg)) return { ok: false, error: "nada" };
    if (error.code === "42501") return { ok: false, error: "sem_permissao" };
    return { ok: false, error: "falha" };
  }
  const archiveId = Number((data as { archive_id?: unknown } | null)?.archive_id);
  return Number.isFinite(archiveId) ? { ok: true, archiveId } : { ok: false, error: "falha" };
}

export type TestAccessOutcome = { ok: true; enabled: boolean } | { ok: false; error: GestaoError | "invalido" };

/**
 * Modo de teste da jornada da Dani para UMA conta (D196). Só admin (`students:reset`, reconferido no banco por
 * `auth.uid()`), motivo obrigatório, auditado. Função ausente (migration 20261220120000 não aplicada) → `banco_desatualizado`.
 */
export async function setDaniTestAccess(input: { id: string; enabled: boolean; reason: string }): Promise<TestAccessOutcome> {
  const auth = await gestaoViewer("students:reset");
  if (!auth.ok) return auth;
  const reason = input.reason.trim();
  if (!isUuid(input.id) || reason.length < RESET_REASON_MIN || reason.length > RESET_REASON_MAX) return { ok: false, error: "invalido" };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("dani_admin_test_access_set", { p_student: input.id, p_enabled: input.enabled, p_reason: reason });
  if (error) {
    if (error.code === "42501") return { ok: false, error: "sem_permissao" };
    if (error.code === "P0002") return { ok: false, error: "nao_encontrado" };
    return { ok: false, error: isMissingFunction(error) ? "banco_desatualizado" : "falha" };
  }
  return { ok: true, enabled: input.enabled };
}

/**
 * Turma (MVF / SCALE) das contas de uma página da lista (D201), pela compra ativa ou conta manual. Sessão da equipe;
 * o banco confere o papel. Sem a migration 20261222120000, nenhuma turma aparece (nunca chuta).
 */
export async function turmasFor(userIds: string[]): Promise<Record<string, "mvf" | "scale">> {
  const auth = await gestaoViewer("students:read");
  if (!auth.ok || userIds.length === 0) return {};
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("gestao_turmas", { p_users: userIds.filter(isUuid).slice(0, 100) });
  if (error || !data || typeof data !== "object") return {};
  return Object.fromEntries(Object.entries(data as Record<string, unknown>).filter((e): e is [string, "mvf" | "scale"] => e[1] === "mvf" || e[1] === "scale"));
}

/** Quem está na Gestão pode criar conta manual? (botão; a Action reconfere). */
export async function canManageStudents(): Promise<boolean> {
  return (await gestaoViewer("students:manage")).ok;
}
