"use client";

import { createContext, useContext } from "react";
import type { BlockId, ScalePlan, StageNumber } from "@/lib/plano-scale/types";
import type { ProgressAction } from "@/lib/plano-scale/progress";
import type { ReviewPart } from "@/lib/plano-scale/profile-kit";
import type { AccountSetupState } from "@/lib/triagem/account-setup";
import type { TriagemPlanInput } from "@/lib/triagem/contract";
import type { PlanProductRef, PlanTools } from "@/lib/plano-scale/content-kit";
import type { ScaleWorkspace, WorkspaceAction } from "@/lib/plano-scale/workspace";
import type { StudioProductSeed } from "@/lib/products/studio-bridge";
import type { KitAction } from "../scale-session";

/** Envio opcional ao Estúdio (mesmo `studio/seed` usado pelo Marketplace e pelos Virais). */
export interface StudioHandoff {
  target: "roteiros" | "animar";
  from: string;
  productName?: string;
  product?: StudioProductSeed;
  hook?: string;
}

/** Ferramentas e produtos que esta pessoa pode abrir (decididos NO SERVIDOR). */
export interface PlanEnv {
  tools: PlanTools;
  products: PlanProductRef[];
  productIds: ReadonlySet<string>;
  studioSeeds: Record<string, StudioProductSeed>;
  viralCategories: string[];
}

/**
 * O que os componentes especializados da jornada recebem. Eles NUNCA decidem se um bloco se
 * aplica, se uma tarefa está bloqueada ou concluída: tudo vem do `plan` (motor da Etapa 02).
 */
export interface PlanUi {
  plan: ScalePlan;
  /** Respostas da triagem que geraram o plano (fonte canônica: dia, horas, categorias…). */
  input: TriagemPlanInput;
  /** Escolhas do kit (nome, @, bio) — fonte única: o `setup` da triagem. */
  kit: AccountSetupState | null;
  /** Escolhas práticas da Etapa 04 (produto, análises, meta diária). Não é progresso. */
  workspace: ScaleWorkspace;
  env: PlanEnv;
  aiProfile: boolean;
  /** Início do crescimento (para “dia N da meta”), vindo do progresso salvo. */
  growthStartedAt: string | null;
  /** Instante da abertura da tela (cálculos de exibição; o motor recebe o seu próprio `now`). */
  nowMs: number;
  /** Prévia da equipe (desenvolvimento em memória): mostra notas internas “a validar”. Alunas: false. */
  preview: boolean;
  act: (a: ProgressAction) => Promise<void>;
  confirmReview: (part: ReviewPart) => Promise<void>;
  /** Confirmação do B28: só depois da conferência dos 6 cuidados (guardada no espaço de trabalho). */
  confirmProtection: () => Promise<void>;
  dispatchKit: (a: KitAction) => void;
  /** Atualiza o espaço de trabalho. Devolve o erro (ou null) e o ID da análise guardada. */
  updateWorkspace: (a: WorkspaceAction) => Promise<{ error: string | null; analysisId?: string }>;
  /** Abre um bloco no mapa (e lembra de onde veio para “Voltar”). */
  openBlock: (blockId: BlockId, opts?: { taskId?: string; returnTo?: BlockId }) => void;
  openStage: (stage: StageNumber) => void;
  /**
   * Abre outra ferramenta do app (rota validada) e lembra o bloco de origem para reabrir na volta.
   * `studio`: contexto opcional para o Estúdio (só quando ele existe para esta pessoa).
   */
  goTo: (href: string, fromBlock: BlockId, studio?: StudioHandoff) => void;
  /** Pode abrir esta rota agora? (mesma validação do `goTo`). */
  canGo: (href: string) => boolean;
  editAnswers: () => void;
}

const Ctx = createContext<PlanUi | null>(null);

export const PlanUiProvider = Ctx.Provider;

export function usePlanUi(): PlanUi {
  const v = useContext(Ctx);
  if (!v) throw new Error("usePlanUi fora do PlanUiProvider");
  return v;
}

export const nowIso = () => new Date().toISOString();
