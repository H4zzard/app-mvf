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

/* ----------------------------- Limite de uso ----------------------------- */
/*
 * D193: para alunas reais o limite é o do BANCO (`studio_ai_begin`/`studio_ai_finish`, atômico entre instâncias;
 * ver `src/lib/studio-ai/usage.ts`). O limitador em memória abaixo fica só para a demo local e os testes.
 */

export type LimitCode = "ocupado" | "limite_minuto" | "limite_dia" | "sobrecarga" | "duplicado" | "limite_global" | "pausa_provedor" | "sem_acesso";

export interface UsageOutcome {
  status: "ok" | "erro";
  /** Código do erro (sem texto): timeout, auth, budget, rate_limited, unavailable, invalid, json, vazio… */
  code: string | null;
  valid: number;
  ms: number;
}

export type Acquired = { ok: true; release: (o: UsageOutcome) => Promise<void> } | { ok: false; code: LimitCode | "desligado" };

/** Reserva (e depois fecha) um pedido de geração. */
export interface Limiter {
  acquire(): Promise<Acquired>;
}

const calls = new Map<string, number[]>();
let inFlight = 0;
const MAX_IN_FLIGHT = 8;
const busyUsers = new Set<string>();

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

/** Limitador em memória da instância (demo local / testes). */
export function memoryLimiter(userKey: string, cfg: RunLimits): Limiter {
  return {
    async acquire() {
      const code = takeSlot(userKey, cfg);
      if (code) return { ok: false, code };
      return { ok: true, release: async () => releaseSlot(userKey) };
    },
  };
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

const PROVIDER_STOP = ["timeout", "auth", "budget", "rate_limited"];

/**
 * Gera os roteiros. Modo “dez”: um por preset aplicável (mesma lista do modelo local); presets recusados
 * na validação recebem UMA nova tentativa. Modo “variacao”: uma nova versão do mesmo preset, diferente das
 * anteriores (até 2 tentativas). Sem resultado válido = erro (o navegador mantém o que já tinha).
 */
export async function runGeneration(
  userKey: string,
  req: ScriptRequest,
  limits: RunLimits,
  complete: CompleteFn,
  limiter: Limiter = memoryLimiter(userKey, limits),
): Promise<StudioAiResult> {
  const slot = await limiter.acquire();
  if (!slot.ok) return { ok: false, code: slot.code };
  const started = Date.now();
  let outcome: UsageOutcome = { status: "erro", code: "interrompido", valid: 0, ms: 0 };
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
        if (PROVIDER_STOP.includes(r.error)) break;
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
    const ms = Date.now() - started;
    if (scripts.length !== angles.length) {
      outcome = { status: "erro", code: lastError ?? "incompleta", valid: scripts.length, ms };
      return { ok: false, code: lastError === "timeout" ? "timeout" : lastError && !["json", "vazio"].includes(lastError) ? "indisponivel" : "incompleta" };
    }
    outcome = { status: "ok", code: null, valid: scripts.length, ms };
    return { ok: true, scripts, warnings: req.mode === "dez" ? briefWarnings(req.brief) : [] };
  } finally {
    // Fecha a reserva com o resultado (sem texto). Falha ao registrar nunca derruba a resposta da aluna:
    // a reserva expira sozinha no banco.
    await slot.release({ ...outcome, ms: outcome.ms || Date.now() - started }).catch(() => undefined);
  }
}
