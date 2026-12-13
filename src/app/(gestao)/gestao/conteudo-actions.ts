"use server";
/**
 * Gestão real de conteúdo (D192): Server Actions. Cada chamada REAUTORIZA no servidor (modo real + papel do banco
 * via `gestaoViewer`) e o banco confere o papel de novo e audita. O navegador manda só tipo, ID, dado e a revisão
 * vista; publicar valida com os validadores do app. Nada de service role.
 */
import { revalidatePath } from "next/cache";
import { isContentKind, KIND_AREA, type ContentKind, type ContentRow, type HistoryEntry } from "@/lib/gestao-conteudo/kinds";
import { contentHistory, discardDraft, publishItem, restoreVersion, saveDraft, seedKind, unpublishItem, type ContentError } from "@/lib/gestao-conteudo/gestao";
import { probeLessonObject } from "@/lib/gestao-conteudo/media-probe";
import { gestaoViewer } from "@/lib/admin/gestao-server";

export type ActionResult<T = null> = { ok: true; value: T; pending?: string[] } | { ok: false; message: string; errors?: string[] };

const MESSAGES: Record<ContentError, string> = {
  indisponivel: "A Gestão real não está ligada neste ambiente.",
  sem_permissao: "O seu papel não permite esta operação.",
  nao_encontrado: "Item não encontrado (pode ter sido descartado). Recarregue a página.",
  falha: "Não conseguimos concluir agora. Nada foi alterado; tente de novo em instantes.",
  banco_desatualizado: "O banco ainda não tem a Gestão de conteúdo (migration 20261218120000 pendente). Nada foi alterado.",
  conflito: "Este item foi alterado por outra pessoa (ou em outra aba) enquanto você editava. Recarregue para ver a versão atual.",
  invalido: "Confira os campos: o conteúdo não passou na validação.",
  nada: "Não há nada para esta operação (sem rascunho ou já fora do ar).",
};

const fail = (error: ContentError, errors?: string[]): ActionResult<never> => ({ ok: false, message: MESSAGES[error] ?? MESSAGES.falha, errors });
const validKey = (kind: unknown, id: unknown): kind is ContentKind => isContentKind(kind) && typeof id === "string" && id.length > 0 && id.length <= 80;

function touch(kind: ContentKind) {
  revalidatePath(KIND_AREA[kind]);
  revalidatePath("/gestao");
  revalidatePath("/gestao/alteracoes");
}

export async function saveDraftAction(kind: unknown, id: unknown, data: unknown, revision: unknown): Promise<ActionResult<ContentRow>> {
  if (!validKey(kind, id) || typeof revision !== "number") return fail("invalido");
  const r = await saveDraft(kind, id as string, data, revision);
  if (!r.ok) return fail(r.error, r.errors);
  touch(kind);
  return { ok: true, value: r.value.row, pending: r.value.pending };
}

export async function publishAction(kind: unknown, id: unknown, revision: unknown, note: unknown): Promise<ActionResult<ContentRow>> {
  if (!validKey(kind, id) || typeof revision !== "number" || typeof note !== "string") return fail("invalido");
  const r = await publishItem(kind, id as string, revision, note);
  if (!r.ok) {
    touch(kind);
    return fail(r.error, r.errors);
  }
  touch(kind);
  return { ok: true, value: r.value };
}

export async function unpublishAction(kind: unknown, id: unknown, revision: unknown, note: unknown): Promise<ActionResult<ContentRow>> {
  if (!validKey(kind, id) || typeof revision !== "number" || typeof note !== "string") return fail("invalido");
  const r = await unpublishItem(kind, id as string, revision, note);
  if (!r.ok) return fail(r.error, r.errors);
  touch(kind);
  return { ok: true, value: r.value };
}

export async function discardAction(kind: unknown, id: unknown, revision: unknown): Promise<ActionResult> {
  if (!validKey(kind, id) || typeof revision !== "number") return fail("invalido");
  const r = await discardDraft(kind, id as string, revision);
  if (!r.ok) return fail(r.error);
  touch(kind);
  return { ok: true, value: null };
}

export async function restoreAction(kind: unknown, id: unknown, versionId: unknown, revision: unknown): Promise<ActionResult<ContentRow>> {
  if (!validKey(kind, id) || typeof versionId !== "number" || typeof revision !== "number") return fail("invalido");
  const r = await restoreVersion(kind, id as string, versionId, revision);
  if (!r.ok) return fail(r.error);
  touch(kind);
  return { ok: true, value: r.value };
}

export async function historyAction(kind: unknown, id: unknown): Promise<ActionResult<HistoryEntry[]>> {
  if (!validKey(kind, id)) return fail("invalido");
  const r = await contentHistory(kind, id as string);
  return r.ok ? { ok: true, value: r.value } : fail(r.error);
}

export async function seedAction(kind: unknown): Promise<ActionResult<{ inserted: number; kept: number }>> {
  if (!isContentKind(kind)) return fail("invalido");
  const r = await seedKind(kind);
  if (!r.ok) return fail(r.error);
  touch(kind);
  return { ok: true, value: r.value };
}

/** Confere um arquivo JÁ existente no bucket privado das aulas (leitura limitada; nunca envia nem apaga). */
export async function probeMediaAction(key: unknown): Promise<ActionResult<{ bytes: number; contentType: string | null; durationSec: number | null; width: number | null; height: number | null; verifiedAt: string }>> {
  const auth = await gestaoViewer("content:edit");
  if (!auth.ok) return fail(auth.error);
  if (typeof key !== "string") return fail("invalido");
  const r = await probeLessonObject(key);
  return r.ok ? { ok: true, value: r.value } : { ok: false, message: r.message };
}
