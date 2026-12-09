"use client";

/**
 * Sessão do primeiro acesso + plano MVF SCALE no NAVEGADOR. Fonte única do estado da triagem e do
 * plano entre `/primeiro-acesso`, `/meu-plano/scale` e o Início. Sem localStorage.
 *
 * Dois modos, decididos NO SERVIDOR (portão `decideScaleGate`, entregue pelo layout):
 * - `memoria` (desenvolvimento local, Etapas 01–05): tudo em memória; some ao recarregar.
 * - `servidor` (Etapa 06): a conta da aluna no banco. Rascunho autosalvo; geração, progresso e
 *   espaço de trabalho só mudam na tela DEPOIS de o servidor confirmar. Falha = aviso visível e
 *   “tentar de novo”; nunca troca silenciosa para memória, nunca “salvo” sem confirmação.
 */
import { useSyncExternalStore } from "react";
import { reduceFirstAccess, type FirstAccessAction, type FirstAccessState } from "@/lib/triagem/flow";
import type { TriagemSubmission } from "@/lib/triagem/contract";
import { createMemoryStore } from "@/lib/plano-scale/storage";
import type { ScaleRecord } from "@/lib/plano-scale/storage";
import { generatePlan, GENERATION_ERROR, type GenerationResult } from "@/lib/plano-scale/generation";
import { buildScalePlan } from "@/lib/plano-scale/engine";
import { applyCommand, draftPayload, type ScaleCommand } from "@/lib/plano-scale/commands";
import type { ProgressAction } from "@/lib/plano-scale/progress";
import type { ReviewPart } from "@/lib/plano-scale/profile-kit";
import { reduceAccountSetup, type AccountSetupState, type SetupAction } from "@/lib/triagem/account-setup";
import type { BlockId, ScalePlan } from "@/lib/plano-scale/types";
import type { WorkspaceAction } from "@/lib/plano-scale/workspace";
import { generateScalePlanAction, saveScaleDraftAction, scaleCommandAction, type RecordActionResult } from "@/app/(app)/meu-plano/scale/actions";
import type { ScaleBoot } from "@/lib/plano-scale/boot";
import { registerBusySource, whileBusy } from "@/lib/app-update/busy";
import { currentScaleBoot, onScaleBoot, setScalePresence, type OfferedBoot } from "./scale-presence";

const store = createMemoryStore();

/** `novo`: nada gravado ainda (não dizer “salvo”). */
export type SyncState = { status: "novo" | "ok" | "salvando" | "erro" | "conflito"; message: string | null };

interface Snapshot {
  /** `null` até o layout entregar o modo (a tela espera, sem mostrar estado vazio como real). */
  backend: "memoria" | "servidor" | null;
  triage: FirstAccessState | null;
  record: ScaleRecord | null;
  /** Jornada cuja abertura (B00) já foi vista nesta sessão: não repete a cada volta ao mapa. */
  openingSeenFor: string | null;
  /** Bloco de onde ela saiu para outra ferramenta (Marketplace, Virais, Estúdio): reabre ao voltar. */
  returnPoint: { blockId: BlockId } | null;
  /** Situação do autosalvamento (só no modo servidor). */
  sync: SyncState;
}

const EMPTY: Snapshot = { backend: null, triage: null, record: null, openingSeenFor: null, returnPoint: null, sync: { status: "ok", message: null } };

let snapshot: Snapshot = EMPTY;
/** Revisões lidas do banco (concorrência otimista). */
let triageRevision = 0;
let recordRevision = 0;
let generatedJourneyId: string | null = null;
/** Marca de reinício da jornada que esta aba conhece (D178). */
let knownResetMark = 0;
let owner: string | null = null;
let ingestedSeq = 0;
/* Autosalvamento (declarado antes da leitura inicial do estado, que já usa estas variáveis). */
const DRAFT_DEBOUNCE_MS = 700;
let pendingDraft = false;
let saving: Promise<boolean> | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();
// Atualização do app (D179) espera o rascunho da triagem ser gravado.
registerBusySource("triagem", () => pendingDraft || saving !== null || timer !== null);

function set(next: Partial<Snapshot>) {
  snapshot = { ...snapshot, ...next };
  setScalePresence(snapshot.record !== null);
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/* ---------------- Estado inicial do servidor ---------------- */

function applyBoot(boot: Extract<ScaleBoot, { mode: "persistido" }>) {
  triageRevision = boot.triageRevision;
  recordRevision = boot.recordRevision;
  generatedJourneyId = boot.generatedJourneyId;
  knownResetMark = boot.resetMark;
}

function ingest(offer: OfferedBoot) {
  if (offer.seq === ingestedSeq) return;
  ingestedSeq = offer.seq;
  const { boot } = offer;
  if (owner !== offer.owner) {
    // Outra conta nesta aba: nada da anterior pode aparecer.
    owner = offer.owner;
    triageRevision = recordRevision = knownResetMark = 0;
    generatedJourneyId = null;
    pendingDraft = false;
    snapshot = EMPTY;
  }
  if (boot.mode === "memoria") {
    if (snapshot.backend !== "memoria") set({ backend: "memoria" });
    return;
  }
  // Jornada reiniciada pela equipe (D178): o que esta aba tem é da jornada anterior e nunca volta,
  // nem o rascunho ainda não salvo.
  const reset = snapshot.backend === "servidor" && boot.resetMark > knownResetMark;
  if (reset) {
    if (timer) clearTimeout(timer);
    timer = null;
    pendingDraft = false;
  }
  // Mesma conta: só aceita o estado do servidor se não houver gravação pendente nesta aba e se ele
  // não for mais antigo do que o que a aba já tem.
  if (!reset && snapshot.backend === "servidor" && (pendingDraft || saving || boot.triageRevision < triageRevision || boot.recordRevision < recordRevision)) return;
  applyBoot(boot);
  set({ backend: "servidor", triage: boot.triage, record: boot.record, sync: { status: boot.triage ? "ok" : "novo", message: null } });
}

if (typeof window !== "undefined") {
  const first = currentScaleBoot();
  if (first) ingest(first);
  onScaleBoot(ingest);
}

const SERVER_SNAPSHOT: Snapshot = EMPTY;

export function useScaleSession(): Snapshot {
  return useSyncExternalStore(
    subscribe,
    () => snapshot,
    () => SERVER_SNAPSHOT,
  );
}

/* ---------------- Triagem + autosalvamento ---------------- */


/** `fallback`: estado inicial da tela quando a sessão ainda não tem triagem. */
export function dispatchTriage(action: FirstAccessAction, fallback: FirstAccessState) {
  const current = snapshot.triage ?? fallback;
  const next = reduceFirstAccess(current, action);
  if (next === current) return;
  set({ triage: next });
  if (snapshot.backend === "servidor") {
    // Avançar de tela e entregar gravam na hora; digitar grava depois de uma pausa.
    scheduleDraftSave(action.type === "answer" || action.type === "setup" ? DRAFT_DEBOUNCE_MS : 0);
  }
}

function scheduleDraftSave(delay: number) {
  pendingDraft = true;
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    void flushDraft();
  }, delay);
}

/** Grava o rascunho pendente (um de cada vez). `true` = tudo gravado no servidor. */
export async function flushDraft(): Promise<boolean> {
  if (snapshot.backend !== "servidor") return true;
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
  if (saving) await saving;
  if (!pendingDraft) return snapshot.sync.status === "ok";
  const t = snapshot.triage;
  if (!t) return true;
  pendingDraft = false;
  set({ sync: { status: "salvando", message: null } });
  saving = (async () => {
    try {
      const r = await saveScaleDraftAction(triageRevision, draftPayload(t));
      if (r.ok) {
        triageRevision = r.revision;
        // Mudou de novo enquanto gravava? Grava a versão nova em seguida.
        if (pendingDraft) return true;
        set({ sync: { status: "ok", message: null } });
        return true;
      }
      if (r.boot && r.boot.mode === "persistido") {
        // Outro aparelho gravou antes: mostra a versão mais nova, com aviso (nada sobrescrito).
        applyBoot(r.boot);
        pendingDraft = false;
        set({ triage: r.boot.triage, record: r.boot.record, sync: { status: "conflito", message: r.message } });
        return false;
      }
      pendingDraft = true;
      set({ sync: { status: "erro", message: r.message } });
      return false;
    } catch {
      pendingDraft = true;
      set({ sync: { status: "erro", message: "Sem conexão. Suas respostas desta tela ainda não foram salvas." } });
      return false;
    } finally {
      saving = null;
    }
  })();
  const ok = await saving;
  if (ok && pendingDraft) return flushDraft();
  return ok;
}

export function dismissSyncNotice() {
  if (snapshot.sync.status === "conflito") set({ sync: { status: "ok", message: null } });
}

/* ---------------- Geração ---------------- */

export type DevSimulation = "lento" | "erro" | null;

/**
 * Monta e salva o plano. No modo memória, `simulation` (só no desenvolvimento) força demora ou um
 * erro na gravação. No modo servidor, grava o rascunho e pede ao SERVIDOR para montar o plano a
 * partir das respostas gravadas (o navegador nunca envia plano).
 */
export function runGeneration(submission: TriagemSubmission, simulation: DevSimulation): Promise<GenerationResult> {
  return whileBusy("geracao", () => generate(submission, simulation));
}

async function generate(submission: TriagemSubmission, simulation: DevSimulation): Promise<GenerationResult> {
  if (snapshot.backend === "servidor") {
    const saved = await flushDraft();
    if (!saved) return { ok: false, message: GENERATION_ERROR };
    let r: RecordActionResult;
    try {
      r = await generateScalePlanAction();
    } catch {
      return { ok: false, message: GENERATION_ERROR };
    }
    if (!r.ok) return { ok: false, message: r.message };
    recordRevision = r.revision;
    generatedJourneyId = r.record.journeyId;
    set({ record: r.record });
    return { ok: true, record: r.record, plan: planOf(r.record), reused: false };
  }
  store.simulate(simulation === "lento" ? { saveDelayMs: 9000 } : simulation === "erro" ? { failSaves: 1 } : {});
  const result = await generatePlan(store, submission, new Date().toISOString());
  store.simulate({});
  if (result.ok) set({ record: result.record });
  return result;
}

export async function generationFinishedFor(journeyId: string): Promise<boolean> {
  if (snapshot.backend === "servidor") return generatedJourneyId === journeyId && snapshot.record?.journeyId === journeyId;
  const g = await store.loadGeneration();
  return g.status === "concluida" && g.journeyId === journeyId;
}

/* ---------------- Plano e progresso ---------------- */

export function planOf(record: ScaleRecord): ScalePlan {
  // Blocos retidos (ex.: B01) só aparecem na prévia do desenvolvimento em memória.
  return buildScalePlan(record.input, record.progress, { now: new Date().toISOString(), previewHeld: snapshot.backend === "memoria" });
}

/**
 * Aplica um comando: primeiro a mesma regra localmente (resposta imediata a erros), depois — no
 * modo servidor — a confirmação do servidor, que revalida tudo sobre o estado gravado.
 */
function command(cmd: ScaleCommand, knownProductIds: ReadonlySet<string> = new Set()): Promise<{ error: string | null; analysisId?: string }> {
  return whileBusy("plano_scale", () => runCommand(cmd, knownProductIds));
}

async function runCommand(cmd: ScaleCommand, knownProductIds: ReadonlySet<string>): Promise<{ error: string | null; analysisId?: string }> {
  const record = snapshot.record;
  if (!record) return { error: "Nenhum plano nesta sessão." };
  const local = applyCommand(record, cmd, new Date().toISOString(), knownProductIds);
  if (!local.ok) return { error: local.reason };
  if (snapshot.backend === "servidor") {
    if (!local.changed) return { error: null, analysisId: local.analysisId };
    let r: RecordActionResult;
    try {
      r = await scaleCommandAction(cmd, recordRevision);
    } catch {
      return { error: "Sem conexão. Nada foi salvo; tente de novo." };
    }
    if (!r.ok) {
      // Jornada reiniciada ou plano trocado em outro lugar: mostra o estado atual (nada é aplicado).
      if (r.boot && r.boot.mode === "persistido") {
        applyBoot(r.boot);
        pendingDraft = false;
        set({ triage: r.boot.triage, record: r.boot.record, sync: { status: "conflito", message: r.message } });
      }
      return { error: r.message };
    }
    recordRevision = r.revision;
    set({ record: r.record });
    return { error: null, analysisId: r.analysisId };
  }
  if (local.changed) {
    set({ record: local.record });
    await store.saveRecord(local.record);
  }
  return { error: null, analysisId: local.analysisId };
}

const strip = <T extends { at: string }>(a: T): Omit<T, "at"> => {
  const rest: Partial<T> = { ...a };
  delete rest.at;
  return rest as Omit<T, "at">;
};

/** Aplica “Já fiz”, “Fazer depois”, “Desfazer” ou o marco de 1.000 seguidores e salva. */
export async function updateProgress(action: ProgressAction): Promise<string | null> {
  return (await command({ type: "progress", action: strip(action) } as ScaleCommand)).error;
}

/** Confirmação do B28: só depois da conferência dos 6 cuidados (o mesmo ID nas duas posições). */
export async function confirmProtectionStep(_at: string): Promise<string | null> {
  void _at;
  return (await command({ type: "protection" })).error;
}

/** “Está certo” na conferência do perfil (B03): conclui só as tarefas canônicas daquele item. */
export async function confirmReviewPart(part: ReviewPart, _at: string): Promise<string | null> {
  void _at;
  return (await command({ type: "review", part })).error;
}

/* ---------------- Espaço de trabalho (Etapa 04) ---------------- */

/**
 * Produto escolhido, análises, preferência de conteúdo e meta diária. Mesmo registro do plano
 * (nenhum armazenamento paralelo); nada aqui conclui tarefa ou dá XP.
 */
export async function updateWorkspace(action: WorkspaceAction, knownProductIds: ReadonlySet<string>): Promise<{ error: string | null; analysisId?: string }> {
  return command({ type: "workspace", action: strip(action) } as ScaleCommand, knownProductIds);
}

/** Antes de abrir outra ferramenta do app: lembra o bloco para reabrir ao voltar ao plano. */
export function setReturnPoint(blockId: BlockId) {
  set({ returnPoint: { blockId } });
}

export function clearReturnPoint() {
  if (snapshot.returnPoint) set({ returnPoint: null });
}

/* ---------------- Kit do perfil (nome, @, bio) ---------------- */

/** Ações do kit: só campos e escolhas. Declarações/conferências da triagem não passam por aqui. */
export type KitAction = Extract<SetupAction, { type: "field" | "bio-model" | "handle-origin" }>;

/**
 * Fonte ÚNICA das escolhas do kit = `setup` da triagem (a mesma usada no primeiro acesso). No
 * plano, editar nome/@/bio atualiza esse estado SEM invalidar a entrega: são escolhas de texto,
 * não mudam nenhuma regra do motor; entram no `planInput` na próxima vez que ela enviar as respostas.
 */
export function dispatchKit(action: KitAction) {
  const t = snapshot.triage;
  if (!t) return;
  set({ triage: { ...t, setup: reduceAccountSetup(t.setup, action) } });
  if (snapshot.backend === "servidor") scheduleDraftSave(DRAFT_DEBOUNCE_MS);
}

export function kitOf(s: Snapshot): AccountSetupState | null {
  return s.triage?.setup ?? null;
}

export function markOpeningSeen(journeyId: string) {
  if (snapshot.openingSeenFor !== journeyId) set({ openingSeenFor: journeyId });
}

/** “Editar respostas” a partir do plano: volta a triagem para a revisão (as respostas ficam). */
export function reopenTriage(): boolean {
  if (!snapshot.triage) return false;
  set({ triage: reduceFirstAccess(snapshot.triage, { type: "reopen" }) });
  if (snapshot.backend === "servidor") scheduleDraftSave(0);
  return true;
}
