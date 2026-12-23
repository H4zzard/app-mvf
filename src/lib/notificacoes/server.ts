import "server-only";
import { cache } from "react";
import webpush from "web-push";
import { getViewer } from "@/lib/auth/viewer";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { pushPayload, type PushAudience, type PushMessage, type PushPlatform } from "./rules.ts";

/**
 * Notificações push (D206) no servidor. SEMPRE com a sessão da própria pessoa (nunca service role): o banco confere
 * `auth.uid()`, acesso ativo e papel em cada função `push_*`. Sem a migration 20261224120000 → `inativa`.
 *
 * Chaves VAPID só em variáveis do servidor: `MVF_PUSH_PUBLIC_KEY` (pública por natureza: vai ao navegador para a
 * inscrição) e `MVF_PUSH_PRIVATE_KEY` (secreta, nunca sai daqui). `MVF_PUSH_SUBJECT` = contato (https ou mailto).
 */
export type PushError = "inativa" | "sem_acesso" | "falha" | "limite" | "invalida" | "nao_encontrada" | "desligado";

const missing = (e: { code?: string; message?: string }) =>
  e.code === "PGRST202" || e.code === "42883" || e.code === "42P01" || /Could not find the function/i.test(e.message ?? "");

function mapError(e: { code?: string; message?: string }): PushError {
  if (missing(e)) return "inativa";
  if (e.code === "42501" || e.code === "28000") return "sem_acesso";
  if (e.code === "54000" || /rate_limited/.test(e.message ?? "")) return "limite";
  if (e.code === "22023") return "invalida";
  if (e.code === "P0002") return "nao_encontrada";
  return "falha";
}

const B64URL = /^[A-Za-z0-9_-]+$/;

/** Chaves configuradas? A pública pode ir ao navegador; a privada nunca. */
export function pushKeys(): { publicKey: string; privateKey: string; subject: string } | null {
  const publicKey = process.env.MVF_PUSH_PUBLIC_KEY?.trim() ?? "";
  const privateKey = process.env.MVF_PUSH_PRIVATE_KEY?.trim() ?? "";
  const subject = process.env.MVF_PUSH_SUBJECT?.trim() || process.env.APP_BASE_URL?.trim() || "https://app-mvf.vercel.app";
  if (publicKey.length < 80 || privateKey.length < 40 || !B64URL.test(publicKey) || !B64URL.test(privateKey)) return null;
  if (!/^(https:\/\/|mailto:)/.test(subject)) return null;
  return { publicKey, privateKey, subject };
}

/** Só a chave pública (para o navegador se inscrever). null = notificações desligadas neste ambiente. */
export const pushPublicKey = () => pushKeys()?.publicKey ?? null;

async function memberClient() {
  const viewer = await getViewer();
  if (viewer.kind !== "member") return null;
  return createSupabaseServerClient();
}

/** Situação desta conta (uma leitura por requisição). */
export const pushMe = cache(async (): Promise<{ ok: true; prompted: boolean; devices: number } | { ok: false; error: PushError }> => {
  const db = await memberClient();
  if (!db) return { ok: false, error: "sem_acesso" };
  const { data, error } = await db.rpc("push_me");
  if (error) return { ok: false, error: mapError(error) };
  const d = (data ?? {}) as { prompted?: unknown; devices?: unknown };
  return { ok: true, prompted: d.prompted === true, devices: typeof d.devices === "number" ? d.devices : 0 };
});

export async function pushPromptMark(outcome: "aceitou" | "negou" | "fechou"): Promise<{ ok: true } | { ok: false; error: PushError }> {
  const db = await memberClient();
  if (!db) return { ok: false, error: "sem_acesso" };
  const { error } = await db.rpc("push_prompt_mark", { p_outcome: outcome });
  return error ? { ok: false, error: mapError(error) } : { ok: true };
}

export interface DeviceSubscription {
  endpoint: string;
  p256dh: string;
  auth: string;
  platform: PushPlatform;
}

export async function pushSubscribe(s: DeviceSubscription): Promise<{ ok: true; devices: number } | { ok: false; error: PushError }> {
  const db = await memberClient();
  if (!db) return { ok: false, error: "sem_acesso" };
  const { data, error } = await db.rpc("push_subscribe", { p_endpoint: s.endpoint, p_p256dh: s.p256dh, p_auth: s.auth, p_platform: s.platform });
  if (error) return { ok: false, error: mapError(error) };
  return { ok: true, devices: Number((data as { devices?: unknown })?.devices ?? 0) };
}

export async function pushUnsubscribe(endpoint: string): Promise<{ ok: true } | { ok: false; error: PushError }> {
  const db = await memberClient();
  if (!db) return { ok: false, error: "sem_acesso" };
  const { error } = await db.rpc("push_unsubscribe", { p_endpoint: endpoint });
  return error ? { ok: false, error: mapError(error) } : { ok: true };
}

/* ---------------------------------------------- Gestão (só admin) ---------------------------------------------- */

export interface PushCampaign {
  id: number;
  title: string;
  body: string;
  url: string | null;
  audience: PushAudience;
  createdAt: string;
  finishedAt: string | null;
  targets: number;
  sent: number;
  failed: number;
  removed: number;
  byName: string;
}
export type PushOverview = { devices: Record<PushAudience, number>; campaigns: PushCampaign[] };

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const str = (v: unknown) => (typeof v === "string" ? v : "");

export async function pushAdminOverview(): Promise<{ ok: true; value: PushOverview } | { ok: false; error: PushError }> {
  const db = await memberClient();
  if (!db) return { ok: false, error: "sem_acesso" };
  const { data, error } = await db.rpc("push_admin_overview");
  if (error) return { ok: false, error: mapError(error) };
  const d = (data ?? {}) as { devices?: Record<string, unknown>; campaigns?: unknown[] };
  const dev = d.devices ?? {};
  return {
    ok: true,
    value: {
      devices: { todas: num(dev.todas), mvf: num(dev.mvf), scale: num(dev.scale), equipe: num(dev.equipe), teste: num(dev.teste) },
      campaigns: (Array.isArray(d.campaigns) ? d.campaigns : []).map((raw) => {
        const c = (raw ?? {}) as Record<string, unknown>;
        return {
          id: num(c.id),
          title: str(c.title),
          body: str(c.body),
          url: typeof c.url === "string" ? c.url : null,
          audience: (str(c.audience) || "todas") as PushAudience,
          createdAt: str(c.created_at),
          finishedAt: typeof c.finished_at === "string" ? c.finished_at : null,
          targets: num(c.targets),
          sent: num(c.sent),
          failed: num(c.failed),
          removed: num(c.removed),
          byName: str(c.by_name) || "Equipe MVF",
        };
      }),
    },
  };
}

export interface SendSummary {
  campaignId: number;
  targets: number;
  sent: number;
  failed: number;
  removed: number;
}

/**
 * Disparo: o banco grava, audita e devolve os aparelhos do público (sessão do admin); este servidor envia pelos
 * serviços de push (Google, Apple, Mozilla, Microsoft) e devolve ao banco as contagens e os aparelhos que não existem
 * mais (404/410), que são apagados. Os endereços nunca vão ao navegador.
 */
export async function pushSend(message: PushMessage): Promise<{ ok: true; value: SendSummary } | { ok: false; error: PushError }> {
  const keys = pushKeys();
  if (!keys) return { ok: false, error: "desligado" };
  const db = await memberClient();
  if (!db) return { ok: false, error: "sem_acesso" };
  const { data, error } = await db.rpc("push_admin_campaign_start", { p_title: message.title, p_body: message.body, p_url: message.url, p_audience: message.audience });
  if (error) return { ok: false, error: mapError(error) };
  const started = (data ?? {}) as { id?: unknown; targets?: unknown };
  const campaignId = num(started.id);
  const targets = (Array.isArray(started.targets) ? started.targets : []).flatMap((t) => {
    const x = (t ?? {}) as Record<string, unknown>;
    return typeof x.endpoint === "string" && typeof x.p256dh === "string" && typeof x.auth === "string" ? [{ endpoint: x.endpoint, keys: { p256dh: x.p256dh, auth: x.auth } }] : [];
  });

  const payload = pushPayload(message, campaignId);
  const options = { vapidDetails: { subject: keys.subject, publicKey: keys.publicKey, privateKey: keys.privateKey }, TTL: 60 * 60 * 24, urgency: "normal" as const, timeout: 10_000 };
  let sent = 0;
  let failed = 0;
  const dead: string[] = [];
  const queue = [...targets];
  const worker = async () => {
    for (let t = queue.shift(); t; t = queue.shift()) {
      try {
        await webpush.sendNotification(t, payload, options);
        sent++;
      } catch (e) {
        failed++;
        const status = (e as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) dead.push(t.endpoint);
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(20, targets.length) }, worker));

  const fin = await db.rpc("push_admin_campaign_finish", { p_id: campaignId, p_sent: sent, p_failed: failed, p_dead: dead });
  if (fin.error) console.error("[push] falha ao fechar o disparo", { code: fin.error.code ?? "?" });
  const removed = fin.error ? 0 : num((fin.data as { removed?: unknown })?.removed);
  return { ok: true, value: { campaignId, targets: targets.length, sent, failed, removed } };
}
