import "server-only";
/**
 * Estúdio IA → Roteiro com IA de verdade (D191). SÓ NO SERVIDOR.
 *
 * Reaproveita a MESMA conta/chave/modelo da DeepSeek já configurados para a Nina (`DEEPSEEK_API_KEY`,
 * `DEEPSEEK_MODEL`, `DEEPSEEK_BASE_URL`, lidos por `readSupportConfig`), mas NÃO usa o prompt, a persona, a
 * base de conhecimento nem o histórico da Nina: as instruções são as do Estúdio (`./prompt.ts`).
 *
 * Proteções: chave nunca sai do servidor; entrada validada e limitada; `max_tokens`; timeout; limite por
 * aluna por minuto e por dia, um por vez, duplicados e limite global PERSISTENTES no banco (D193, `./usage.ts`;
 * a memória da instância só vale para a demo local);
 * saída validada (nada inventado, nada de preço/link). Logs sem texto, e-mail ou briefing.
 * Desligar: `MVF_ESTUDIO_AI=desligado`.
 */
import { readSupportConfig } from "@/lib/support-ai/config";
import { anonymousUserId, mapHttpError } from "@/lib/support-ai/deepseek";
import type { AiTurn, ScriptRequest } from "./prompt";
import { memoryLimiter, runGeneration, type CallResult, type StudioAiResult } from "./run";
import { persistentLimiter, usageStoreReady } from "./usage";
import { studioAccess, type StudioAccess } from "./access";
import { requestedAngles } from "./prompt";

type Env = Record<string, string | undefined>;

export interface StudioAiConfig {
  enabled: boolean;
  deepseek: { apiKey: string; model: string; baseUrl: string } | null;
  timeoutMs: number;
  perMinute: number;
  perDay: number;
}

const intEnv = (v: string | undefined, def: number, min: number, max: number) => {
  const n = Number.parseInt((v ?? "").trim(), 10);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def;
};

export function readStudioAiConfig(env: Env = process.env): StudioAiConfig {
  const deepseek = readSupportConfig(env).deepseek;
  const off = ["desligado", "off", "false", "0", "nao", "não"].includes((env.MVF_ESTUDIO_AI ?? "").trim().toLowerCase());
  return {
    enabled: Boolean(deepseek) && !off,
    deepseek,
    timeoutMs: intEnv(env.MVF_ESTUDIO_AI_TIMEOUT_MS, 60_000, 5_000, 120_000),
    perMinute: intEnv(env.MVF_ESTUDIO_AI_POR_MINUTO, 4, 1, 30),
    perDay: intEnv(env.MVF_ESTUDIO_AI_POR_DIA, 40, 1, 500),
  };
}

/* ----------------------------------- Chamada ----------------------------------- */

async function complete(cfg: StudioAiConfig, turns: AiTurn[], o: { userKey: string; temperature: number; maxTokens: number; signal: AbortSignal }): Promise<CallResult> {
  const ds = cfg.deepseek!;
  let res: Response;
  try {
    res = await fetch(`${ds.baseUrl}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${ds.apiKey}` },
      body: JSON.stringify({
        model: ds.model,
        messages: turns,
        max_tokens: o.maxTokens,
        temperature: o.temperature,
        response_format: { type: "json_object" },
        stream: false,
        thinking: { type: "disabled" },
        user_id: anonymousUserId(`estudio:${o.userKey}`),
      }),
      signal: o.signal,
      cache: "no-store",
    });
  } catch (e) {
    return { ok: false, error: e instanceof Error && (e.name === "AbortError" || e.name === "TimeoutError") ? "timeout" : "unavailable" };
  }
  if (!res.ok) return { ok: false, error: mapHttpError(res.status) };
  try {
    const data = (await res.json()) as { choices?: { message?: { content?: string | null }; finish_reason?: string }[] };
    const text = data.choices?.[0]?.message?.content?.trim();
    return text ? { ok: true, text } : { ok: false, error: "invalid" };
  } catch (e) {
    return { ok: false, error: e instanceof Error && (e.name === "AbortError" || e.name === "TimeoutError") ? "timeout" : "invalid" };
  }
}


export type { StudioAiResult } from "./run";

/**
 * A IA do Roteiro está disponível para QUEM está vendo? Chave configurada + não desligada + (demo local, ou
 * controle de consumo do banco ativo). Sem o controle persistente, aluna real usa o modelo local rotulado.
 */
export async function studioAiAvailable(cfg = readStudioAiConfig()): Promise<boolean> {
  if (!cfg.enabled) return false;
  const access = await studioAccess();
  if (!access) return false;
  return access.kind === "demo" ? true : usageStoreReady();
}

/** Gera os roteiros com a DeepSeek (mesma conta da Nina, instruções próprias do Estúdio). */
export async function generateStudioScripts(access: StudioAccess, req: ScriptRequest, requestId: string | null, cfg = readStudioAiConfig()): Promise<StudioAiResult> {
  if (!cfg.enabled || !cfg.deepseek) return { ok: false, code: "desligado" };
  const userKey = access.kind === "demo" ? "demo-local" : access.userId;
  const limiter = access.kind === "demo" ? memoryLimiter(userKey, cfg) : persistentLimiter(access.userId, req.mode, requestedAngles(req).length || 1, requestId);
  const signal = AbortSignal.timeout(cfg.timeoutMs);
  return runGeneration(userKey, req, cfg, (turns, o) => complete(cfg, turns, { ...o, userKey, signal }), limiter);
}
