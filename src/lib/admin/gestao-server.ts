import "server-only";
import { getViewer } from "@/lib/auth/viewer";
import { can, type Permission } from "@/lib/auth/permissions";
import { readConfig } from "@/lib/config/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { gestaoRealAllowed } from "./access.ts";
import { STUDENTS_PAGE_SIZE, isUuid, toConversationRows, toStaffMessages, toStudentDetail, toStudentRows, type StudentDetail, type StudentRow } from "./gestao-real.ts";
import { METHODOLOGY_VERSION } from "@/lib/plano-scale/catalog";

/**
 * Gestão REAL (Etapa 06). Três barreiras em toda leitura: (1) modo real ligado, (2) `can()` com o
 * papel lido do banco, (3) a função SQL confere o papel de novo com a SESSÃO da equipe e registra
 * em admin_audit_log. Nunca usa service role aqui (o banco precisa saber QUEM leu).
 */
export type GestaoError = "indisponivel" | "sem_permissao" | "nao_encontrado" | "falha";

export async function gestaoViewer(permission: Permission): Promise<{ ok: true; roles: string[] } | { ok: false; error: GestaoError }> {
  if (!gestaoRealAllowed(readConfig())) return { ok: false, error: "indisponivel" };
  const viewer = await getViewer();
  if (viewer.kind !== "member") return { ok: false, error: "sem_permissao" };
  if (!can(viewer.roles, permission)) return { ok: false, error: "sem_permissao" };
  return { ok: true, roles: viewer.roles };
}

export async function listScaleStudents(search: string, offset: number): Promise<{ ok: true; rows: StudentRow[]; hasMore: boolean } | { ok: false; error: GestaoError }> {
  const auth = await gestaoViewer("students:read");
  if (!auth.ok) return auth;
  const supabase = await createSupabaseServerClient();
  // Um a mais para saber se há próxima página.
  const { data, error } = await supabase.rpc("scale_admin_list", { p_search: search, p_limit: STUDENTS_PAGE_SIZE + 1, p_offset: offset });
  if (error) return { ok: false, error: error.code === "42501" ? "sem_permissao" : "falha" };
  const rows = toStudentRows(data);
  return { ok: true, rows: rows.slice(0, STUDENTS_PAGE_SIZE), hasMore: rows.length > STUDENTS_PAGE_SIZE };
}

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
