import "server-only";
import { randomBytes } from "node:crypto";
import { cacheLife, cacheTag } from "next/cache";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { readConfig } from "@/lib/config/env";
import {
  checkBannerImage,
  extensionFor,
  imageInfo,
  KEY_RE,
  parseConfig,
  type BannerConfig,
  type BannerImage,
  type BannerMime,
  type BannerVariant,
} from "./rules.ts";

/**
 * Banners (D199) no Supabase Storage, sem tabela nova:
 * - imagens no bucket PÚBLICO `app-banners` (nome aleatório por envio → cache longo sem risco);
 * - configuração dos 4 slides em `app-config/banners.json` (bucket PRIVADO, só service role).
 * Service role só aqui (server-only). Quem chama a escrita já conferiu o papel admin (`content:publish`).
 */
export const BANNER_BUCKET = "app-banners";
export const CONFIG_BUCKET = "app-config";
export const CONFIG_PATH = "banners.json";
export const BANNERS_TAG = "app-banners";

export type BannerStoreError = "indisponivel" | "falha" | "conflito";

export function bannerPublicUrl(key: string): string | null {
  const supa = readConfig().supabase;
  return supa && KEY_RE.test(key) ? `${supa.url}/storage/v1/object/public/${BANNER_BUCKET}/${key}` : null;
}

async function download(): Promise<{ ok: true; config: BannerConfig } | { ok: false; error: BannerStoreError }> {
  const admin = createSupabaseAdminClient();
  if (!admin) return { ok: false, error: "indisponivel" };
  const { data, error } = await admin.storage.from(CONFIG_BUCKET).download(CONFIG_PATH);
  if (error) {
    const status = (error as { statusCode?: string | number; status?: number }).statusCode ?? (error as { status?: number }).status;
    // Ainda não existe = nenhum slide configurado (não é erro).
    if (String(status) === "404" || String(status) === "400" || /not.?found/i.test(error.message)) return { ok: true, config: parseConfig(null) };
    return { ok: false, error: "falha" };
  }
  try {
    return { ok: true, config: parseConfig(JSON.parse(await data.text())) };
  } catch {
    return { ok: false, error: "falha" };
  }
}

/** Leitura para a Gestão (sempre a versão atual, sem cache). */
export async function readBannerConfig() {
  return download();
}

/**
 * Leitura para as alunas: em cache por até 1 minuto, renovado na hora quando a equipe salva (`updateTag`).
 * Falha de leitura = nenhum banner (nunca quebra o Início nem as Aulas).
 */
export async function publishedBannerConfig(): Promise<BannerConfig> {
  "use cache";
  cacheTag(BANNERS_TAG);
  cacheLife({ stale: 60, revalidate: 60, expire: 600 });
  const r = await download();
  return r.ok ? r.config : parseConfig(null);
}

/** Grava a configuração se a revisão ainda for a que a pessoa viu (revisão otimista). */
export async function writeBannerConfig(
  next: BannerConfig,
  seenRevision: number,
  audit: { actor: string; action: string; details: Record<string, unknown> },
): Promise<{ ok: true; config: BannerConfig } | { ok: false; error: BannerStoreError }> {
  const admin = createSupabaseAdminClient();
  if (!admin) return { ok: false, error: "indisponivel" };
  const current = await download();
  if (!current.ok) return current;
  if (current.config.revision !== seenRevision) return { ok: false, error: "conflito" };
  const saved: BannerConfig = { ...next, schema: 1, revision: seenRevision + 1, updatedAt: new Date().toISOString() };
  const body = new Blob([JSON.stringify(saved, null, 2)], { type: "application/json" });
  const { error } = await admin.storage.from(CONFIG_BUCKET).upload(CONFIG_PATH, body, { upsert: true, contentType: "application/json", cacheControl: "0" });
  if (error) return { ok: false, error: "falha" };
  // Auditoria: quem (id da conta), o quê e qual posição. Nunca e-mail.
  await admin.from("admin_audit_log").insert({ actor: audit.actor, action: audit.action, details: audit.details });
  return { ok: true, config: saved };
}

/** URL assinada para o navegador enviar a imagem direto ao Storage (não passa pela Vercel). */
export async function createBannerUpload(position: number, variant: BannerVariant, mime: BannerMime) {
  const admin = createSupabaseAdminClient();
  if (!admin) return { ok: false as const, error: "indisponivel" as const };
  const key = `slides/${position}-${variant}-${randomBytes(8).toString("hex")}.${extensionFor(mime)}`;
  const { data, error } = await admin.storage.from(BANNER_BUCKET).createSignedUploadUrl(key);
  if (error || !data) return { ok: false as const, error: "falha" as const };
  return { ok: true as const, key, signedUrl: data.signedUrl };
}

/**
 * Confere a imagem que o navegador acabou de enviar (tipo pelos bytes, tamanho e medidas). Fora do padrão:
 * apaga o arquivo e devolve a mensagem. Dentro: devolve chave e medidas para gravar no slide.
 */
export async function verifyBannerUpload(
  key: string,
  variant: BannerVariant,
): Promise<{ ok: true; image: BannerImage } | { ok: false; message: string }> {
  const admin = createSupabaseAdminClient();
  if (!admin) return { ok: false, message: "Armazenamento indisponível neste ambiente." };
  if (!KEY_RE.test(key) || !key.includes(`-${variant}-`)) return { ok: false, message: "Arquivo inválido." };
  const { data, error } = await admin.storage.from(BANNER_BUCKET).download(key);
  if (error || !data) return { ok: false, message: "Não encontramos a imagem enviada. Tente enviar de novo." };
  const bytes = new Uint8Array(await data.arrayBuffer());
  const info = imageInfo(bytes);
  const problem = checkBannerImage(variant, bytes.length, info);
  const extOk = info ? key.endsWith(`.${extensionFor(info.mime)}`) : false;
  if (problem || !info || !extOk) {
    await admin.storage.from(BANNER_BUCKET).remove([key]);
    return { ok: false, message: problem ?? "O conteúdo do arquivo não corresponde ao formato informado." };
  }
  return { ok: true, image: { key, width: info.width, height: info.height } };
}
