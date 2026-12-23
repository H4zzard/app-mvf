"use server";
/**
 * Notificações push da própria conta (D206): convite (uma vez), ligar e desligar neste aparelho.
 * Cada Action reconfere a sessão no servidor (`getViewer`) e o banco confere de novo (`auth.uid()` + acesso ativo).
 * O navegador manda só a inscrição do PRÓPRIO aparelho (endereço + chaves públicas); nada é aceito sobre outra conta.
 */
import { getViewer } from "@/lib/auth/viewer";
import { pushKeys, pushPromptMark, pushSubscribe, pushUnsubscribe, type PushError } from "@/lib/notificacoes/server";
import type { PushPlatform } from "@/lib/notificacoes/rules";

export type PushActionResult = { ok: true; devices?: number } | { ok: false; error: PushError };

const PLATFORMS: readonly PushPlatform[] = ["iphone", "ipad", "android", "computador", "outro"];
const isStr = (v: unknown, min: number, max: number): v is string => typeof v === "string" && v.length >= min && v.length <= max;

async function member(): Promise<boolean> {
  return (await getViewer()).kind === "member";
}

export async function pushPromptAction(outcome: unknown): Promise<PushActionResult> {
  if (outcome !== "aceitou" && outcome !== "negou" && outcome !== "fechou") return { ok: false, error: "invalida" };
  if (!(await member())) return { ok: false, error: "sem_acesso" };
  return pushPromptMark(outcome);
}

export async function pushSubscribeAction(sub: unknown): Promise<PushActionResult> {
  if (!pushKeys()) return { ok: false, error: "desligado" };
  const s = (sub ?? {}) as Record<string, unknown>;
  if (!isStr(s.endpoint, 20, 1000) || !s.endpoint.startsWith("https://") || !isStr(s.p256dh, 20, 200) || !isStr(s.auth, 8, 100)) return { ok: false, error: "invalida" };
  const platform = PLATFORMS.includes(s.platform as PushPlatform) ? (s.platform as PushPlatform) : "outro";
  if (!(await member())) return { ok: false, error: "sem_acesso" };
  return pushSubscribe({ endpoint: s.endpoint, p256dh: s.p256dh, auth: s.auth, platform });
}

export async function pushUnsubscribeAction(endpoint: unknown): Promise<PushActionResult> {
  if (!isStr(endpoint, 1, 1000)) return { ok: false, error: "invalida" };
  if (!(await member())) return { ok: false, error: "sem_acesso" };
  return pushUnsubscribe(endpoint);
}
