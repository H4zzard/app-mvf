/**
 * Armazenamento do plano MVF SCALE (contrato + adaptador em MEMÓRIA).
 *
 * O que é guardado: `planInput` (sem dados da equipe: WhatsApp, renda, ocupação e objetivo nunca
 * entram), progresso, versões e o estado da geração. O plano em si é RECALCULADO a partir disso
 * (determinístico) — salvar o “plano” = salvar as entradas validadas.
 *
 * Nesta etapa só existe o adaptador em memória: sobrevive à navegação dentro do app, NÃO
 * sobrevive a recarregar, fechar a aba ou reiniciar o servidor. Persistência autenticada (banco,
 * RLS) é da Etapa 06. Nada de localStorage (CLAUDE.md, proibição 4).
 */
import type { TriagemPlanInput } from "../triagem/contract.ts";
import type { ScaleProgress } from "./types.ts";
import { EMPTY_WORKSPACE, type ScaleWorkspace } from "./workspace.ts";

export interface ScaleRecord {
  version: 1;
  engineVersion: string;
  methodologyVersion: string;
  triagemVersion: string;
  /** Identidade das respostas que geraram o plano salvo (idempotência e retomada). */
  journeyId: string;
  input: TriagemPlanInput;
  progress: ScaleProgress;
  /**
   * Escolhas práticas da Etapa 04 (produto escolhido, análises, meta diária…). Não é progresso.
   * Opcional para registros anteriores; leia com `workspaceOf`.
   */
  workspace?: ScaleWorkspace;
  savedAt: string;
}

/** Lê o espaço de trabalho; registros anteriores à Etapa 05 ganham os campos novos vazios. */
export function workspaceOf(r: Pick<ScaleRecord, "workspace">): ScaleWorkspace {
  const ws = r.workspace;
  if (!ws) return EMPTY_WORKSPACE;
  // Mesmo objeto quando já está completo (a sessão compara por identidade para não salvar à toa).
  const partial: Partial<ScaleWorkspace> = ws;
  return partial.protection && partial.diagnosis && partial.optimizations ? ws : { ...EMPTY_WORKSPACE, ...partial };
}

export type GenerationState =
  | { status: "ociosa" }
  | { status: "em_andamento"; journeyId: string; startedAt: string }
  | { status: "concluida"; journeyId: string; finishedAt: string }
  | { status: "falhou"; journeyId: string; message: string };

export interface ScalePlanStore {
  readonly kind: "memoria";
  loadRecord(): Promise<ScaleRecord | null>;
  /** Grava o plano novo. Só é chamado DEPOIS de montar e validar (o anterior fica até lá). */
  saveRecord(record: ScaleRecord): Promise<void>;
  loadGeneration(): Promise<GenerationState>;
  saveGeneration(state: GenerationState): Promise<void>;
}

export interface MemoryStoreOptions {
  /** Atraso artificial na gravação (só para testes / simulação de geração demorada no dev). */
  saveDelayMs?: number;
  /** Quantas gravações devem falhar antes de funcionar (testes / simulação de erro no dev). */
  failSaves?: number;
  /** Relógio de espera injetável (testes). */
  sleep?: (ms: number) => Promise<void>;
}

export interface MemoryStore extends ScalePlanStore {
  /** Simulação de demora/erro na PRÓXIMA gravação (só desenvolvimento e testes). */
  simulate(o: Pick<MemoryStoreOptions, "saveDelayMs" | "failSaves">): void;
}

export function createMemoryStore(opts: MemoryStoreOptions = {}): MemoryStore {
  let record: ScaleRecord | null = null;
  let generation: GenerationState = { status: "ociosa" };
  let failuresLeft = opts.failSaves ?? 0;
  const sleep = opts.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const clone = <T>(v: T): T => structuredClone(v);
  return {
    kind: "memoria",
    simulate(o) {
      opts = { ...opts, saveDelayMs: o.saveDelayMs };
      failuresLeft = o.failSaves ?? 0;
    },
    async loadRecord() {
      return record ? clone(record) : null;
    },
    async saveRecord(r) {
      if (opts.saveDelayMs) await sleep(opts.saveDelayMs);
      if (failuresLeft > 0) {
        failuresLeft -= 1;
        throw new Error("Falha simulada ao gravar o plano.");
      }
      record = clone(r);
    },
    async loadGeneration() {
      return clone(generation);
    },
    async saveGeneration(g) {
      generation = clone(g);
    },
  };
}
