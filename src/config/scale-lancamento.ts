/**
 * Aprovações que condicionam a ativação real do MVF SCALE (Etapa 06). Módulo puro, versionado no
 * Git: mudar um status aqui é uma decisão registrada (docs/DECISOES.md), nunca uma variável solta.
 *
 * Enquanto algo estiver “aguardando_aprovacao”, o modo `lancamento` NÃO liga para ninguém
 * (falha fechada). O modo `homologacao` liga só para contas do grupo controlado (`scale_rollout`)
 * e mostra as pendências para a equipe — nunca para alunas reais.
 */
export type ApprovalStatus = "aguardando_aprovacao" | "aprovado";

export interface ScaleApprovals {
  /** Textos e estrutura da metodologia (catálogo B00–B30, versão `METHODOLOGY_VERSION`). */
  methodology: ApprovalStatus;
  /** Regra dos vídeos do primeiro acesso (A5) e a mídia cadastrada. */
  firstAccessVideos: ApprovalStatus;
  /** Transição das alunas antigas (A7). */
  legacyTransition: ApprovalStatus;
}

/**
 * Decisão A7 aprovada: o que acontece com quem já tem o plano anterior. `manter` = continua no plano anterior, sem
 * convite e sem migração. O convite (D167) segue implementado, mas só liga se ESTA decisão e `MVF_SCALE_LEGACY`
 * forem ambos "convite" (falha fechada: a variável sozinha não muda a decisão).
 */
export type LegacyDecision = "manter" | "convite";
export const SCALE_LEGACY_DECISION: LegacyDecision = "manter";

export const SCALE_APPROVALS: ScaleApprovals = {
  // Aprovado pelo operador em 09/12/2026 (D174): metodologia com as adequações D171. B01 (VPN) e o
  // exemplo da Dani continuam ocultos (retidos no catálogo, fora do plano das alunas).
  methodology: "aprovado",
  // Aprovado pelo operador em 09/12/2026 (D166): sem mídia, a aluna continua; com mídia, vale a
  // regra `completion` configurada. Nunca marca vídeo como assistido.
  firstAccessVideos: "aprovado",
  // Aprovado pelo operador em 09/12/2026 (D175) com a decisão `manter` (SCALE_LEGACY_DECISION), que substitui
  // a proposta de convite D167. Alunas antigas continuam no plano anterior; alunas novas vão ao /primeiro-acesso.
  legacyTransition: "aprovado",
};
