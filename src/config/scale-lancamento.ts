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

export const SCALE_APPROVALS: ScaleApprovals = {
  methodology: "aguardando_aprovacao",
  firstAccessVideos: "aguardando_aprovacao",
  legacyTransition: "aguardando_aprovacao",
};
