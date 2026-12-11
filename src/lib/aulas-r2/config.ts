/**
 * Configuração do Cloudflare R2 das aulas (bucket PRIVADO). Puro: recebe o ambiente, devolve a
 * configuração validada ou a lista do que falta (só NOMES de variáveis, nunca valores).
 *
 * - O app e o inventário usam SÓ a credencial de LEITURA (`R2_READ_*`).
 * - A credencial de escrita (variáveis de upload do `.env.r2`) nunca é lida pelo app (há teste) e não vai à Vercel.
 * - Endpoint: só a API S3 privada `https://<conta>.r2.cloudflarestorage.com` (com jurisdição opcional).
 *   URL pública `r2.dev` ou domínio próprio são recusados: o bucket não é público.
 */

export interface R2ReadConfig {
  accountId: string;
  endpoint: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
}

export type R2ConfigResult = { ok: true; config: R2ReadConfig } | { ok: false; missing: string[]; invalid: string[] };

const ACCOUNT_RE = /^[a-f0-9]{32}$/;
const BUCKET_RE = /^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/;
const clean = (v: string | undefined) => (v ?? "").trim();

/** `https://<conta>.r2.cloudflarestorage.com` ou `https://<conta>.<jurisdição>.r2.cloudflarestorage.com`. */
export function isPrivateR2Endpoint(endpoint: string, accountId: string): boolean {
  try {
    const u = new URL(endpoint);
    if (u.protocol !== "https:" || u.pathname.replace(/\/+$/, "") !== "" || u.search || u.username || u.port) return false;
    return new RegExp(`^${accountId}(\\.(eu|fedramp))?\\.r2\\.cloudflarestorage\\.com$`).test(u.hostname);
  } catch {
    return false;
  }
}

export function readR2Config(env: Record<string, string | undefined>): R2ConfigResult {
  const accountId = clean(env.R2_ACCOUNT_ID).toLowerCase();
  const bucket = clean(env.R2_BUCKET_NAME);
  const accessKeyId = clean(env.R2_READ_ACCESS_KEY_ID);
  const secretAccessKey = clean(env.R2_READ_SECRET_ACCESS_KEY);
  const missing: string[] = [];
  const invalid: string[] = [];
  if (!accountId) missing.push("R2_ACCOUNT_ID");
  else if (!ACCOUNT_RE.test(accountId)) invalid.push("R2_ACCOUNT_ID");
  if (!bucket) missing.push("R2_BUCKET_NAME");
  else if (!BUCKET_RE.test(bucket)) invalid.push("R2_BUCKET_NAME");
  if (!accessKeyId) missing.push("R2_READ_ACCESS_KEY_ID");
  if (!secretAccessKey) missing.push("R2_READ_SECRET_ACCESS_KEY");
  const endpoint = (clean(env.R2_ENDPOINT) || (accountId ? `https://${accountId}.r2.cloudflarestorage.com` : "")).replace(/\/+$/, "");
  if (accountId && ACCOUNT_RE.test(accountId) && !isPrivateR2Endpoint(endpoint, accountId)) invalid.push("R2_ENDPOINT");
  if (missing.length || invalid.length) return { ok: false, missing, invalid };
  return { ok: true, config: { accountId, endpoint, bucket, accessKeyId, secretAccessKey } };
}

/** “abcd…wxyz”: para identificar a conta em saídas sem copiar o valor inteiro. */
export const maskAccount = (id: string) => (id.length > 8 ? `${id.slice(0, 4)}…${id.slice(-4)}` : "—");
