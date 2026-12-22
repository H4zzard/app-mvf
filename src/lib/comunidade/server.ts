import "server-only";
import { cache } from "react";
import { getViewer } from "@/lib/auth/viewer";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isChannelId, parseFeed, parseMe, type ChannelId, type CommunityMe, type CommunityMessage } from "./rules.ts";

/**
 * Comunidade real (D201) no servidor. SEMPRE com a sessão da própria pessoa (nunca service role): o banco confere
 * `auth.uid()`, acesso ativo, turma e papel em cada função `community_*`. Sem a migration 20261222120000 → `inativa`
 * (a tela mostra “Em breve”; nunca um chat vazio como se fosse real).
 */
export type CommunityError = "inativa" | "sem_acesso" | "falha" | "limite" | "invalida" | "nao_encontrada";

const missing = (e: { code?: string; message?: string }) =>
  e.code === "PGRST202" || e.code === "42883" || /Could not find the function/i.test(e.message ?? "");

function mapError(e: { code?: string; message?: string }): CommunityError {
  if (missing(e)) return "inativa";
  if (e.code === "42501" || e.code === "28000") return "sem_acesso";
  if (e.code === "54000" || /rate_limited/.test(e.message ?? "")) return "limite";
  if (e.code === "22023") return "invalida";
  if (e.code === "P0002") return "nao_encontrada";
  return "falha";
}

async function client() {
  const viewer = await getViewer();
  if (viewer.kind !== "member") return null;
  return createSupabaseServerClient();
}

/** Uma leitura por requisição (React `cache`): a Tribo, as aulas e o Perfil reaproveitam. */
export const communityMe = cache(async (): Promise<{ ok: true; me: CommunityMe } | { ok: false; error: CommunityError }> => {
  const db = await client();
  if (!db) return { ok: false, error: "sem_acesso" };
  const { data, error } = await db.rpc("community_me");
  if (error) return { ok: false, error: mapError(error) };
  const me = parseMe(data);
  return me ? { ok: true, me } : { ok: false, error: "falha" };
});

export const FEED_PAGE = 50;

export async function communityFeed(channel: ChannelId, before: number | null, limit: number = FEED_PAGE): Promise<{ ok: true; messages: CommunityMessage[]; hasMore: boolean } | { ok: false; error: CommunityError }> {
  if (!isChannelId(channel)) return { ok: false, error: "invalida" };
  const db = await client();
  if (!db) return { ok: false, error: "sem_acesso" };
  const { data, error } = await db.rpc("community_feed", { p_channel: channel, p_before: before, p_limit: limit });
  if (error) return { ok: false, error: mapError(error) };
  const messages = parseFeed(data);
  return { ok: true, messages, hasMore: messages.length >= limit };
}

export async function communityPost(channel: ChannelId, body: string, requestId: string): Promise<{ ok: true } | { ok: false; error: CommunityError }> {
  const db = await client();
  if (!db) return { ok: false, error: "sem_acesso" };
  const { error } = await db.rpc("community_post", { p_channel: channel, p_body: body, p_request: requestId });
  return error ? { ok: false, error: mapError(error) } : { ok: true };
}

export async function communityHide(id: number): Promise<{ ok: true } | { ok: false; error: CommunityError }> {
  const db = await client();
  if (!db) return { ok: false, error: "sem_acesso" };
  const { error } = await db.rpc("community_hide", { p_id: id });
  return error ? { ok: false, error: mapError(error) } : { ok: true };
}

export async function communitySetName(name: string): Promise<{ ok: true; name: string } | { ok: false; error: CommunityError }> {
  const db = await client();
  if (!db) return { ok: false, error: "sem_acesso" };
  const { data, error } = await db.rpc("community_set_name", { p_name: name });
  if (error) return { ok: false, error: mapError(error) };
  const saved = (data as { name?: unknown } | null)?.name;
  return typeof saved === "string" ? { ok: true, name: saved } : { ok: false, error: "falha" };
}
