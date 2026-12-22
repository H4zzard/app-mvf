"use server";
/**
 * Votação de presença nas lives (D203). Cada Action REAUTORIZA: sessão de conta real; a live precisa existir, estar
 * visível e “Agendada” na configuração atual (Storage); o banco confere a turma SCALE (só ela vota) e o acesso ativo.
 * O navegador manda só o id da live e o voto.
 */
import { getViewer } from "@/lib/auth/viewer";
import { LIVE_ID_RE } from "@/lib/lives/rules";
import { rsvpOpen, type RsvpView } from "@/lib/lives/rsvp";
import { rsvpList, rsvpSet, type RsvpError } from "@/lib/lives/rsvp-server";
import { readLivesConfig } from "@/lib/lives/server";

export type RsvpResult = { ok: true; rsvp: RsvpView } | { ok: false; error: RsvpError | "fechada" };

async function visibleLive(id: unknown) {
  if (typeof id !== "string" || !LIVE_ID_RE.test(id)) return null;
  const viewer = await getViewer();
  if (viewer.kind !== "member") return null;
  const c = await readLivesConfig();
  if (!c.ok) return null;
  return c.config.lives.find((l) => l.id === id && l.visible) ?? null;
}

export async function rsvpVoteAction(liveId: unknown, going: unknown): Promise<RsvpResult> {
  if (typeof going !== "boolean") return { ok: false, error: "invalida" };
  const live = await visibleLive(liveId);
  if (!live) return { ok: false, error: "sem_acesso" };
  if (!rsvpOpen(live.status)) return { ok: false, error: "fechada" };
  return rsvpSet(live.id, going);
}

export async function rsvpListAction(liveId: unknown): Promise<RsvpResult> {
  const live = await visibleLive(liveId);
  if (!live) return { ok: false, error: "sem_acesso" };
  return rsvpList(live.id);
}
