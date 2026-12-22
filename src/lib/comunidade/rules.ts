/**
 * Comunidade REAL (Tribo): avisos da turma (MVF ou MVF SCALE, D201) + Lives (D202). Módulo PURO (imports `.ts`).
 *
 * Regras (o banco confere de novo em `community_*`; isto só decide a tela e valida antes de enviar):
 * - O chat geral saiu da tela (D202). O canal continua no banco (histórico), mas o app não lê nem escreve nele.
 * - “Avisos MVF” / “Avisos MVF SCALE” (D203): a turma MVF vê só o MVF; a turma SCALE vê OS DOIS (tudo do SCALE e do
 *   MVF); a equipe vê os dois. Só quem tem a tag da equipe (admin, especialista, suporte, moderação) publica aviso.
 * - Aba “Lives” para todas (quem entra é decidido no servidor, `src/lib/lives`).
 * - Tag “Equipe MVF” ao lado do nome de quem é da equipe (e “SCALE” para a turma SCALE).
 * - Mensagem com senha, código, CPF ou cartão é recusada antes de sair do aparelho (mesma regra dos tickets).
 */
import type { TurmaId } from "../../config/turmas.ts";
import { sensitiveFindings } from "../support/tickets.ts";

export type ChannelId = "avisos-mvf" | "avisos-scale";

export interface Channel {
  id: ChannelId;
  label: string;
  description: string;
  /** Turma que enxerga o canal (null = todas). */
  turma: TurmaId | null;
  /** Só a equipe publica. */
  announcements: boolean;
}

export const CHANNELS: readonly Channel[] = [
  { id: "avisos-mvf", label: "Avisos MVF", description: "Avisos oficiais da equipe para a turma MVF.", turma: "mvf", announcements: true },
  { id: "avisos-scale", label: "Avisos SCALE", description: "Avisos oficiais da equipe para a turma MVF SCALE.", turma: "scale", announcements: true },
];

export const isChannelId = (v: unknown): v is ChannelId => CHANNELS.some((c) => c.id === v);

export interface CommunityMe {
  turma: TurmaId | null;
  /** Equipe (admin, especialista, suporte, moderação): vê os dois canais de avisos e publica avisos (D203). */
  staff: boolean;
  canAnnounce: boolean;
  canModerate: boolean;
  name: string | null;
}

/** Canais de avisos que a pessoa enxerga: MVF → só MVF; SCALE e equipe → os dois (D203). Sem turma → nenhum. */
export function visibleChannels(me: Pick<CommunityMe, "turma" | "staff">): Channel[] {
  return CHANNELS.filter((c) => me.staff || me.turma === "scale" || (c.turma === "mvf" && me.turma === "mvf"));
}

export function canPost(channel: Channel, me: Pick<CommunityMe, "canAnnounce">): boolean {
  return channel.announcements ? me.canAnnounce : true;
}

/** Abas da Tribo: Lives (todas) e os avisos que a pessoa enxerga. */
export type CommunityTab = "lives" | ChannelId;
export const LIVES_TAB = { id: "lives" as const, label: "Lives", description: "Lives com a equipe MVF. Todas veem a agenda; a turma MVF SCALE entra ao vivo." };

/** Aba pedida pela URL (`?canal=`), se ela enxerga; senão Lives. */
export function pickTab(requested: string | null | undefined, me: Pick<CommunityMe, "turma" | "staff">): CommunityTab {
  if (requested === "lives") return "lives";
  return visibleChannels(me).find((c) => c.id === requested)?.id ?? "lives";
}

/** Canal de avisos da turma (para o atalho do Início e da Central). */
export const announcementChannelFor = (turma: TurmaId | null): ChannelId | null => (turma === "scale" ? "avisos-scale" : turma === "mvf" ? "avisos-mvf" : null);

export const MESSAGE_MAX = 1000;
export const NAME_MIN = 2;
export const NAME_MAX = 40;

export type MessageCheck = { ok: true; body: string } | { ok: false; error: "vazia" | "longa" | "sensivel"; found?: string[] };

/** Limpa (espaços, linhas em branco repetidas) e valida a mensagem. */
export function checkMessage(text: string): MessageCheck {
  const body = text
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (!body) return { ok: false, error: "vazia" };
  if (body.length > MESSAGE_MAX) return { ok: false, error: "longa" };
  const found = sensitiveFindings(body);
  if (found.length) return { ok: false, error: "sensivel", found };
  return { ok: true, body };
}

/** Nome que aparece na comunidade (escolhido pela aluna). Sem e-mail, sem @, sem link. */
export function checkName(text: string): { ok: true; name: string } | { ok: false } {
  const name = text.replace(/\s+/g, " ").trim();
  if (name.length < NAME_MIN || name.length > NAME_MAX) return { ok: false };
  if (/[@<>]|https?:|www\./i.test(name)) return { ok: false };
  return { ok: true, name };
}

export type AuthorTag = "equipe" | "scale" | null;
export const TAG_LABEL: Record<Exclude<AuthorTag, null>, string> = { equipe: "Equipe MVF", scale: "SCALE" };

export interface CommunityMessage {
  id: number;
  channel: ChannelId;
  body: string;
  createdAt: string;
  authorName: string;
  tag: AuthorTag;
  mine: boolean;
  canHide: boolean;
}

const str = (v: unknown) => (typeof v === "string" ? v : null);

/** Resposta de `community_me` (fail-closed: formato estranho = sem acesso). */
export function parseMe(data: unknown): CommunityMe | null {
  if (!data || typeof data !== "object") return null;
  const d = data as Record<string, unknown>;
  const turma = d.turma === "mvf" || d.turma === "scale" ? d.turma : null;
  return { turma, staff: d.staff === true, canAnnounce: d.can_announce === true, canModerate: d.can_moderate === true, name: str(d.name) };
}

/** Linhas de `community_feed` → mensagens em ordem cronológica. Linha inválida é descartada. */
export function parseFeed(data: unknown): CommunityMessage[] {
  if (!Array.isArray(data)) return [];
  const out: CommunityMessage[] = [];
  for (const r of data) {
    if (!r || typeof r !== "object") continue;
    const m = r as Record<string, unknown>;
    const id = typeof m.id === "number" ? m.id : Number(m.id);
    if (!Number.isSafeInteger(id) || !isChannelId(m.channel) || !str(m.body) || !str(m.created_at)) continue;
    out.push({
      id,
      channel: m.channel,
      body: m.body as string,
      createdAt: m.created_at as string,
      authorName: str(m.author_name)?.trim() || "Aluna MVF",
      tag: m.tag === "equipe" || m.tag === "scale" ? m.tag : null,
      mine: m.mine === true,
      canHide: m.can_hide === true,
    });
  }
  return out.sort((a, b) => a.id - b.id);
}

/**
 * Junta a página mais recente (vinda do servidor) com o que já está na tela: mensagens a partir da mais antiga da
 * página são substituídas pela página (some o que foi ocultado), as mais antigas carregadas antes ficam.
 */
export function mergeLatest(current: readonly CommunityMessage[], latest: readonly CommunityMessage[]): CommunityMessage[] {
  // Página mais recente vazia = canal sem mensagens visíveis.
  if (latest.length === 0) return [];
  const floor = latest[0].id;
  return [...current.filter((m) => m.id < floor), ...latest];
}

/** Mais antigas (botão “Ver mensagens anteriores”) entram antes, sem duplicar. */
export function mergeOlder(current: readonly CommunityMessage[], older: readonly CommunityMessage[]): CommunityMessage[] {
  const ids = new Set(current.map((m) => m.id));
  return [...older.filter((m) => !ids.has(m.id)), ...current];
}
