import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { parseRsvp, type RsvpView } from "./rsvp.ts";
import { LIVE_ID_RE } from "./rules.ts";

/**
 * Votação de presença (D203) com a SESSÃO da própria pessoa (nunca service role). O banco decide quem vota (turma
 * SCALE) e quem vê os nomes de “Não vou” (equipe). Função ausente (migration não aplicada) = “inativa”.
 */
export type RsvpError = "inativa" | "sem_acesso" | "invalida" | "falha";

function mapError(e: { code?: string; message?: string }): RsvpError {
  if (e.code === "PGRST202" || e.code === "42883" || /Could not find the function/i.test(e.message ?? "")) return "inativa";
  if (e.code === "42501" || e.code === "28000") return "sem_acesso";
  if (e.code === "22023") return "invalida";
  console.error("[lives] falha na votação", { code: e.code ?? "?" });
  return "falha";
}

export async function rsvpList(liveId: string): Promise<{ ok: true; rsvp: RsvpView } | { ok: false; error: RsvpError }> {
  if (!LIVE_ID_RE.test(liveId)) return { ok: false, error: "invalida" };
  const db = await createSupabaseServerClient();
  const { data, error } = await db.rpc("live_rsvp_list", { p_live: liveId });
  if (error) return { ok: false, error: mapError(error) };
  const rsvp = parseRsvp(data);
  return rsvp ? { ok: true, rsvp } : { ok: false, error: "falha" };
}

export async function rsvpSet(liveId: string, going: boolean): Promise<{ ok: true; rsvp: RsvpView } | { ok: false; error: RsvpError }> {
  if (!LIVE_ID_RE.test(liveId)) return { ok: false, error: "invalida" };
  const db = await createSupabaseServerClient();
  const { data, error } = await db.rpc("live_rsvp_set", { p_live: liveId, p_going: going });
  if (error) return { ok: false, error: mapError(error) };
  const rsvp = parseRsvp(data);
  return rsvp ? { ok: true, rsvp } : { ok: false, error: "falha" };
}

/** Resultados de várias lives de uma vez (até 30). Live com erro fica de fora; função ausente = null (inativa). */
export async function rsvpMany(liveIds: readonly string[]): Promise<Record<string, RsvpView> | null> {
  const out: Record<string, RsvpView> = {};
  const results = await Promise.all(liveIds.slice(0, 30).map(async (id) => [id, await rsvpList(id)] as const));
  for (const [id, r] of results) {
    if (r.ok) out[id] = r.rsvp;
    else if (r.error === "inativa") return null;
  }
  return out;
}
