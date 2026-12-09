/**
 * Espaço de trabalho da jornada MVF SCALE (Etapa 04): escolhas práticas da aluna que NÃO são
 * progresso. Puro: sem React, sem `Date`, sem rede.
 *
 * Fica dentro do MESMO registro do plano (`ScaleRecord.workspace`) — nenhum segundo armazenamento
 * — e sobrevive ao replanejamento (a geração copia do registro anterior). Em memória nesta etapa;
 * persistência autenticada na Etapa 06. Nada aqui conclui tarefa ou dá XP:
 * - escolher um produto ≠ ter conferido os critérios;
 * - escolher uma meta diária ≠ ter produzido os vídeos;
 * - guardar uma análise ≠ aprovar o produto.
 *
 * O que NÃO fica aqui (fonte canônica = respostas da triagem): dia de produção (pergunta 19),
 * horas por semana (18), categorias (17), produtos em casa (15), preferência de compra (16).
 */
import { isPerDay, type PerDay } from "./multiplication.ts";
import { ANALYSIS_TEXT_LIMITS, type ProductAnalysis } from "./product-analysis.ts";
import {
  B28_RULES,
  EMPTY_DIAGNOSIS,
  EMPTY_PROTECTION,
  OPTIMIZATION_LIMITS,
  SAMPLE_RULE_INDEX,
  chooseDiagnosis,
  cleanOptimization,
  type DiagnosisId,
  type DiagnosisState,
  type OptimizationDraft,
  type OptimizationNote,
  type ProtectionChecklist,
} from "./protecao-ajuste.ts";

export const WORKSPACE_LIMITS = { analyses: 10, name: 80, references: 300 } as const;

/** Perfil a que a escolha pertence: trocar de perfil não mistura produto pessoal com peça para IA. */
export type ProfileVariant = "imagem" | "ia";

export type ChosenProduct =
  | { source: "marketplace"; productId: string; name: string; analysisId: string | null }
  | { source: "manual"; name: string; analysisId: string | null };

/** Peça de roupa do perfil 100% IA (B15). Só texto: o app não recebe nem gera imagens. */
export interface AiGarment {
  product: ChosenProduct | null;
  /** Onde estão as fotos (ex.: “fotos da página da marca”). Texto livre, curto. */
  references: string;
  /** Ela confirmou que vai usar só fotos da marca ou com autorização. */
  authorizedImagesOnly: boolean;
}

export type VideoStructure = "falado" | "broll_pov";

export interface ContentPrefs {
  /** Por qual estrutura do B19 ela quer começar (só destaque na tela; nenhuma regra muda). */
  startWith: VideoStructure | null;
}

export interface ScaleWorkspace {
  version: 1;
  /** Produto escolhido para começar, por perfil (B14 / B13). */
  chosen: { imagem: ChosenProduct | null };
  /** Peça do perfil 100% IA (B15). */
  aiGarment: AiGarment;
  /** Análises de produto (B13), mais recente primeiro. Valem para os dois perfis. */
  analyses: ProductAnalysis[];
  content: ContentPrefs;
  /** Meta diária da calculadora (B23). Planejamento, não execução. */
  multiplication: { perDay: PerDay | null };
  /** Conferência dos 6 cuidados do B28 (Etapa 05). A confirmação em si é progresso canônico. */
  protection: ProtectionChecklist;
  /** Situação escolhida no B29 (uma só, nas duas posições do bloco) e histórico. */
  diagnosis: DiagnosisState;
  /** Anotações da otimização semanal (B30), mais recente primeiro. */
  optimizations: OptimizationNote[];
  /** Sequência para IDs determinísticos (análises e anotações). */
  seq: number;
  updatedAt: string | null;
}

export const EMPTY_WORKSPACE: ScaleWorkspace = {
  version: 1,
  chosen: { imagem: null },
  aiGarment: { product: null, references: "", authorizedImagesOnly: false },
  analyses: [],
  content: { startWith: null },
  multiplication: { perDay: null },
  protection: EMPTY_PROTECTION,
  diagnosis: EMPTY_DIAGNOSIS,
  optimizations: [],
  seq: 0,
  updatedAt: null,
};

export type ProductPick = { source: "marketplace"; productId: string; name: string } | { source: "manual"; name: string };

export type WorkspaceAction =
  | { type: "choose-product"; variant: ProfileVariant; pick: ProductPick; analysisId?: string | null; at: string }
  | { type: "clear-product"; variant: ProfileVariant; at: string }
  | { type: "ai-references"; references: string; authorizedImagesOnly: boolean; at: string }
  | { type: "save-analysis"; analysis: Omit<ProductAnalysis, "id">; replaceId?: string; at: string }
  | { type: "remove-analysis"; id: string; at: string }
  | { type: "content-start"; startWith: VideoStructure | null; at: string }
  | { type: "set-per-day"; perDay: PerDay | null; at: string }
  | { type: "protection-check"; index: number; checked: boolean; at: string }
  | { type: "protection-sample"; value: ProtectionChecklist["sample"]; at: string }
  | { type: "set-diagnosis"; situation: DiagnosisId | null; at: string }
  | { type: "save-optimization"; note: OptimizationDraft; at: string }
  | { type: "remove-optimization"; id: string; at: string };

export type WorkspaceResult = { ok: true; workspace: ScaleWorkspace; analysisId?: string } | { ok: false; reason: string };

const clean = (s: string, max: number) =>
  s
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);

/**
 * Aplica uma ação ao espaço de trabalho. `knownProductIds`: IDs do Marketplace que a aluna pode
 * ver (decididos no servidor). Produto do Marketplace com ID desconhecido é recusado.
 */
export function reduceWorkspace(ws: ScaleWorkspace, action: WorkspaceAction, knownProductIds: ReadonlySet<string>): WorkspaceResult {
  const touch = (next: Partial<ScaleWorkspace>): ScaleWorkspace => ({ ...ws, ...next, updatedAt: action.at });
  switch (action.type) {
    case "choose-product": {
      const name = clean(action.pick.name, WORKSPACE_LIMITS.name);
      if (!name) return { ok: false, reason: "Escreva o nome do produto." };
      if (action.pick.source === "marketplace" && !knownProductIds.has(action.pick.productId)) return { ok: false, reason: "Produto não encontrado no Marketplace." };
      const analysisId = action.analysisId && ws.analyses.some((a) => a.id === action.analysisId) ? action.analysisId : null;
      const product: ChosenProduct =
        action.pick.source === "marketplace" ? { source: "marketplace", productId: action.pick.productId, name, analysisId } : { source: "manual", name, analysisId };
      if (action.variant === "ia") return { ok: true, workspace: touch({ aiGarment: { ...ws.aiGarment, product } }) };
      return { ok: true, workspace: touch({ chosen: { imagem: product } }) };
    }
    case "clear-product":
      if (action.variant === "ia") return { ok: true, workspace: touch({ aiGarment: { ...ws.aiGarment, product: null } }) };
      return { ok: true, workspace: touch({ chosen: { imagem: null } }) };
    case "ai-references": {
      if (action.references.trim().length > WORKSPACE_LIMITS.references) return { ok: false, reason: `Até ${WORKSPACE_LIMITS.references} caracteres.` };
      return { ok: true, workspace: touch({ aiGarment: { ...ws.aiGarment, references: clean(action.references, WORKSPACE_LIMITS.references), authorizedImagesOnly: action.authorizedImagesOnly } }) };
    }
    case "save-analysis": {
      const a = action.analysis;
      if (!clean(a.name, ANALYSIS_TEXT_LIMITS.name)) return { ok: false, reason: "Dê um nome ao produto." };
      if (a.productId !== null && !knownProductIds.has(a.productId)) return { ok: false, reason: "Produto não encontrado no Marketplace." };
      if (action.replaceId) {
        if (!ws.analyses.some((x) => x.id === action.replaceId)) return { ok: false, reason: "Análise não encontrada." };
        const analyses = ws.analyses.map((x) => (x.id === action.replaceId ? { ...a, id: x.id } : x));
        return { ok: true, workspace: touch({ analyses }), analysisId: action.replaceId };
      }
      if (ws.analyses.length >= WORKSPACE_LIMITS.analyses) return { ok: false, reason: `Você já guardou ${WORKSPACE_LIMITS.analyses} análises. Apague uma para guardar outra.` };
      const seq = ws.seq + 1;
      const id = `analise-${seq}`;
      return { ok: true, workspace: touch({ analyses: [{ ...a, id }, ...ws.analyses], seq }), analysisId: id };
    }
    case "remove-analysis": {
      if (!ws.analyses.some((x) => x.id === action.id)) return { ok: true, workspace: ws };
      const unlink = (p: ChosenProduct | null): ChosenProduct | null => (p && p.analysisId === action.id ? { ...p, analysisId: null } : p);
      return {
        ok: true,
        workspace: touch({
          analyses: ws.analyses.filter((x) => x.id !== action.id),
          chosen: { imagem: unlink(ws.chosen.imagem) },
          aiGarment: { ...ws.aiGarment, product: unlink(ws.aiGarment.product) },
        }),
      };
    }
    case "content-start":
      return { ok: true, workspace: touch({ content: { startWith: action.startWith } }) };
    case "set-per-day":
      if (action.perDay !== null && !isPerDay(action.perDay)) return { ok: false, reason: "Meta fora da tabela do método." };
      if (ws.multiplication.perDay === action.perDay) return { ok: true, workspace: ws };
      return { ok: true, workspace: touch({ multiplication: { perDay: action.perDay } }) };
    case "protection-check": {
      // O 6º cuidado (amostra) tem resposta própria: “entendi” ou “não se aplica agora”.
      if (!Number.isInteger(action.index) || action.index < 0 || action.index >= B28_RULES || action.index === SAMPLE_RULE_INDEX) return { ok: false, reason: "Cuidado desconhecido." };
      const set = new Set(ws.protection.understood);
      if (action.checked) set.add(action.index);
      else set.delete(action.index);
      const understood = [...set].sort((a, b) => a - b);
      return { ok: true, workspace: touch({ protection: { ...ws.protection, understood } }) };
    }
    case "protection-sample":
      if (action.value !== null && action.value !== "entendi" && action.value !== "nao_se_aplica") return { ok: false, reason: "Resposta inválida." };
      return { ok: true, workspace: touch({ protection: { ...ws.protection, sample: action.value } }) };
    case "set-diagnosis": {
      const diagnosis = chooseDiagnosis(ws.diagnosis, action.situation, action.at);
      if (!diagnosis) return { ok: false, reason: "Situação fora da tabela do método." };
      if (diagnosis === ws.diagnosis) return { ok: true, workspace: ws };
      return { ok: true, workspace: touch({ diagnosis }) };
    }
    case "save-optimization": {
      const note = cleanOptimization(action.note);
      if ("error" in note) return { ok: false, reason: note.error };
      if (ws.optimizations.length >= OPTIMIZATION_LIMITS.entries) return { ok: false, reason: `Você já guardou ${OPTIMIZATION_LIMITS.entries} anotações. Apague uma para guardar outra.` };
      const seq = ws.seq + 1;
      return { ok: true, workspace: touch({ optimizations: [{ ...note, id: `otimizacao-${seq}`, at: action.at }, ...ws.optimizations], seq }) };
    }
    case "remove-optimization":
      if (!ws.optimizations.some((x) => x.id === action.id)) return { ok: true, workspace: ws };
      return { ok: true, workspace: touch({ optimizations: ws.optimizations.filter((x) => x.id !== action.id) }) };
  }
}

/** Produto que vale para o perfil ATUAL (trocar de perfil não apaga a escolha do outro). */
export function activeProduct(ws: ScaleWorkspace, ai: boolean): ChosenProduct | null {
  return ai ? ws.aiGarment.product : ws.chosen.imagem;
}
