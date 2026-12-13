/**
 * Lives OFICIAIS cadastradas na Gestão (D192). PURO. Datas no horário de Brasília (America/Sao_Paulo, sem horário
 * de verão desde 2019): a equipe informa data e hora; o app guarda com o fuso -03:00.
 * Nada de exemplo aqui: só o que a equipe publicou. Cancelada continua visível como “Cancelada”.
 */
import { eventPhase, type CommunityEvent, type EventKind, type EventPhase } from "../events/schedule.ts";

export const LIVE_TIME_ZONE = "America/Sao_Paulo";
export const LIVE_KINDS: EventKind[] = ["live", "plantao", "encontro"];

export interface OfficialLive {
  id: string;
  title: string;
  kind: EventKind;
  host: string;
  description: string;
  /** AAAA-MM-DD (horário de Brasília). */
  date: string;
  /** HH:MM (24 h). */
  time: string;
  durationMin: number;
  streamUrl: string | null;
  replayUrl: string | null;
  /** Gravação só aparece com autorização explícita. */
  replayAuthorized: boolean;
  cancelled: boolean;
  /** Marcar como encerrada antes do horário previsto terminar. */
  ended: boolean;
}

export type LivePhase = EventPhase | "cancelada";

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
export const LIVE_ID_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function isHttpsUrl(v: unknown): v is string {
  if (typeof v !== "string" || v.length > 500) return false;
  try {
    const u = new URL(v);
    return u.protocol === "https:" && !!u.hostname && !u.username && !u.password;
  } catch {
    return false;
  }
}

export const liveStartsAt = (l: Pick<OfficialLive, "date" | "time">) => `${l.date}T${l.time}:00-03:00`;

export function parseLive(raw: unknown, id?: string): { live: OfficialLive | null; errors: string[] } {
  const e: string[] = [];
  if (!isObj(raw)) return { live: null, errors: ["Live precisa ser um objeto."] };
  const lid = typeof raw.id === "string" ? raw.id : id ?? "";
  if (!LIVE_ID_RE.test(lid) || lid.length > 80) e.push("ID inválido (minúsculas, números e hífen).");
  if (id && lid !== id) e.push("ID não pode mudar.");
  const txt = (k: string, min: number, max: number) => {
    const v = typeof raw[k] === "string" ? (raw[k] as string).trim() : "";
    if (v.length < min) e.push(min > 0 ? `${k}: obrigatório.` : `${k}: inválido.`);
    if (v.length > max) e.push(`${k}: até ${max} caracteres.`);
    return v;
  };
  const title = txt("title", 3, 100);
  const host = txt("host", 2, 80);
  const description = txt("description", 0, 1500);
  const kind = LIVE_KINDS.includes(raw.kind as EventKind) ? (raw.kind as EventKind) : (e.push("kind: live, plantão ou encontro."), "live");
  const date = typeof raw.date === "string" && DATE_RE.test(raw.date) && !Number.isNaN(Date.parse(`${raw.date}T00:00:00Z`)) ? raw.date : (e.push("date: data AAAA-MM-DD."), "");
  const time = typeof raw.time === "string" && TIME_RE.test(raw.time) ? raw.time : (e.push("time: hora HH:MM."), "");
  const durationMin = Number.isInteger(raw.durationMin) && (raw.durationMin as number) >= 10 && (raw.durationMin as number) <= 480 ? (raw.durationMin as number) : (e.push("durationMin: entre 10 e 480 minutos."), 60);
  const url = (k: string) => {
    const v = raw[k];
    if (v === null || v === undefined || v === "") return null;
    if (!isHttpsUrl(v)) return e.push(`${k}: link https completo.`), null;
    return v;
  };
  const streamUrl = url("streamUrl");
  const replayUrl = url("replayUrl");
  const bool = (k: string) => (typeof raw[k] === "boolean" ? (raw[k] as boolean) : (e.push(`${k}: sim ou não.`), false));
  const replayAuthorized = bool("replayAuthorized");
  const cancelled = bool("cancelled");
  const ended = bool("ended");
  if (replayAuthorized && !replayUrl) e.push("Gravação autorizada precisa do link da gravação.");
  if (e.length) return { live: null, errors: e };
  return { live: { id: lid, title, kind, host, description, date, time, durationMin, streamUrl, replayUrl, replayAuthorized, cancelled, ended }, errors: [] };
}

/** Mesma regra de fases da agenda (`eventPhase`), com “cancelada” por cima. */
export function toCommunityEvent(l: OfficialLive): CommunityEvent {
  return {
    id: l.id,
    title: l.title,
    kind: l.kind,
    host: l.host,
    description: l.description,
    topics: [],
    schedule: { status: "agendado", startsAt: liveStartsAt(l), timeZone: LIVE_TIME_ZONE, durationMin: l.durationMin },
    streamUrl: l.streamUrl,
    ended: l.ended,
    replay: null,
    replayAuthorized: l.replayAuthorized,
    materialIds: [],
    lessonIds: [],
    audience: "todas",
    origin: "oficial",
  };
}

export function livePhase(l: OfficialLive, nowMs: number): LivePhase {
  return l.cancelled ? "cancelada" : eventPhase(toCommunityEvent(l), nowMs);
}

/** O que a aluna vê: link da transmissão só agendada/ao vivo; gravação só encerrada e autorizada. */
export function liveLinks(l: OfficialLive, nowMs: number): { stream: string | null; replay: string | null } {
  const p = livePhase(l, nowMs);
  return {
    stream: (p === "agendado" || p === "ao_vivo") && l.streamUrl ? l.streamUrl : null,
    replay: p === "encerrado" && l.replayAuthorized && l.replayUrl ? l.replayUrl : null,
  };
}

export function splitLives(lives: readonly OfficialLive[], nowMs: number): { upcoming: OfficialLive[]; past: OfficialLive[] } {
  const at = (l: OfficialLive) => Date.parse(liveStartsAt(l));
  const isPast = (l: OfficialLive) => {
    const p = livePhase(l, nowMs);
    return p === "encerrado" || (p === "cancelada" && at(l) + l.durationMin * 60_000 <= nowMs);
  };
  return {
    upcoming: lives.filter((l) => !isPast(l)).sort((a, b) => at(a) - at(b)),
    past: lives.filter(isPast).sort((a, b) => at(b) - at(a)),
  };
}
