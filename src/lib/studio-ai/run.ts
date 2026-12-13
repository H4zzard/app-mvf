/**
 * Estúdio IA → orquestração da geração (D191). PURO: a chamada ao provedor é injetada (`complete`), então dá
 * para testar falha, timeout, resposta inválida, nova tentativa e limite de uso sem rede.
 */
import type { RecordingScript } from "../studio/contracts.ts";
import { briefWarnings } from "../studio/recording-scripts.ts";
import { buildScriptMessages, parseAiScripts, requestedAngles, type AiTurn, type ScriptRequest } from "./prompt.ts";

export interface RunLimits {
  perMinute: number;
  perDay: number;
}

/* ----------------------------- Limite de uso (por instância) ----------------------------- */

const calls = new Map<string, number[]>();
let inFlight = 0;
const MAX_IN_FLIGHT = 8;
const busyUsers = new Set<string>();

export type LimitCode = "ocupado" | "limite_minuto" | "limite_dia" | "sobrecarga";

export function takeSlot(userKey: string, cfg: RunLimits, now = Date.now()): LimitCode | null {
  if (busyUsers.has(userKey)) return "ocupado";
  if (inFlight >= MAX_IN_FLIGHT) return "sobrecarga";
  const list = (calls.get(userKey) ?? []).filter((t) => now - t < 86_400_000);
  if (list.filter((t) => now - t < 60_000).length >= cfg.perMinute) return "limite_minuto";
  if (list.length >= cfg.perDay) return "limite_dia";
  list.push(now);
  calls.set(userKey, list);
  busyUsers.add(userKey);
  inFlight++;
  return null;
}

export function releaseSlot(userKey: string) {
  busyUsers.delete(userKey);
  inFlight = Math.max(0, inFlight - 1);
}


/** Só para testes: zera o estado do limite. */
export function resetLimits() {
  calls.clear();
  busyUsers.clear();
  inFlight = 0;
}

export type CallResult = { ok: true; text: string } | { ok: false; error: string };
export type CompleteFn = (turns: AiTurn[], o: { temperature: number; maxTokens: number }) => Promise<CallResult>;

export type StudioAiResult =
  | { ok: true; scripts: RecordingScript[]; warnings: string[] }
  | { ok: false; code: "desligado" | LimitCode | "timeout" | "indisponivel" | "incompleta" };

/**
 * Gera os roteiros. Modo “dez”: um por preset aplicável (mesma lista do modelo local); presets recusados
 * na validação recebem UMA nova tentativa. Modo “variacao”: uma nova versão do mesmo preset, diferente das
 * anteriores (até 2 tentativas). Sem resultado válido = erro (o navegador mantém o que já tinha).
 */
export async function runGeneration(userKey: string, req: ScriptRequest, limits: RunLimits, complete: CompleteFn): Promise<StudioAiResult> {
  const limited = takeSlot(userKey, limits);
  if (limited) return { ok: false, code: limited };
  const started = Date.now();
  const angles = requestedAngles(req);
  const got = new Map<string, RecordingScript>();
  let lastError: string | null = null;
  try {
    let pending = angles;
    for (let attempt = 0; attempt < 2 && pending.length > 0; attempt++) {
      const r = await complete(buildScriptMessages(req, pending), {
        // Variação vem das instruções (EVITAR + nova abordagem); temperatura alta demais quebra o JSON.
        temperature: req.mode === "dez" ? (attempt ? 0.85 : 0.95) : attempt ? 0.9 : 1.05,
        maxTokens: Math.min(4000, 380 * pending.length + 300),
      });
      if (!r.ok) {
        lastError = r.error;
        if (r.error === "timeout" || r.error === "auth" || r.error === "budget" || r.error === "rate_limited") break;
        continue;
      }
      const parsed = parseAiScripts(r.text, req, pending);
      if (!parsed.ok) {
        lastError = parsed.reason;
        continue;
      }
      for (const s of parsed.scripts) got.set(s.angle, s);
      pending = parsed.invalid;
    }
    const scripts = angles.map((a) => got.get(a)).filter((s): s is RecordingScript => !!s);
    console.info(JSON.stringify({ evt: "estudio.ia", mode: req.mode, pedidos: angles.length, validos: scripts.length, ms: Date.now() - started, erro: lastError }));
    if (scripts.length !== angles.length) {
      return { ok: false, code: lastError === "timeout" ? "timeout" : lastError && !["json", "vazio"].includes(lastError) ? "indisponivel" : "incompleta" };
    }
    return { ok: true, scripts, warnings: req.mode === "dez" ? briefWarnings(req.brief) : [] };
  } finally {
    releaseSlot(userKey);
  }
}
