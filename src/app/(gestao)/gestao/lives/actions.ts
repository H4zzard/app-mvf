"use server";
/**
 * Lives da Tribo (D202). Cada Action REAUTORIZA no servidor: Gestão real ligada + papel do banco. Lives:
 * `content:edit` (admin e especialista); convite do SCALE (link de compra): `content:publish` (só admin).
 * O navegador manda só o id da live, os campos e a revisão vista; a miniatura vai direto ao Storage por URL assinada
 * e o servidor confere tipo/tamanho/medidas antes de usar.
 */
import { revalidatePath, updateTag } from "next/cache";
import { gestaoMode } from "@/lib/admin/gestao-mode";
import { can, type Permission } from "@/lib/auth/permissions";
import { getViewer } from "@/lib/auth/viewer";
import { applyLiveInput, applyOfferInput, isBannerMime, LIVE_ID_RE, LIVES_MAX, newLive, THUMB_MAX_BYTES, type LivesConfig } from "@/lib/lives/rules";
import { createThumbUpload, LIVES_TAG, newLiveId, readLivesConfig, verifyThumbUpload, writeLivesConfig, type LivesStoreError } from "@/lib/lives/server";

export type LivesActionResult<T = LivesConfig> = { ok: true; value: T } | { ok: false; message: string; errors?: string[] };

const MESSAGES: Record<LivesStoreError | "sem_permissao" | "invalido" | "nao_encontrada" | "cheia", string> = {
  indisponivel: "O armazenamento das lives não está configurado neste ambiente. Nada foi alterado.",
  falha: "Não conseguimos salvar agora. Nada foi alterado; tente de novo em instantes.",
  conflito: "As lives foram alteradas em outra aba ou por outra pessoa. Recarregue a página para ver a versão atual.",
  sem_permissao: "Você não tem permissão para alterar isto.",
  invalido: "Pedido inválido. Recarregue a página e tente de novo.",
  nao_encontrada: "Esta live não existe mais. Recarregue a página.",
  cheia: `Limite de ${LIVES_MAX} lives. Apague as mais antigas antes de criar outra.`,
};
const fail = (k: keyof typeof MESSAGES, errors?: string[]): LivesActionResult<never> => ({ ok: false, message: MESSAGES[k], errors });

/** Conta da equipe na Gestão real com a permissão pedida (ou null). O papel vem do banco via `gestaoMode`. */
async function staffWith(permission: Permission): Promise<string | null> {
  const mode = await gestaoMode();
  if (mode?.kind !== "real" || !can(mode.roles, permission)) return null;
  const viewer = await getViewer();
  return viewer.kind === "member" ? viewer.userId : null;
}

const validId = (v: unknown): v is string => typeof v === "string" && LIVE_ID_RE.test(v);

function refresh() {
  updateTag(LIVES_TAG);
  revalidatePath("/gestao/lives");
  revalidatePath("/comunidade");
  revalidatePath("/inicio");
}

async function save(actor: string, next: LivesConfig, revision: number, action: string, details: Record<string, unknown>): Promise<LivesActionResult> {
  const r = await writeLivesConfig(next, revision, { actor, action, details });
  if (!r.ok) return fail(r.error);
  refresh();
  return { ok: true, value: r.config };
}

async function current(): Promise<{ ok: true; config: LivesConfig } | { ok: false; result: LivesActionResult<never> }> {
  const c = await readLivesConfig();
  return c.ok ? { ok: true, config: c.config } : { ok: false, result: fail(c.error) };
}

/** Nova live (escondida, “Agendada”), no topo da lista. */
export async function liveCreateAction(revision: unknown): Promise<LivesActionResult> {
  const actor = await staffWith("content:edit");
  if (!actor) return fail("sem_permissao");
  if (typeof revision !== "number") return fail("invalido");
  const c = await current();
  if (!c.ok) return c.result;
  if (c.config.lives.length >= LIVES_MAX) return fail("cheia");
  const live = newLive(newLiveId());
  return save(actor, { ...c.config, lives: [live, ...c.config.lives] }, revision, "live.create", { live: live.id });
}

/** Salva os campos de uma live (mostrar, situação, título, descrição, data, hora, links). */
export async function liveSaveAction(id: unknown, data: unknown, revision: unknown): Promise<LivesActionResult> {
  const actor = await staffWith("content:edit");
  if (!actor) return fail("sem_permissao");
  if (!validId(id) || typeof revision !== "number" || typeof data !== "object" || data === null) return fail("invalido");
  const d = data as Record<string, unknown>;
  const str = (v: unknown, max = 1000) => (typeof v === "string" ? v.slice(0, max) : "");
  const c = await current();
  if (!c.ok) return c.result;
  const index = c.config.lives.findIndex((l) => l.id === id);
  if (index < 0) return fail("nao_encontrada");
  const applied = applyLiveInput(c.config.lives[index], {
    visible: d.visible === true,
    status: str(d.status, 20),
    title: str(d.title),
    description: str(d.description, 2000),
    date: str(d.date, 20),
    time: str(d.time, 20),
    streamUrl: str(d.streamUrl, 600),
    replayUrl: str(d.replayUrl, 600),
  });
  if (!applied.ok) return { ok: false, message: "Confira os campos da live.", errors: applied.errors };
  const lives = c.config.lives.map((l, i) => (i === index ? applied.live : l));
  return save(actor, { ...c.config, lives }, revision, "live.save", { live: id, visible: applied.live.visible, status: applied.live.status });
}

/** Tira a live da lista (o histórico fica na auditoria). */
export async function liveDeleteAction(id: unknown, revision: unknown): Promise<LivesActionResult> {
  const actor = await staffWith("content:edit");
  if (!actor) return fail("sem_permissao");
  if (!validId(id) || typeof revision !== "number") return fail("invalido");
  const c = await current();
  if (!c.ok) return c.result;
  if (!c.config.lives.some((l) => l.id === id)) return fail("nao_encontrada");
  return save(actor, { ...c.config, lives: c.config.lives.filter((l) => l.id !== id) }, revision, "live.delete", { live: id });
}

/** Passo 1 do envio da miniatura: URL assinada para o navegador mandar a imagem direto ao Storage. */
export async function liveThumbUploadUrlAction(id: unknown, mime: unknown, size: unknown): Promise<LivesActionResult<{ key: string; signedUrl: string }>> {
  const actor = await staffWith("content:edit");
  if (!actor) return fail("sem_permissao");
  if (!validId(id) || !isBannerMime(mime) || typeof size !== "number") return fail("invalido");
  if (size <= 0 || size > THUMB_MAX_BYTES) return { ok: false, message: "A imagem passa de 3 MB. Exporte de novo com mais compressão (JPG ou WebP)." };
  const c = await current();
  if (!c.ok) return c.result;
  if (!c.config.lives.some((l) => l.id === id)) return fail("nao_encontrada");
  const r = await createThumbUpload(id, mime);
  if (!r.ok) return fail(r.error);
  return { ok: true, value: { key: r.key, signedUrl: r.signedUrl } };
}

/** Passo 2 do envio: confere a miniatura enviada e coloca na live. */
export async function liveAttachThumbAction(id: unknown, key: unknown, revision: unknown): Promise<LivesActionResult> {
  const actor = await staffWith("content:edit");
  if (!actor) return fail("sem_permissao");
  if (!validId(id) || typeof key !== "string" || typeof revision !== "number") return fail("invalido");
  const checked = await verifyThumbUpload(key, id);
  if (!checked.ok) return { ok: false, message: checked.message };
  const c = await current();
  if (!c.ok) return c.result;
  if (!c.config.lives.some((l) => l.id === id)) return fail("nao_encontrada");
  const lives = c.config.lives.map((l) => (l.id === id ? { ...l, thumb: checked.thumb } : l));
  return save(actor, { ...c.config, lives }, revision, "live.thumb", { live: id });
}

/** Convite do SCALE (link de compra com desconto de aluna + texto curto). Só admin. */
export async function liveOfferSaveAction(data: unknown, revision: unknown): Promise<LivesActionResult> {
  const actor = await staffWith("content:publish");
  if (!actor) return { ok: false, message: "Só administradores podem alterar o convite do SCALE." };
  if (typeof revision !== "number" || typeof data !== "object" || data === null) return fail("invalido");
  const d = data as Record<string, unknown>;
  const applied = applyOfferInput({ url: typeof d.url === "string" ? d.url.slice(0, 600) : "", note: typeof d.note === "string" ? d.note.slice(0, 400) : "" });
  if (!applied.ok) return { ok: false, message: "Confira o convite do SCALE.", errors: applied.errors };
  const c = await current();
  if (!c.ok) return c.result;
  return save(actor, { ...c.config, offer: applied.offer }, revision, "live.offer", { hasUrl: applied.offer.url !== null });
}
