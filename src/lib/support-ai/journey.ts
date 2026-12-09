/**
 * Contexto MÍNIMO da aluna para a Nina (D173). Puro.
 *
 * O servidor descobre, com a sessão já autorizada, só a FASE da jornada (plano anterior, convite,
 * triagem SCALE, plano SCALE) e se existe plano anterior. Nada de respostas da triagem, nome,
 * comissão, renda, WhatsApp, progresso ou anotações vai ao provedor de IA.
 *
 * Com a fase, a Nina:
 *  - recebe uma nota de sistema dizendo o que existe e o que NÃO existe para a conta;
 *  - só recebe guias do app da jornada dela (`para` no guia);
 *  - nunca recebe trechos de conteúdo retido para aprovação (orientação de VPN do B01).
 */
import type { RetrievedChunk, Retriever } from "./retrieval.ts";

export type JourneyPhase = "antigo" | "convite" | "triagem" | "scale" | "desconhecido";

export interface StudentJourney {
  phase: JourneyPhase;
  /** Existe plano anterior (para a Nina saber se “Ver o meu plano anterior” existe). */
  hasOldPlan: boolean;
}

/** Para quem um guia do app vale. Ausente = todas. */
export type GuideAudience = "plano_antigo" | "scale";

export interface JourneyFacts {
  scale: "persistido" | "memoria" | "desligado";
  invite: boolean;
  hasOldProfile: boolean;
  hasOldPlan: boolean;
  scaleTriage: "nenhuma" | "rascunho" | "entregue";
  scaleRecord: boolean;
}

export function journeyOf(f: JourneyFacts): StudentJourney {
  // Fluxo antigo: o questionário respondido já monta o plano anterior. Com o SCALE, só o plano anterior
  // gravado conta (D176): questionário sem plano não tem “Ver o meu plano anterior”.
  if (f.scale !== "persistido") return { phase: "antigo", hasOldPlan: f.hasOldPlan || f.hasOldProfile };
  const hasOldPlan = f.hasOldPlan;
  if (f.scaleRecord) return { phase: "scale", hasOldPlan };
  if (f.invite) return { phase: "convite", hasOldPlan };
  return { phase: "triagem", hasOldPlan };
}

/** O guia pode ser usado para esta aluna? (`null` = demonstração/desconhecida: todos). */
export function guideVisible(audience: GuideAudience | undefined, j: StudentJourney | null): boolean {
  if (!audience || !j || j.phase === "desconhecido") return true;
  if (audience === "scale") return j.phase !== "antigo";
  return j.phase === "antigo" || j.phase === "convite" || j.hasOldPlan;
}

/** Conteúdo retido para aprovação (B01 — VPN): nunca vai à Nina. */
export const HELD_CONTENT = /\bVPNs?\b|ProtonVPN|Windscribe/i;

/**
 * Busca filtrada: pede mais trechos, tira os guias de outra jornada e o conteúdo retido, e devolve
 * no máximo `limit`. `audienceOf` = id do documento → público do guia (vem do repositório).
 */
export function journeyRetriever(base: Retriever, j: StudentJourney | null, audienceOf: (documentId: string) => GuideAudience | undefined): Retriever {
  return {
    async search(query, opts = {}) {
      const limit = opts.limit ?? 4;
      const hits = await base.search(query, { ...opts, limit: limit * 2 });
      return filterChunks(hits, j, audienceOf).slice(0, limit);
    },
  };
}

export function filterChunks(hits: RetrievedChunk[], j: StudentJourney | null, audienceOf: (documentId: string) => GuideAudience | undefined): RetrievedChunk[] {
  return hits.filter((h) => !HELD_CONTENT.test(h.chunk.text) && !HELD_CONTENT.test(h.doc.title) && guideVisible(audienceOf(h.doc.id), j));
}

const HELD_NOTE =
  "Conteúdo retido: a orientação para quem mora fora do Brasil (uso de VPN) ainda não foi validada pela equipe. Não ensine nem recomende VPN; diga que a equipe ainda vai orientar sobre isso.";

/** Nota de sistema com a fase (sem nenhum dado pessoal). */
export function journeyContext(j: StudentJourney | null): string {
  if (!j) return `Sessão de demonstração: a aluna pode estar no plano anterior ou no plano de ação MVF SCALE. ${HELD_NOTE}`;
  const prev = j.hasOldPlan
    ? "Ela tem o plano anterior, que continua guardado em Meu Plano (link Ver o meu plano anterior, no Início e no Plano)."
    : "Ela não tem plano anterior: não fale do questionário antigo (Ajustar meu plano, /onboarding) nem de Ver o meu plano anterior.";
  const scaleOff =
    "O plano de ação MVF SCALE (primeiro acesso com vídeos, triagem de 21 perguntas, etapas 0 a 8, Já fiz e Fazer depois, calculadora de multiplicação) NÃO está disponível para a conta dela: não oriente a usá-lo.";
  switch (j.phase) {
    case "antigo":
      return `Jornada da aluna: usa o plano anterior (Meu Plano em fases, com o questionário de personalização). ${scaleOff} Não ofereça nem sugira convite, troca ou migração para o plano de ação: o plano anterior continua sendo o dela. ${HELD_NOTE}`;
    case "convite":
      return `Jornada da aluna: usa o plano anterior e recebeu o convite OPCIONAL para o plano de ação MVF SCALE (cartão Conheça o novo plano de ação, no Início). Nunca diga que ela é obrigada a trocar. O plano anterior e o progresso dele continuam guardados. ${HELD_NOTE}`;
    case "triagem":
      return `Jornada da aluna: está começando o plano de ação MVF SCALE (primeiro acesso e triagem, em /primeiro-acesso); o plano ainda não foi montado. As respostas ficam guardadas e ela continua de onde parou. ${prev} ${HELD_NOTE}`;
    case "scale":
      return `Jornada da aluna: usa o plano de ação MVF SCALE já montado (Plano, etapas 0 a 8; Editar respostas no fim do plano). ${prev} ${HELD_NOTE}`;
    default:
      return `Jornada da aluna: não foi possível confirmar agora qual plano ela usa. Antes de orientar um caminho no app, pergunte qual tela ela vê (Meu Plano em fases ou plano de ação com etapas 0 a 8). ${HELD_NOTE}`;
  }
}
