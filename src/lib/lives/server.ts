import "server-only";
import { randomBytes } from "node:crypto";
import { cacheLife, cacheTag } from "next/cache";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { readConfig } from "@/lib/config/env";
import { BANNER_BUCKET, CONFIG_BUCKET } from "@/lib/banners/server";
import { checkThumb, imageInfo, parseLivesConfig, thumbExtension, THUMB_KEY_RE, type BannerMime, type LiveThumb, type LivesConfig } from "./rules.ts";

/**
 * Lives da Tribo (D202) no Supabase Storage, sem tabela nova (mesmo desenho dos banners, D199):
 * - miniaturas no bucket PÚBLICO `app-banners`, pasta `lives/` (nome aleatório por envio → cache longo sem risco);
 * - configuração em `app-config/lives.json` (bucket PRIVADO, só service role). Os LINKS das lives ficam só aqui e
 *   só saem do servidor para quem pode entrar (`livesForViewer`).
 * Service role só aqui (server-only). Quem chama a escrita já conferiu o papel no banco.
 */
export const LIVES_PATH = "lives.json";
export const LIVES_TAG = "app-lives";

export type LivesStoreError = "indisponivel" | "falha" | "conflito";

export function thumbPublicUrl(key: string): string | null {
  const supa = readConfig().supabase;
  return supa && THUMB_KEY_RE.test(key) ? `${supa.url}/storage/v1/object/public/${BANNER_BUCKET}/${key}` : null;
}

export function thumbBaseUrl(): string | null {
  const supa = readConfig().supabase;
  return supa ? `${supa.url}/storage/v1/object/public/${BANNER_BUCKET}/` : null;
}

async function download(): Promise<{ ok: true; config: LivesConfig } | { ok: false; error: LivesStoreError }> {
  const admin = createSupabaseAdminClient();
  if (!admin) return { ok: false, error: "indisponivel" };
  const { data, error } = await admin.storage.from(CONFIG_BUCKET).download(LIVES_PATH);
  if (error) {
    const status = (error as { statusCode?: string | number; status?: number }).statusCode ?? (error as { status?: number }).status;
    // Ainda não existe = nenhuma live cadastrada (não é erro).
    if (String(status) === "404" || String(status) === "400" || /not.?found/i.test(error.message)) return { ok: true, config: parseLivesConfig(null) };
    return { ok: false, error: "falha" };
  }
  try {
    return { ok: true, config: parseLivesConfig(JSON.parse(await data.text())) };
  } catch {
    return { ok: false, error: "falha" };
  }
}

/** Leitura para a Gestão (sempre a versão atual, sem cache). */
export async function readLivesConfig() {
  return download();
}

/**
 * Leitura para as alunas: em cache por até 30 s, renovado na hora quando a equipe salva (`updateTag`).
 * Falha de leitura = `null` (a tela avisa; nunca mostra “nenhuma live” por engano).
 * Atenção: o resultado tem os links. Quem chama passa por `livesForViewer` antes de mandar ao navegador.
 */
export async function publishedLivesConfig(): Promise<LivesConfig | null> {
  "use cache";
  cacheTag(LIVES_TAG);
  cacheLife({ stale: 30, revalidate: 30, expire: 300 });
  const r = await download();
  return r.ok ? r.config : null;
}

/** Grava a configuração se a revisão ainda for a que a pessoa viu (revisão otimista) e registra na auditoria. */
export async function writeLivesConfig(
  next: LivesConfig,
  seenRevision: number,
  audit: { actor: string; action: string; details: Record<string, unknown> },
): Promise<{ ok: true; config: LivesConfig } | { ok: false; error: LivesStoreError }> {
  const admin = createSupabaseAdminClient();
  if (!admin) return { ok: false, error: "indisponivel" };
  const current = await download();
  if (!current.ok) return current;
  if (current.config.revision !== seenRevision) return { ok: false, error: "conflito" };
  const saved: LivesConfig = { ...next, schema: 1, revision: seenRevision + 1, updatedAt: new Date().toISOString() };
  const body = new Blob([JSON.stringify(saved, null, 2)], { type: "application/json" });
  const { error } = await admin.storage.from(CONFIG_BUCKET).upload(LIVES_PATH, body, { upsert: true, contentType: "application/json", cacheControl: "0" });
  if (error) return { ok: false, error: "falha" };
  // Auditoria: quem (id da conta), o quê e qual live. Nunca e-mail nem link.
  await admin.from("admin_audit_log").insert({ actor: audit.actor, action: audit.action, details: audit.details });
  return { ok: true, config: saved };
}

export const newLiveId = () => `lv-${randomBytes(6).toString("hex")}`;

/** URL assinada para o navegador enviar a miniatura direto ao Storage (não passa pela Vercel). */
export async function createThumbUpload(liveId: string, mime: BannerMime) {
  const admin = createSupabaseAdminClient();
  if (!admin) return { ok: false as const, error: "indisponivel" as const };
  const key = `lives/${liveId}-${randomBytes(8).toString("hex")}.${thumbExtension(mime)}`;
  const { data, error } = await admin.storage.from(BANNER_BUCKET).createSignedUploadUrl(key);
  if (error || !data) return { ok: false as const, error: "falha" as const };
  return { ok: true as const, key, signedUrl: data.signedUrl };
}

/** Confere a miniatura enviada (tipo pelos bytes, tamanho e medidas). Fora do padrão: apaga e devolve a mensagem. */
export async function verifyThumbUpload(key: string, liveId: string): Promise<{ ok: true; thumb: LiveThumb } | { ok: false; message: string }> {
  const admin = createSupabaseAdminClient();
  if (!admin) return { ok: false, message: "Armazenamento indisponível neste ambiente." };
  if (!THUMB_KEY_RE.test(key) || !key.startsWith(`lives/${liveId}-`)) return { ok: false, message: "Arquivo inválido." };
  const { data, error } = await admin.storage.from(BANNER_BUCKET).download(key);
  if (error || !data) return { ok: false, message: "Não encontramos a imagem enviada. Tente enviar de novo." };
  const bytes = new Uint8Array(await data.arrayBuffer());
  const info = imageInfo(bytes);
  const problem = checkThumb(bytes.length, info);
  const extOk = info ? key.endsWith(`.${thumbExtension(info.mime)}`) : false;
  if (problem || !info || !extOk) {
    await admin.storage.from(BANNER_BUCKET).remove([key]);
    return { ok: false, message: problem ?? "O conteúdo do arquivo não corresponde ao formato informado." };
  }
  return { ok: true, thumb: { key, width: info.width, height: info.height } };
}
