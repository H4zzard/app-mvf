import "server-only";
/**
 * Controle PERSISTENTE de consumo do Estúdio IA (D193), no Supabase: `studio_ai_begin` reserva o pedido
 * (atômico entre todas as instâncias da Vercel) e `studio_ai_finish` fecha com o resultado. Só o servidor chama,
 * com a service role (`src/lib/supabase/admin.ts`), DEPOIS de `studioAccess()` conferir sessão e acesso ativo.
 * O registro não tem texto, briefing, e-mail nem nome. Banco fora do ar ou função ausente = IA desligada para
 * alunas reais (falha fechada; o modelo local continua).
 */
import { randomUUID } from "node:crypto";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { Limiter, LimitCode } from "./run";

type Env = Record<string, string | undefined>;
const intEnv = (v: string | undefined, def: number) => {
  const n = Number.parseInt((v ?? "").trim(), 10);
  return Number.isFinite(n) && n > 0 ? n : def;
};

/** Limites configuráveis pelo servidor (o banco ainda prende cada um numa faixa segura). */
export function readUsageLimits(env: Env = process.env) {
  return {
    por_minuto: intEnv(env.MVF_ESTUDIO_AI_POR_MINUTO, 4),
    por_dia: intEnv(env.MVF_ESTUDIO_AI_POR_DIA, 40),
    simultaneas: intEnv(env.MVF_ESTUDIO_AI_SIMULTANEAS, 8),
    global_por_dia: intEnv(env.MVF_ESTUDIO_AI_GLOBAL_POR_DIA, 3000),
    pausa_erros: intEnv(env.MVF_ESTUDIO_AI_PAUSA_ERROS, 5),
    expira_s: 180,
  };
}

const KNOWN: readonly string[] = ["ocupado", "limite_minuto", "limite_dia", "sobrecarga", "duplicado", "limite_global", "pausa_provedor", "sem_acesso"];
const isMissingFunction = (e: { code?: string; message?: string }) => e.code === "PGRST202" || e.code === "42883" || /Could not find the function/i.test(e.message ?? "");

export function persistentLimiter(userId: string, mode: "dez" | "variacao", requested: number, requestId: string | null): Limiter {
  return {
    async acquire() {
      const db = createSupabaseAdminClient();
      if (!db) return { ok: false, code: "desligado" };
      const request = requestId ?? randomUUID();
      const { data, error } = await db.rpc("studio_ai_begin", { p_user: userId, p_request: request, p_mode: mode, p_requested: requested, p_limits: readUsageLimits() });
      if (error) {
        console.error(JSON.stringify({ evt: "estudio.ia.consumo", erro: isMissingFunction(error) ? "funcao_ausente" : "banco" }));
        if (isMissingFunction(error)) markUsageStore(false);
        return { ok: false, code: "desligado" };
      }
      const r = data as { ok?: boolean; code?: string } | null;
      if (!r?.ok) return { ok: false, code: (KNOWN.includes(r?.code ?? "") ? r!.code : "sobrecarga") as LimitCode };
      return {
        ok: true,
        release: async (o) => {
          const { error: e } = await db.rpc("studio_ai_finish", { p_user: userId, p_request: request, p_status: o.status, p_code: o.code, p_valid: o.valid, p_duration_ms: o.ms });
          if (e) console.error(JSON.stringify({ evt: "estudio.ia.consumo", erro: "fechar" }));
        },
      };
    },
  };
}

/* O controle existe neste banco? (cache curto por instância: liga sozinho depois que a migration é aplicada) */
let ready: { value: boolean; at: number } | null = null;
const TTL_MS = 60_000;
function markUsageStore(value: boolean) {
  ready = { value, at: Date.now() };
}

export async function usageStoreReady(): Promise<boolean> {
  if (ready && Date.now() - ready.at < TTL_MS) return ready.value;
  const db = createSupabaseAdminClient();
  if (!db) return false;
  const { data, error } = await db.rpc("studio_ai_schema_version");
  if (error) {
    // Erro transitório não fica em cache (tenta de novo na próxima tela); função ausente fica.
    if (isMissingFunction(error)) markUsageStore(false);
    return false;
  }
  markUsageStore(Number(data) >= 1);
  return Number(data) >= 1;
}
