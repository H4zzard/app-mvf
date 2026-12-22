/**
 * Votação de presença nas lives (D203). Módulo PURO: formato da resposta do banco (`live_rsvp_list`/`live_rsvp_set`).
 * Só a turma SCALE vota; todas com acesso veem quem confirmou (nome + tag); só a equipe vê quem respondeu “Não vou”.
 * Votação aberta só enquanto a live está “Agendada” (o servidor confere no Storage antes de votar).
 */
export type VoterTag = "equipe" | "scale" | null;

export interface Voter {
  name: string;
  tag: VoterTag;
}

export interface RsvpView {
  goingCount: number;
  notGoingCount: number;
  going: Voter[];
  /** Só para a equipe; `null` para as alunas. */
  notGoing: Voter[] | null;
  /** Meu voto (true = vou, false = não vou, null = não votei). */
  mine: boolean | null;
  canVote: boolean;
  staff: boolean;
}

const count = (v: unknown) => (typeof v === "number" && Number.isInteger(v) && v >= 0 ? v : 0);

function voters(v: unknown): Voter[] {
  if (!Array.isArray(v)) return [];
  return v.flatMap((x) => {
    if (!x || typeof x !== "object") return [];
    const r = x as Record<string, unknown>;
    const name = typeof r.name === "string" && r.name.trim() ? r.name.trim().slice(0, 60) : "Aluna MVF";
    return [{ name, tag: r.tag === "equipe" || r.tag === "scale" ? r.tag : null }];
  });
}

/** Resposta do banco → visão da tela (fail-closed: formato estranho = null). */
export function parseRsvp(data: unknown): RsvpView | null {
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;
  const d = data as Record<string, unknown>;
  return {
    goingCount: count(d.going_count),
    notGoingCount: count(d.not_going_count),
    going: voters(d.going),
    notGoing: d.staff === true && Array.isArray(d.not_going) ? voters(d.not_going) : null,
    mine: typeof d.mine === "boolean" ? d.mine : null,
    canVote: d.can_vote === true,
    staff: d.staff === true,
  };
}

/** Votação aberta para esta live? (só “Agendada”). */
export const rsvpOpen = (status: string) => status === "agendada";

export const confirmedLabel = (n: number) => (n === 0 ? "Ninguém confirmou ainda" : n === 1 ? "1 confirmada" : `${n} confirmadas`);
