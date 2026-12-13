import "server-only";
/**
 * Estúdio IA → Roteiro com IA de verdade (D191). SÓ NO SERVIDOR.
 *
 * Reaproveita a MESMA conta/chave/modelo da DeepSeek já configurados para a Nina (`DEEPSEEK_API_KEY`,
 * `DEEPSEEK_MODEL`, `DEEPSEEK_BASE_URL`, lidos por `readSupportConfig`), mas NÃO usa o prompt, a persona, a
 * base de conhecimento nem o histórico da Nina: as instruções são as do Estúdio (`./prompt.ts`).
 *
 * Proteções: chave nunca sai do servidor; entrada validada e limitada; `max_tokens`; timeout; limite por
 * aluna por minuto e por dia e de chamadas simultâneas (memória da instância — ver docs/ESTUDIO_IA.md);
 * saída validada (nada inventado, nada de preço/link). Logs sem texto, e-mail ou briefing.
 * Desligar: `MVF_ESTUDIO_AI=desligado`.
 */
import { readSupportConfig } from "@/lib/support-ai/config";
import { anonymousUserId, mapHttpError } from "@/lib/support-ai/deepseek";
import type { AiTurn, ScriptRequest } from "./prompt";
import { runGeneration, type CallResult, type StudioAiResult } from "./run";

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

/** Gera os roteiros com a DeepSeek (mesma conta da Nina, instruções próprias do Estúdio). */
export async function generateStudioScripts(userKey: string, req: ScriptRequest, cfg = readStudioAiConfig()): Promise<StudioAiResult> {
  if (!cfg.enabled || !cfg.deepseek) return { ok: false, code: "desligado" };
  const signal = AbortSignal.timeout(cfg.timeoutMs);
  return runGeneration(userKey, req, cfg, (turns, o) => complete(cfg, turns, { ...o, userKey, signal }));
}
