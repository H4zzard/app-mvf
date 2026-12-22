"use server";

import { checkMessage, checkName, isChannelId } from "@/lib/comunidade/rules";
import { communityFeed, communityHide, communityPost, communitySetName, type CommunityError } from "@/lib/comunidade/server";
import type { CommunityMessage } from "@/lib/comunidade/rules";

/**
 * Actions da Comunidade real (D201). Cada uma reautoriza no servidor (sessão da própria pessoa) e o banco confere de
 * novo acesso, turma e papel. O navegador só manda canal, texto e um id de pedido; nunca autor, turma ou tag.
 */
export type FeedResult = { ok: true; messages: CommunityMessage[]; hasMore: boolean } | { ok: false; error: CommunityError };
export type SendResult = { ok: true } | { ok: false; error: CommunityError | "vazia" | "longa" | "sensivel"; found?: string[] };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function feedAction(channel: string, before: number | null): Promise<FeedResult> {
  if (!isChannelId(channel)) return { ok: false, error: "invalida" };
  if (before !== null && !(Number.isSafeInteger(before) && before > 0)) return { ok: false, error: "invalida" };
  return communityFeed(channel, before);
}

export async function sendAction(channel: string, text: string, requestId: string): Promise<SendResult> {
  if (!isChannelId(channel) || typeof text !== "string" || !UUID.test(requestId)) return { ok: false, error: "invalida" };
  const c = checkMessage(text);
  if (!c.ok) return { ok: false, error: c.error, found: c.found };
  return communityPost(channel, c.body, requestId);
}

export async function hideAction(id: number): Promise<{ ok: true } | { ok: false; error: CommunityError }> {
  if (!Number.isSafeInteger(id) || id <= 0) return { ok: false, error: "invalida" };
  return communityHide(id);
}

export async function setNameAction(name: string): Promise<{ ok: true; name: string } | { ok: false; error: CommunityError }> {
  const c = typeof name === "string" ? checkName(name) : ({ ok: false } as const);
  if (!c.ok) return { ok: false, error: "invalida" };
  return communitySetName(c.name);
}
