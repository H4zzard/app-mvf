/**
 * Alunas antigas e ativação controlada (Etapa 01).
 *
 * - Ninguém é obrigado a refazer o onboarding: a política padrão é `nao_exigir`.
 * - Ter plano da versão anterior NÃO conta como triagem nova concluída.
 * - Campos novos ficam PENDENTES; nada é inventado a partir das respostas antigas.
 * - Progresso, XP, tarefas, aulas, favoritos, matrículas e permissões não são tocados aqui.
 * - `convidar` (apresentar a triagem nova a quem já tem plano) só com aprovação da equipe.
 */
import type { TriagemAnswers } from "./questions.ts";

export type LegacyPolicy = "nao_exigir" | "convidar";

/** Política ATIVA. Mudar para `convidar` exige aprovação (ver docs/MVF_SCALE_IMPLEMENTACAO.md). */
export const LEGACY_POLICY: LegacyPolicy = "nao_exigir";

export type TriagemRecordStatus = "nao_iniciada" | "em_andamento" | "concluida";

export interface FirstAccessDecisionInput {
  /** Já tem perfil do onboarding ANTERIOR (v1). */
  hasLegacyProfile: boolean;
  /** Situação da triagem NOVA (null = nunca começou). */
  triagem: TriagemRecordStatus | null;
  policy?: LegacyPolicy;
}

export interface FirstAccessDecision {
  /** Para onde a aluna vai no primeiro acesso. */
  route: "fluxo_atual" | "primeiro_acesso";
  /** A triagem nova está concluída? (plano antigo não conta) */
  triagemConcluida: boolean;
  /** Mostrar convite opcional para responder a triagem nova. */
  offerTriagem: boolean;
}

/**
 * Decide o caminho de uma aluna. Enquanto a triagem nova não estiver ativada em produção, o
 * fluxo atual continua sendo o caminho de TODAS as alunas (a rota nova é só de desenvolvimento).
 */
export function firstAccessDecision(input: FirstAccessDecisionInput, triagemActive: boolean): FirstAccessDecision {
  const policy = input.policy ?? LEGACY_POLICY;
  const triagemConcluida = input.triagem === "concluida";
  if (!triagemActive) return { route: "fluxo_atual", triagemConcluida, offerTriagem: false };
  if (!input.hasLegacyProfile) {
    return { route: triagemConcluida ? "fluxo_atual" : "primeiro_acesso", triagemConcluida, offerTriagem: false };
  }
  // Aluna antiga: nunca é forçada; no máximo recebe um convite (se aprovado).
  return { route: "fluxo_atual", triagemConcluida, offerTriagem: policy === "convidar" && !triagemConcluida };
}

/**
 * Rascunho inicial para uma aluna antiga: só o NOME (sugestão editável). As outras perguntas
 * novas ficam pendentes — nada é deduzido das respostas antigas (que tinham outro significado).
 */
export function legacyDraft(legacy: { preferredName?: string | null } | null): TriagemAnswers {
  const name = legacy?.preferredName?.trim();
  return name ? { nome: name.slice(0, 40) } : {};
}
