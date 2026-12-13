import "server-only";
/**
 * Operações da EQUIPE sobre o conteúdo (D192). SÓ NO SERVIDOR. Três barreiras em toda operação:
 * (1) Gestão real ligada, (2) `can()` com o papel lido do banco, (3) a função SQL confere o papel de novo com a
 * SESSÃO da pessoa e registra em admin_audit_log. Nunca service role (o banco precisa saber QUEM fez).
 * Publicar valida com os mesmos validadores do app; recusado → “erro de publicação” gravado e visível.
 */
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { gestaoViewer, type GestaoError } from "@/lib/admin/gestao-server";
import { can, type Permission } from "@/lib/auth/permissions";
import { officialCatalogFile } from "@/lib/catalog";
import { officialProductsFile } from "@/lib/products";
import { baseMediaAssetIds } from "@/lib/aulas-r2/server";
import { effectiveCatalogFile, effectiveProducts } from "./effective.ts";
import { overlayFromRows, toContentRow, toContentRows, toHistory, toQueue, type ContentKind, type ContentRow, type HistoryEntry, type QueueRow } from "./kinds.ts";
import { isSeedable, seedItems } from "./seed.ts";
import { validateContent, type ValidateContext } from "./validate.ts";
import type { UserRole } from "@/types";
import { CARD_IDS } from "@/lib/jornada-dani/motor";
import { cardStepsIndex } from "@/lib/jornada-dani/cards-data";

export type ContentError = GestaoError | "conflito" | "invalido" | "nada" | "banco_desatualizado";
export type Result<T> = { ok: true; value: T } | { ok: false; error: ContentError; errors?: string[] };

const isMissingFunction = (e: { code?: string; message?: string }) => e.code === "PGRST202" || e.code === "42883" || /Could not find the function/i.test(e.message ?? "");

function mapError(e: { code?: string; message?: string }): ContentError {
  const msg = e.message ?? "";
  if (isMissingFunction(e)) return "banco_desatualizado";
  if (e.code === "42501") return "sem_permissao";
  if (e.code === "40001" || /revision_conflict/.test(msg)) return "conflito";
  if (e.code === "P0002") return "nao_encontrado";
  if (/nothing_to|not_published/.test(msg)) return "nada";
  if (e.code === "22023") return "invalido";
  return "falha";
}

/** Permissão do app para cada operação (o banco confere de novo). */
const NEED: Record<"read" | "edit" | "publish", Permission> = { read: "content:edit", edit: "content:edit", publish: "content:publish" };

async function authorize(op: keyof typeof NEED): Promise<{ ok: true; roles: UserRole[] } | { ok: false; error: ContentError }> {
  const a = await gestaoViewer(NEED[op]);
  return a.ok ? { ok: true, roles: a.roles as UserRole[] } : a;
}

export async function contentRoles(): Promise<{ canEdit: boolean; canPublish: boolean }> {
  const a = await gestaoViewer("admin:access");
  if (!a.ok) return { canEdit: false, canPublish: false };
  return { canEdit: can(a.roles as UserRole[], "content:edit"), canPublish: can(a.roles as UserRole[], "content:publish") };
}

export async function listContent(kind: ContentKind): Promise<Result<ContentRow[]>> {
  const a = await authorize("read");
  if (!a.ok) return a;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("gestao_content_list", { p_kind: kind });
  // Tipo válido no app mas recusado pelo banco (22023) = migration do tipo ainda não aplicada.
  if (error) return { ok: false, error: error.code === "22023" ? "banco_desatualizado" : mapError(error) };
  return { ok: true, value: toContentRows(data) };
}

export async function contentHistory(kind: ContentKind, id: string): Promise<Result<HistoryEntry[]>> {
  const a = await authorize("read");
  if (!a.ok) return a;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("gestao_content_history", { p_kind: kind, p_id: id });
  if (error) return { ok: false, error: mapError(error) };
  return { ok: true, value: toHistory(data) };
}

export async function contentQueue(): Promise<Result<QueueRow[]>> {
  const a = await authorize("read");
  if (!a.ok) return a;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("gestao_content_queue");
  if (error) return { ok: false, error: mapError(error) };
  return { ok: true, value: toQueue(data) };
}

/** Contexto de validação a partir do que está no banco (publicado) + base do repositório. */
export async function validationContext(): Promise<ValidateContext> {
  const supabase = await createSupabaseServerClient();
  const read = async (kind: ContentKind) => {
    const { data, error } = await supabase.rpc("gestao_content_list", { p_kind: kind });
    return error ? null : overlayFromRows(toContentRows(data));
  };
  const [modules, lessons, media, products] = await Promise.all([read("modulo"), read("aula"), read("midia"), read("produto")]);
  const catalog = effectiveCatalogFile(officialCatalogFile, modules, lessons).file;
  const assets = new Set([...baseMediaAssetIds().filter((id) => !media?.hidden.includes(id)), ...(media?.items.map((i) => i.id) ?? [])]);
  const official = new Set(effectiveProducts(officialProductsFile.products, products).filter((p) => p.origin === "oficial").map((p) => p.id));
  return {
    catalogFile: catalog,
    hasAsset: (id) => assets.has(id),
    isOfficialProduct: (id) => official.has(id),
    cards: { cardIds: CARD_IDS, cardSteps: cardStepsIndex },
  };
}

export async function saveDraft(kind: ContentKind, id: string, data: unknown, expectedRevision: number): Promise<Result<{ row: ContentRow; pending: string[] }>> {
  const a = await authorize("edit");
  if (!a.ok) return a;
  if (!Number.isInteger(expectedRevision) || expectedRevision < 0) return { ok: false, error: "invalido" };
  const ctx = await validationContext();
  const v = validateContent(kind, id, data, ctx, false);
  // Rascunho salva com pendências; só ID/forma inválidos impedem.
  if (!v.ok && (v.errors.some((e) => /^ID|não pode mudar|Conteúdo inválido/.test(e)))) return { ok: false, error: "invalido", errors: v.errors };
  const body = { ...(data as Record<string, unknown>), id };
  if (JSON.stringify(body).length > 100_000) return { ok: false, error: "invalido", errors: ["Conteúdo grande demais."] };
  const supabase = await createSupabaseServerClient();
  const { data: row, error } = await supabase.rpc("gestao_content_save_draft", { p_kind: kind, p_id: id, p_data: body, p_expected_revision: expectedRevision });
  if (error) return { ok: false, error: mapError(error) };
  const parsed = toContentRow(row);
  if (!parsed) return { ok: false, error: "falha" };
  return { ok: true, value: { row: parsed, pending: v.ok ? [] : v.errors } };
}

export async function publishItem(kind: ContentKind, id: string, expectedRevision: number, note: string): Promise<Result<ContentRow>> {
  const a = await authorize("publish");
  if (!a.ok) return a;
  if (note.length > 2000) return { ok: false, error: "invalido" };
  const list = await listContent(kind);
  if (!list.ok) return list;
  const row = list.value.find((r) => r.id === id);
  if (!row) return { ok: false, error: "nao_encontrado" };
  if (row.revision !== expectedRevision) return { ok: false, error: "conflito" };
  const candidate = row.draft ?? (row.state === "despublicado" ? row.published : null);
  if (!candidate) return { ok: false, error: "nada" };
  const v = validateContent(kind, id, candidate, await validationContext(), true);
  const supabase = await createSupabaseServerClient();
  if (!v.ok) {
    await supabase.rpc("gestao_content_publish_error", { p_kind: kind, p_id: id, p_message: v.errors.slice(0, 12).join(" · ").slice(0, 2000) });
    return { ok: false, error: "invalido", errors: v.errors };
  }
  let revision = expectedRevision;
  // A publicação grava o dado NORMALIZADO (ex.: produto aprovado): salva antes, com a mesma revisão otimista.
  if (JSON.stringify(v.data) !== JSON.stringify(candidate)) {
    const s = await supabase.rpc("gestao_content_save_draft", { p_kind: kind, p_id: id, p_data: v.data, p_expected_revision: revision });
    if (s.error) return { ok: false, error: mapError(s.error) };
    revision += 1;
  }
  const { data, error } = await supabase.rpc("gestao_content_publish", { p_kind: kind, p_id: id, p_expected_revision: revision, p_note: note.trim() });
  if (error) return { ok: false, error: mapError(error) };
  const parsed = toContentRow(data);
  return parsed ? { ok: true, value: parsed } : { ok: false, error: "falha" };
}

export async function unpublishItem(kind: ContentKind, id: string, expectedRevision: number, note: string): Promise<Result<ContentRow>> {
  const a = await authorize("publish");
  if (!a.ok) return a;
  if (note.trim().length < 3 || note.length > 2000) return { ok: false, error: "invalido", errors: ["Informe o motivo (3 a 2000 caracteres)."] };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("gestao_content_unpublish", { p_kind: kind, p_id: id, p_expected_revision: expectedRevision, p_note: note.trim() });
  if (error) return { ok: false, error: mapError(error) };
  const parsed = toContentRow(data);
  return parsed ? { ok: true, value: parsed } : { ok: false, error: "falha" };
}

export async function discardDraft(kind: ContentKind, id: string, expectedRevision: number): Promise<Result<null>> {
  const a = await authorize("edit");
  if (!a.ok) return a;
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("gestao_content_discard_draft", { p_kind: kind, p_id: id, p_expected_revision: expectedRevision });
  return error ? { ok: false, error: mapError(error) } : { ok: true, value: null };
}

export async function restoreVersion(kind: ContentKind, id: string, versionId: number, expectedRevision: number): Promise<Result<ContentRow>> {
  const a = await authorize("edit");
  if (!a.ok) return a;
  if (!Number.isSafeInteger(versionId) || versionId < 1) return { ok: false, error: "invalido" };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("gestao_content_restore", { p_kind: kind, p_id: id, p_version_id: versionId, p_expected_revision: expectedRevision });
  if (error) return { ok: false, error: mapError(error) };
  const parsed = toContentRow(data);
  return parsed ? { ok: true, value: parsed } : { ok: false, error: "falha" };
}

/** Importa a base do repositório (só itens que ainda não existem; nunca sobrescreve). */
export async function seedKind(kind: ContentKind): Promise<Result<{ inserted: number; kept: number }>> {
  const a = await authorize("publish");
  if (!a.ok) return a;
  if (!isSeedable(kind)) return { ok: false, error: "invalido" };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("gestao_content_seed", { p_kind: kind, p_items: seedItems(kind) });
  if (error) return { ok: false, error: mapError(error) };
  const d = data as { inserted?: number; kept?: number } | null;
  return { ok: true, value: { inserted: Number(d?.inserted ?? 0), kept: Number(d?.kept ?? 0) } };
}

/* ------------------------------ Visão geral e auditoria ------------------------------ */

export interface OverviewNumbers {
  students: { authorized: number; kiwify: number; manual: number; active: number; inactive: number; team: number; test: number };
  scale: { triageStarted: number; triageCompleted: number; plans: number };
  dani: { started: number; plans: number };
  nina: { total: number; open: number; last7: number };
  content: Record<string, { publicado: number; rascunho: number; despublicado: number; pendente: number; erro: number }>;
  recent: { id: number; kind: string; item: string; action: string; version: number; createdAt: string }[];
}

const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : Number(v ?? 0) || 0);

export function toOverview(raw: unknown): OverviewNumbers | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, Record<string, unknown>> & { recent?: unknown };
  const s = r.students ?? {};
  return {
    students: { authorized: n(s.authorized), kiwify: n(s.kiwify), manual: n(s.manual), active: n(s.active), inactive: n(s.inactive), team: n(s.team), test: n(s.test) },
    scale: { triageStarted: n(r.scale?.triage_started), triageCompleted: n(r.scale?.triage_completed), plans: n(r.scale?.plans) },
    dani: { started: n(r.dani?.started), plans: n(r.dani?.plans) },
    nina: { total: n(r.nina?.total), open: n(r.nina?.open), last7: n(r.nina?.last7) },
    content: Object.fromEntries(
      Object.entries((r.content ?? {}) as Record<string, Record<string, unknown>>).map(([k, v]) => [k, { publicado: n(v.publicado), rascunho: n(v.rascunho), despublicado: n(v.despublicado), pendente: n(v.pendente), erro: n(v.erro) }]),
    ),
    recent: Array.isArray(r.recent)
      ? (r.recent as Record<string, unknown>[]).map((x) => ({ id: n(x.id), kind: String(x.kind ?? ""), item: String(x.item ?? ""), action: String(x.action ?? ""), version: n(x.version), createdAt: String(x.created_at ?? "") }))
      : [],
  };
}

export async function gestaoOverview(): Promise<Result<OverviewNumbers>> {
  const a = await gestaoViewer("admin:access");
  if (!a.ok) return a;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("gestao_overview");
  if (error) return { ok: false, error: mapError(error) };
  const o = toOverview(data);
  return o ? { ok: true, value: o } : { ok: false, error: "falha" };
}

export interface AuditRow {
  id: number;
  action: string;
  actorEmail: string | null;
  target: string | null;
  details: Record<string, unknown>;
  createdAt: string;
}

export async function auditList(prefix: string, before: number | null): Promise<Result<AuditRow[]>> {
  const a = await gestaoViewer("audit:read");
  if (!a.ok) return a;
  if (!/^[a-z_.]{0,40}$/.test(prefix)) return { ok: false, error: "invalido" };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("gestao_audit_list", { p_prefix: prefix, p_limit: 50, p_before: before });
  if (error) return { ok: false, error: mapError(error) };
  const rows = Array.isArray(data) ? (data as Record<string, unknown>[]) : [];
  return {
    ok: true,
    value: rows.map((x) => ({
      id: n(x.id),
      action: String(x.action ?? ""),
      actorEmail: typeof x.actor_email === "string" ? x.actor_email : null,
      target: typeof x.target === "string" ? x.target : null,
      details: x.details && typeof x.details === "object" ? (x.details as Record<string, unknown>) : {},
      createdAt: String(x.created_at ?? ""),
    })),
  };
}

/** Linhas de vários tipos de uma vez (para telas com abas e para a visão geral). */
export async function listMany(kinds: ContentKind[]): Promise<Result<Record<string, ContentRow[]>>> {
  const out: Record<string, ContentRow[]> = {};
  for (const k of kinds) {
    const r = await listContent(k);
    if (!r.ok) return r;
    out[k] = r.value;
  }
  return { ok: true, value: out };
}

/** Consumo do Estúdio IA (D193), AGREGADO, lido com a sessão da equipe. null = migration pendente ou sem permissão. */
export interface StudioUsageSummary {
  hoje: number;
  hoje_ok: number;
  hoje_erro: number;
  hoje_recusados: number;
  alunas_hoje: number;
  em_andamento: number;
  ultimos_7_dias: number;
}
export async function studioUsageSummary(): Promise<StudioUsageSummary | null> {
  const a = await gestaoViewer("admin:access");
  if (!a.ok) return null;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("studio_ai_admin_summary");
  if (error || !data || typeof data !== "object") return null;
  const d = data as Record<string, unknown>;
  const n = (k: string) => (typeof d[k] === "number" ? (d[k] as number) : 0);
  return { hoje: n("hoje"), hoje_ok: n("hoje_ok"), hoje_erro: n("hoje_erro"), hoje_recusados: n("hoje_recusados"), alunas_hoje: n("alunas_hoje"), em_andamento: n("em_andamento"), ultimos_7_dias: n("ultimos_7_dias") };
}
