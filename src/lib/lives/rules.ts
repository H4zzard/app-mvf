/**
 * Lives da Tribo (D202). Módulo PURO (sem React, sem rede, sem `Date` implícito): formato da configuração, validação
 * do que a equipe preenche na Gestão e o que cada aluna recebe.
 *
 * - A equipe (admin e especialista, `content:edit`) cadastra cada live: título, descrição, data e hora, miniatura
 *   (thumb), link da transmissão e, depois, link da gravação. A situação é escolhida À MÃO: Agendada, Ao vivo agora
 *   ou Encerrada (live atrasa ou passa do horário; o relógio não decide).
 * - Todas as alunas VEEM as lives. Só a turma MVF SCALE (e a equipe) ENTRA: para as outras, o servidor nunca manda
 *   o link (`livesForViewer` com `canEnter = false` zera os links) e a tela mostra o convite do SCALE.
 * - Convite do SCALE: link de compra com desconto de aluna e um texto curto, preenchidos por um admin
 *   (`content:publish`). Sem link cadastrado, o convite leva ao canal oficial da equipe. Nada de preço inventado.
 */
import { imageInfo, isBannerMime, type BannerMime, type ImageInfo } from "../banners/rules.ts";

export { imageInfo, isBannerMime, type BannerMime, type ImageInfo };

export const LIVES_MAX = 30;
export const LIVE_TITLE_MAX = 100;
export const LIVE_DESCRIPTION_MAX = 600;
export const OFFER_NOTE_MAX = 200;
export const URL_MAX = 500;
export const THUMB_MAX_BYTES = 3 * 1024 * 1024;
/** Miniatura 16:9 (a mesma proporção do YouTube). Proporção conferida com tolerância de 4%. */
export const THUMB_SPEC = { width: 1280, height: 720, ratio: 16 / 9, ratioLabel: "16:9", minWidth: 640 } as const;
const RATIO_TOLERANCE = 0.04;

export const LIVE_STATUSES = ["agendada", "ao_vivo", "encerrada"] as const;
export type LiveStatus = (typeof LIVE_STATUSES)[number];
export const LIVE_STATUS_LABEL: Record<LiveStatus, string> = { agendada: "Agendada", ao_vivo: "Ao vivo agora", encerrada: "Encerrada" };

export interface LiveThumb {
  key: string;
  width: number;
  height: number;
}

export interface LiveEntry {
  /** `lv-` + 12 hexadecimais, criado no servidor. Nunca muda. */
  id: string;
  /** Aparece para as alunas (exige título e miniatura). */
  visible: boolean;
  status: LiveStatus;
  title: string;
  description: string;
  /** AAAA-MM-DD e HH:MM, horário de Brasília. Opcionais (live “data a confirmar”). */
  date: string | null;
  time: string | null;
  thumb: LiveThumb | null;
  /** Link da transmissão (https). Obrigatório para marcar “Ao vivo agora”. */
  streamUrl: string | null;
  /** Link da gravação (https), mostrado quando a live está encerrada. */
  replayUrl: string | null;
}

export interface LiveOffer {
  /** Link de compra do MVF SCALE com desconto de aluna (https). */
  url: string | null;
  /** Texto curto escrito pela equipe (ex.: a condição do desconto). Vazio = só o texto padrão. */
  note: string;
}

export interface LivesConfig {
  schema: 1;
  revision: number;
  updatedAt: string | null;
  offer: LiveOffer;
  lives: LiveEntry[];
}

export const emptyLivesConfig = (): LivesConfig => ({ schema: 1, revision: 0, updatedAt: null, offer: { url: null, note: "" }, lives: [] });

export const newLive = (id: string): LiveEntry => ({
  id,
  visible: false,
  status: "agendada",
  title: "",
  description: "",
  date: null,
  time: null,
  thumb: null,
  streamUrl: null,
  replayUrl: null,
});

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
export const LIVE_ID_RE = /^lv-[a-f0-9]{12}$/;
export const THUMB_KEY_RE = /^lives\/lv-[a-f0-9]{12}-[a-f0-9]{16}\.(jpg|png|webp)$/;
const DATE_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Link https completo (sem usuário/senha). Devolve o link limpo ou null. */
export function safeHttpsUrl(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const v = input.trim();
  if (!v || v.length > URL_MAX || /\s/.test(v)) return null;
  try {
    const u = new URL(v);
    if (u.protocol !== "https:" || !u.hostname.includes(".") || u.username || u.password) return null;
    return u.toString();
  } catch {
    return null;
  }
}

const clean = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\r\n?/g, "\n").trim().slice(0, max) : "");
const oneLine = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

function parseThumb(v: unknown, id: string): LiveThumb | null {
  if (!isObj(v) || typeof v.key !== "string" || !THUMB_KEY_RE.test(v.key) || !v.key.startsWith(`lives/${id}-`)) return null;
  const w = Number(v.width), h = Number(v.height);
  if (!Number.isInteger(w) || !Number.isInteger(h) || w <= 0 || h <= 0) return null;
  return { key: v.key, width: w, height: h };
}

/** Exigências para a live aparecer / ficar ao vivo. Usadas na leitura (falha fechada) e na validação. */
function problemsFor(l: Pick<LiveEntry, "visible" | "status" | "title" | "thumb" | "streamUrl">): string[] {
  const e: string[] = [];
  if (l.visible) {
    if (l.title.length < 3) e.push("Escreva o título da live (pelo menos 3 letras) antes de mostrar para as alunas.");
    if (!l.thumb) e.push("Envie a miniatura (thumb) antes de mostrar para as alunas.");
  }
  if (l.status === "ao_vivo" && !l.streamUrl) e.push("Para marcar “Ao vivo agora”, coloque o link da transmissão.");
  return e;
}

/** Lê a configuração guardada. Qualquer coisa fora do formato é descartada ou fica escondida (falha fechada). */
export function parseLivesConfig(raw: unknown): LivesConfig {
  const base = emptyLivesConfig();
  if (!isObj(raw) || raw.schema !== 1) return base;
  base.revision = Number.isInteger(raw.revision) && (raw.revision as number) >= 0 ? (raw.revision as number) : 0;
  base.updatedAt = typeof raw.updatedAt === "string" ? raw.updatedAt : null;
  const offer = isObj(raw.offer) ? raw.offer : {};
  base.offer = { url: safeHttpsUrl(offer.url), note: oneLine(offer.note, OFFER_NOTE_MAX) };
  const seen = new Set<string>();
  const list = Array.isArray(raw.lives) ? raw.lives : [];
  for (const r of list) {
    if (base.lives.length >= LIVES_MAX) break;
    if (!isObj(r) || typeof r.id !== "string" || !LIVE_ID_RE.test(r.id) || seen.has(r.id)) continue;
    seen.add(r.id);
    const live: LiveEntry = {
      id: r.id,
      visible: r.visible === true,
      status: (LIVE_STATUSES as readonly unknown[]).includes(r.status) ? (r.status as LiveStatus) : "agendada",
      title: oneLine(r.title, LIVE_TITLE_MAX),
      description: clean(r.description, LIVE_DESCRIPTION_MAX),
      date: typeof r.date === "string" && DATE_RE.test(r.date) ? r.date : null,
      time: typeof r.time === "string" && TIME_RE.test(r.time) ? r.time : null,
      thumb: parseThumb(r.thumb, r.id),
      streamUrl: safeHttpsUrl(r.streamUrl),
      replayUrl: safeHttpsUrl(r.replayUrl),
    };
    if (problemsFor({ ...live, status: "agendada" }).length) live.visible = false;
    if (live.status === "ao_vivo" && !live.streamUrl) live.status = "agendada";
    base.lives.push(live);
  }
  return base;
}

export interface LiveInput {
  visible: boolean;
  status: string;
  title: string;
  description: string;
  date: string;
  time: string;
  streamUrl: string;
  replayUrl: string;
}

/** Valida o que a equipe preencheu para uma live. Mensagens prontas para a tela. */
export function applyLiveInput(current: LiveEntry, input: LiveInput): { ok: true; live: LiveEntry } | { ok: false; errors: string[] } {
  const errors: string[] = [];
  const title = oneLine(input.title, LIVE_TITLE_MAX + 1);
  if (title.length > LIVE_TITLE_MAX) errors.push(`O título pode ter até ${LIVE_TITLE_MAX} caracteres.`);
  const description = clean(input.description, LIVE_DESCRIPTION_MAX + 1);
  if (description.length > LIVE_DESCRIPTION_MAX) errors.push(`A descrição pode ter até ${LIVE_DESCRIPTION_MAX} caracteres.`);
  const status = (LIVE_STATUSES as readonly string[]).includes(input.status) ? (input.status as LiveStatus) : null;
  if (!status) errors.push("Escolha a situação da live.");
  const date = input.date.trim() || null;
  const time = input.time.trim() || null;
  if (date && !DATE_RE.test(date)) errors.push("Data inválida.");
  if (time && !TIME_RE.test(time)) errors.push("Hora inválida (use HH:MM).");
  if (time && !date) errors.push("Informe a data junto com a hora.");
  const url = (v: string, label: string) => {
    if (!v.trim()) return null;
    const ok = safeHttpsUrl(v);
    if (!ok) errors.push(`${label}: use o link completo, começando com https://.`);
    return ok;
  };
  const streamUrl = url(input.streamUrl, "Link da transmissão");
  const replayUrl = url(input.replayUrl, "Link da gravação");
  const next: LiveEntry = { ...current, visible: input.visible, status: status ?? "agendada", title, description, date, time, streamUrl, replayUrl };
  errors.push(...problemsFor(next));
  if (errors.length) return { ok: false, errors: [...new Set(errors)] };
  return { ok: true, live: next };
}

/** Valida o convite do SCALE (link de compra com desconto de aluna). */
export function applyOfferInput(input: { url: string; note: string }): { ok: true; offer: LiveOffer } | { ok: false; errors: string[] } {
  const errors: string[] = [];
  let url: string | null = null;
  if (input.url.trim()) {
    url = safeHttpsUrl(input.url);
    if (!url) errors.push("Link de compra: use o link completo, começando com https://.");
  }
  const note = input.note.replace(/\s+/g, " ").trim();
  if (note.length > OFFER_NOTE_MAX) errors.push(`O texto do convite pode ter até ${OFFER_NOTE_MAX} caracteres.`);
  if (/[<>]/.test(note)) errors.push("O texto do convite não pode ter < ou >.");
  if (errors.length) return { ok: false, errors };
  return { ok: true, offer: { url, note } };
}

/** Confere tipo, tamanho e medidas da miniatura. Devolve a mensagem para a tela ou null se ok. */
export function checkThumb(bytes: number, info: ImageInfo | null): string | null {
  if (!info) return "Formato não reconhecido. Envie JPG, PNG ou WebP.";
  if (bytes > THUMB_MAX_BYTES) return "A imagem passa de 3 MB. Exporte de novo com mais compressão (JPG ou WebP).";
  const ratio = info.width / info.height;
  if (Math.abs(ratio - THUMB_SPEC.ratio) / THUMB_SPEC.ratio > RATIO_TOLERANCE)
    return `A imagem tem ${info.width} × ${info.height} px. Use a proporção ${THUMB_SPEC.ratioLabel} (ideal ${THUMB_SPEC.width} × ${THUMB_SPEC.height} px).`;
  if (info.width < THUMB_SPEC.minWidth) return `A imagem tem ${info.width} px de largura: fica borrada. Use pelo menos ${THUMB_SPEC.minWidth} px (ideal ${THUMB_SPEC.width} × ${THUMB_SPEC.height} px).`;
  return null;
}

export const thumbExtension = (mime: BannerMime) => (mime === "image/jpeg" ? "jpg" : mime === "image/png" ? "png" : "webp");

const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const WEEKDAYS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

/** “quinta, 15 jan · 20h00 (Brasília)”; sem data = null. Calcula o dia da semana pela própria data (sem relógio). */
export function liveWhen(l: Pick<LiveEntry, "date" | "time">): string | null {
  if (!l.date) return null;
  const [y, m, d] = l.date.split("-").map(Number);
  const weekday = WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  const day = `${weekday}, ${d} ${MONTHS[m - 1]}`;
  return l.time ? `${day} · ${l.time.replace(":", "h")} (Brasília)` : day;
}

/** O que UMA aluna recebe de uma live. Sem acesso: nenhum link sai do servidor (`locked`). */
export interface LiveCard {
  id: string;
  status: LiveStatus;
  title: string;
  description: string;
  when: string | null;
  thumbKey: string;
  thumbWidth: number;
  thumbHeight: number;
  locked: boolean;
  enterUrl: string | null;
  replayUrl: string | null;
}

const ORDER: Record<LiveStatus, number> = { ao_vivo: 0, agendada: 1, encerrada: 2 };
const sortKey = (l: LiveEntry) => `${l.date ?? "9999-99-99"}T${l.time ?? "99:99"}`;

/**
 * Lives visíveis, na ordem: ao vivo, agendadas (mais próxima primeiro), encerradas (mais recente primeiro).
 * `canEnter` = turma SCALE ou equipe, decidido NO SERVIDOR. Sem acesso, os links ficam `null`.
 */
export function livesForViewer(config: LivesConfig, canEnter: boolean): LiveCard[] {
  return config.lives
    .filter((l) => l.visible && l.thumb && l.title.length >= 3)
    .sort((a, b) => ORDER[a.status] - ORDER[b.status] || (a.status === "encerrada" ? sortKey(b).localeCompare(sortKey(a)) : sortKey(a).localeCompare(sortKey(b))))
    .map((l) => ({
      id: l.id,
      status: l.status,
      title: l.title,
      description: l.description,
      when: liveWhen(l),
      thumbKey: l.thumb!.key,
      thumbWidth: l.thumb!.width,
      thumbHeight: l.thumb!.height,
      locked: !canEnter,
      enterUrl: canEnter && l.status !== "encerrada" ? l.streamUrl : null,
      replayUrl: canEnter && l.status === "encerrada" ? l.replayUrl : null,
    }));
}

/** Live acontecendo agora (para o aviso do Início). Só título e id: nenhum link. */
export function liveNow(config: LivesConfig): { id: string; title: string } | null {
  const l = config.lives.find((x) => x.visible && x.thumb && x.title.length >= 3 && x.status === "ao_vivo" && x.streamUrl);
  return l ? { id: l.id, title: l.title } : null;
}

/** Quem entra nas lives: turma SCALE ou equipe. */
export const canEnterLives = (me: { turma: string | null; staff: boolean }) => me.staff || me.turma === "scale";
