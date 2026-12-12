/**
 * Liberação da jornada da Dani por ambiente (etapa 06, D189) — PURO.
 * O portão SCALE decide se a conta entra (`decideScaleGate`); aqui só a trava própria da jornada:
 * no modo `lancamento`, nada é gravado sem o aviso de uso de dados da jornada aprovado
 * (`DANI_PRIVACY_NOTICE`). Homologação (grupo controlado `scale_rollout`) segue como o SCALE.
 */
export type DaniEnvMode = "homologacao" | "lancamento";

export const DANI_PRIVACY_PENDING = "aviso de uso de dados da jornada da Dani aguardando aprovação";

/** Motivo do bloqueio ou `null` (liberado). */
export function daniPersistBlock(envMode: DaniEnvMode, privacyStatus: "aguardando_aprovacao" | "aprovado"): string | null {
  if (envMode === "lancamento" && privacyStatus !== "aprovado") return DANI_PRIVACY_PENDING;
  return null;
}

/**
 * A jornada da Dani pode virar a PORTA DE ENTRADA de todas as alunas (D190)? Só se der para terminá-la:
 * sem o vídeo V1 ninguém conclui as boas-vindas e sem o canal da apresentação ninguém publica — a aluna
 * ficaria presa em /jornada. Enquanto houver bloqueio, a entrada atual continua (funcional) e a jornada
 * só abre para quem o portão já libera (homologação). PURO.
 */
export function daniEntryBlockers(f: { v1Lesson: string | null; presentationChannel: unknown }): string[] {
  const out: string[] = [];
  if (!f.v1Lesson) out.push("vídeo V1 “Como o curso funciona” ausente");
  if (!f.presentationChannel) out.push("canal oficial da apresentação não definido");
  return out;
}
