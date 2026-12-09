import "server-only";
/**
 * Runtime do Assistente MVF no SERVIDOR: quem pode usar, qual repositório,
 * qual busca e qual modelo. Toda Server Action do chat passa por aqui.
 *
 * - Demo local: repositório em memória por aba (`demo:<id da aba>`), base do
 *   repositório (rascunhos rotulados) e modelo local — ou DeepSeek, só se o
 *   operador configurar a chave E ligar MVF_SUPPORT_AI_ENABLED.
 * - Conta real: só com MVF_SUPPORT_AI_ENABLED=true + MVF_SUPPORT_STORE=supabase
 *   (migration aplicada) + DeepSeek configurada + chave de serviço. Senão: indisponível.
 *   Nada de “IA de mentira” para alunas reais.
 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { getViewer } from "@/lib/auth/viewer";
import { adminRequestStatus, can } from "@/lib/auth/permissions";
import { readConfig } from "@/lib/config/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { allRepoKnowledge, guideAudienceOf, lessonHref, resolveLessonForSession } from "./base";
import { journeyContext, journeyOf, journeyRetriever, type StudentJourney } from "./journey";
import { loadStudentState } from "@/lib/data/student-repo";
import { getScaleContext } from "@/lib/plano-scale/server";
import { entryFactsOf } from "@/lib/plano-scale/context";
import { chatAvailability, providerStatus, readSupportConfig, remoteModelEnabled, type SupportConfig } from "./config";
import { createDeepSeekProvider } from "./deepseek";
import type { EngineDeps } from "./engine";
import { parseKnowledgeFile, usableDocuments } from "./knowledge";
import { createLocalProvider } from "./local-provider";
import { chunksFromSearchRows, createMemoryRetriever, type Retriever, type SearchRow } from "./retrieval";
import { createMemoryStore, type Limits, type SupportStore } from "./store";
import { createSupabaseStore } from "./supabase-store";
import { SUMMARY_PROMPT, SYSTEM_PROMPT } from "./system-prompt";
import { transcriptFileName } from "./transcript";
import type { KnowledgeDocument } from "./types";

export type RuntimeError = "unauthenticated" | "forbidden" | "unavailable" | "invalid_tab" | "provider_not_configured";

export interface SupportRuntime {
  ownerId: string;
  ownerLabel: string;
  demo: boolean;
  store: SupportStore;
  limits: Limits;
  config: SupportConfig;
  engine: EngineDeps;
  providerLabel: string;
  /** Canal oficial verificado para encaminhamento humano (MVF_SUPPORT_CONTACT_URL), ou null. */
  contactUrl: string | null;
}

const TAB_RE = /^[0-9a-f-]{36}$/;
const IDLE_DEMO_MS = 2 * 60 * 60 * 1000;

// Singletons do processo (o adaptador de demonstração vive só na memória deste servidor).
const g = globalThis as unknown as {
  __mvfSupportMemory?: ReturnType<typeof createMemoryStore>;
  __mvfSupportDemoRetriever?: Retriever;
  __mvfSupportRate?: Map<string, number[]>;
};

function demoStore() {
  g.__mvfSupportMemory ??= createMemoryStore();
  g.__mvfSupportMemory.purgeOwnersIdleSince(IDLE_DEMO_MS);
  return g.__mvfSupportMemory;
}

/**
 * Só em desenvolvimento: MVF_SUPPORT_LOCAL_KB=<pasta> soma à demo uma base local fora do Git
 * (ex.: modulos/base-nina), para testar o conteúdo do curso antes de importar no banco.
 * Em produção a base vem SEMPRE do banco (só aprovados).
 */
function localCourseBase(): KnowledgeDocument[] {
  const dir = process.env.MVF_SUPPORT_LOCAL_KB;
  if (!dir || process.env.NODE_ENV !== "development") return [];
  const root = resolve(dir);
  if (!existsSync(root)) return [];
  const files: string[] = [];
  const walk = (d: string) => {
    for (const f of readdirSync(d)) {
      const p = join(d, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.(md|txt|vtt|srt)$/i.test(f) && !/^LEIA-ME|^modelo/i.test(f)) files.push(p);
    }
  };
  walk(root);
  return files.flatMap((f) => {
    const r = parseKnowledgeFile(relative(root, f), readFileSync(f, "utf8"));
    return r.ok ? [r.doc] : [];
  });
}

function demoRetriever(): Retriever {
  g.__mvfSupportDemoRetriever ??= createMemoryRetriever(usableDocuments([...allRepoKnowledge(), ...localCourseBase()], { includeDrafts: true, audience: "alunas" }));
  return g.__mvfSupportDemoRetriever;
}

/** Busca na base do banco (só documentos aprovados). */
function supabaseRetriever(service: ReturnType<typeof createSupabaseAdminClient>): Retriever {
  return {
    async search(query, opts = {}) {
      if (!service || !query.trim()) return [];
      const { data, error } = await service.rpc("support_search_knowledge", { p_query: query, p_limit: opts.limit ?? 4, p_include_drafts: false });
      if (error || !Array.isArray(data)) return [];
      return chunksFromSearchRows(data as SearchRow[]);
    },
  };
}

/**
 * Fase da jornada da aluna para a Nina (D173), com a MESMA leitura da porta de entrada (sessão já
 * autorizada). Só a fase e se há plano anterior; nenhuma resposta ou dado pessoal. Falha de leitura
 * vira “desconhecido” (a Nina pergunta qual tela a aluna vê), nunca “sem plano”.
 */
async function studentJourney(userId: string): Promise<StudentJourney> {
  try {
    const [ctx, state] = await Promise.all([getScaleContext(), loadStudentState(userId)]);
    const facts = entryFactsOf(ctx, { hasOldProfile: state.profile !== null, hasOldPlan: state.revision > 0 });
    return journeyOf({ ...facts, invite: ctx.gate.mode === "persistido" && ctx.gate.invite });
  } catch {
    return { phase: "desconhecido", hasOldPlan: false };
  }
}

/** Limitador de frequência por usuária no processo (1ª barreira; o banco aplica os limites reais). */
export function rateLimited(ownerId: string, now = Date.now()): boolean {
  g.__mvfSupportRate ??= new Map();
  const list = (g.__mvfSupportRate.get(ownerId) ?? []).filter((t) => now - t < 60_000);
  if (list.length && now - list[list.length - 1] < 1_500) return true; // 1 envio a cada 1,5 s
  if (list.length >= 12) return true; // 12 por minuto
  list.push(now);
  g.__mvfSupportRate.set(ownerId, list);
  return false;
}

export async function getSupportRuntime(tabId: string | null): Promise<{ ok: true; runtime: SupportRuntime } | { ok: false; error: RuntimeError }> {
  const viewer = await getViewer();
  const config = readSupportConfig();
  const app = readConfig();
  const limits: Limits = {
    maxMessagesPerConversation: config.maxMessagesPerConversation,
    dailyMessagesPerUser: config.dailyMessagesPerUser,
    pendingStaleMs: config.timeoutMs * 2,
  };
  const remote = remoteModelEnabled(config);
  // Seleção EXPLÍCITA: com MVF_SUPPORT_PROVIDER=deepseek nunca cai no modelo local escondido.
  const provider = remote && config.deepseek
    ? createDeepSeekProvider({ ...config.deepseek, maxOutputTokens: config.maxOutputTokens })
    : createLocalProvider();
  const log = (line: string) => console.info(line); // sem conteúdo, sem chave
  const base = { systemPrompt: SYSTEM_PROMPT, summaryPrompt: SUMMARY_PROMPT, recentWindow: config.recentWindow, timeoutMs: config.timeoutMs, lessonHref, log, humanChannel: Boolean(app.supportContactUrl) };

  if (viewer.kind === "demo") {
    if (!tabId || !TAB_RE.test(tabId)) return { ok: false, error: "invalid_tab" };
    if (!providerStatus(config).ready) return { ok: false, error: "provider_not_configured" };
    const store = demoStore();
    return {
      ok: true,
      runtime: {
        ownerId: `demo:${tabId}`,
        ownerLabel: "Aluna demo (demonstração)",
        demo: true,
        store,
        limits,
        config,
        engine: {
          ...base,
          store,
          provider,
          retriever: journeyRetriever(demoRetriever(), null, guideAudienceOf),
          demo: true,
          resolveLesson: (id) => resolveLessonForSession(id, { demo: true }),
          studentContext: journeyContext(null),
        },
        providerLabel: provider.label,
        contactUrl: app.supportContactUrl,
      },
    };
  }
  if (viewer.kind === "anonymous" || viewer.kind === "unconfigured") return { ok: false, error: "unauthenticated" };
  if (viewer.kind !== "member") return { ok: false, error: "forbidden" };
  if (!chatAvailability(config, "member").available || !remote) return { ok: false, error: "unavailable" };
  const service = createSupabaseAdminClient();
  if (!service) return { ok: false, error: "unavailable" };
  const store = createSupabaseStore(await createSupabaseServerClient(), service);
  const journey = await studentJourney(viewer.userId);
  return {
    ok: true,
    runtime: {
      ownerId: viewer.userId,
      // Nome autorizado (o mesmo da saudação do app). Nunca e-mail.
      ownerLabel: (viewer.displayName ?? "").trim().slice(0, 120) || "Aluna",
      demo: false,
      store,
      limits,
      config,
      engine: {
        ...base,
        store,
        provider,
        retriever: journeyRetriever(supabaseRetriever(service), journey, guideAudienceOf),
        demo: false,
        resolveLesson: (id) => resolveLessonForSession(id, { demo: false }),
        studentContext: journeyContext(journey),
      },
      providerLabel: provider.label,
      contactUrl: app.supportContactUrl,
    },
  };
}

const HINTS: Record<string, string> = {
  disabled: "MVF_SUPPORT_AI_ENABLED não está como true neste deploy (mudou na Vercel? faça Redeploy)",
  no_store: "MVF_SUPPORT_STORE precisa ser supabase",
  local_provider: "MVF_SUPPORT_PROVIDER precisa ser deepseek",
  missing_key: "DEEPSEEK_API_KEY ausente (ou DEEPSEEK_BASE_URL sem https://)",
  no_service_role: "SUPABASE_SERVICE_ROLE_KEY ausente no servidor",
};
const unavailableHint = (reason: string | undefined) => (reason && HINTS[reason]) || "configuração incompleta";

/** O chat aparece para esta sessão? (decisão no servidor, para a página). */
export async function supportChatStatus(): Promise<{ available: boolean; demo: boolean; providerLabel: string; providerKind: "deepseek" | "local"; reason?: string }> {
  const viewer = await getViewer();
  const config = readSupportConfig();
  const remote = remoteModelEnabled(config);
  const providerLabel = remote && config.deepseek ? `DeepSeek (${config.deepseek.model})` : "modelo local (sem IA)";
  const providerKind = remote ? ("deepseek" as const) : ("local" as const);
  if (viewer.kind === "demo") {
    const a = chatAvailability(config, "demo");
    return { available: a.available, demo: true, providerLabel, providerKind, ...(a.reason ? { reason: a.reason } : {}) };
  }
  if (viewer.kind !== "member") return { available: false, demo: false, providerLabel, providerKind };
  const a = chatAvailability(config, "member");
  const hasService = Boolean(readConfig().serviceRoleKey);
  const ok = a.available && hasService;
  // Diagnóstico para quem opera (logs da Vercel): só o NOME do que falta, nunca valores.
  if (!ok) console.warn(`[nina] chat indisponível para conta real: ${unavailableHint(a.reason ?? (hasService ? undefined : "no_service_role"))}`);
  return { available: ok, demo: false, providerLabel, providerKind, ...(a.reason ? { reason: a.reason } : {}) };
}

/* ------------------------------- Equipe ------------------------------- */

/**
 * Consulta de atendimentos pela equipe (admin/support). Autorização em DUAS camadas:
 * permissão do app aqui + função SQL que confere o papel e registra o acesso.
 * Ainda sem tela: será ligada ao painel de gestão real depois da ativação.
 */
export async function listConversationsForStaff(filters: { status?: string; from?: string; to?: string; idPrefix?: string; handoffOnly?: boolean } = {}) {
  const viewer = await getViewer();
  if (viewer.kind !== "member" || !can(viewer.roles, "support:history")) return { ok: false as const, error: "forbidden" as const };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("support_admin_list", {
    p_status: filters.status ?? null,
    p_from: filters.from ?? null,
    p_to: filters.to ?? null,
    p_id_prefix: filters.idPrefix ?? null,
    p_handoff_only: filters.handoffOnly ?? false,
  });
  return error ? { ok: false as const, error: "unavailable" as const } : { ok: true as const, rows: data };
}

export async function getConversationForStaff(conversationId: string) {
  const viewer = await getViewer();
  if (viewer.kind !== "member" || !can(viewer.roles, "support:history")) return { ok: false as const, error: "forbidden" as const };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("support_admin_get", { p_conversation: conversationId });
  return error || !data ? { ok: false as const, error: "not_found" as const } : { ok: true as const, data };
}

/**
 * Exportação do TXT pela equipe (admin/support · support:history). Três barreiras:
 * permissão do app aqui, papel conferido na função SQL `support_admin_export` e registro
 * do acesso em admin_audit_log. A aluna não tem caminho equivalente.
 */
export async function exportTranscriptForStaff(conversationId: string): Promise<
  { ok: true; fileName: string; text: string } | { ok: false; error: "unauthenticated" | "forbidden" | "not_found" | "not_closed" | "unavailable" }
> {
  const viewer = await getViewer();
  const status = adminRequestStatus(viewer, "support:history");
  if (status !== 200) return { ok: false, error: status === 401 ? "unauthenticated" : "forbidden" };
  if (!/^[0-9a-f-]{36}$/i.test(conversationId)) return { ok: false, error: "not_found" };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("support_admin_export", { p_conversation: conversationId });
  if (error) return { ok: false, error: error.code === "42501" ? "forbidden" : "unavailable" };
  const r = data as { ok: boolean; error?: string; id?: string; started_at?: string; transcript?: string } | null;
  if (!r?.ok || !r.transcript || !r.id || !r.started_at) return { ok: false, error: r?.error === "not_closed" ? "not_closed" : "not_found" };
  return { ok: true, fileName: transcriptFileName({ id: r.id, startedAt: new Date(r.started_at).toISOString() }), text: r.transcript };
}
