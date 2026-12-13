/**
 * Aulas oficiais no R2 — regras PURAS (sem rede, sem React, sem segredo):
 *  - manifesto de mídia (`src/content/aulas-midia.json`): ID do arquivo → chave no bucket. Fica SÓ no
 *    servidor (o navegador nunca recebe o caminho do objeto);
 *  - portão da área de aulas reais (`MVF_AULAS_MODE`);
 *  - decisão de reprodução: recebe SÓ o ID da aula, confere quem pede e devolve a chave a assinar.
 * A assinatura (credencial de LEITURA) fica em `sign.ts`/`server.ts`.
 */

export const LESSON_ID_RE = /^l-[a-z0-9-]{1,60}$/;
export const ASSET_ID_RE = /^r2-[a-z0-9-]{1,64}$/;

export interface LessonAsset {
  /** Chave EXATA no bucket (espaços e acentos preservados). Nunca vai ao navegador. */
  key: string;
  bytes: number;
  contentType: string | null;
  /** Medido por leitura limitada do índice (moov); null = não medido. */
  durationSec: number | null;
  width: number | null;
  height: number | null;
}

export interface MediaManifest {
  version: number;
  bucket: string;
  assets: Record<string, LessonAsset>;
}

/** Valida o manifesto. Chave relativa, sem “..”, sem barra inicial, sem controle; nada de URL. */
export function parseMediaManifest(raw: unknown): { ok: true; manifest: MediaManifest } | { ok: false; errors: string[] } {
  const errors: string[] = [];
  const o = raw as Partial<MediaManifest> | null;
  if (!o || typeof o !== "object") return { ok: false, errors: ["manifesto ausente"] };
  if (!Number.isInteger(o.version)) errors.push("version: inteiro");
  if (typeof o.bucket !== "string" || !/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(o.bucket)) errors.push("bucket inválido");
  const assets: Record<string, LessonAsset> = {};
  const keys = new Set<string>();
  for (const [id, a] of Object.entries((o.assets ?? {}) as Record<string, LessonAsset>)) {
    if (!ASSET_ID_RE.test(id)) errors.push(`assets.${id}: ID inválido (r2-…)`);
    if (!a || typeof a.key !== "string" || !isSafeObjectKey(a.key)) {
      errors.push(`assets.${id}.key inválida`);
      continue;
    }
    if (keys.has(a.key)) errors.push(`assets.${id}.key repetida`);
    keys.add(a.key);
    if (!Number.isInteger(a.bytes) || a.bytes <= 0) errors.push(`assets.${id}.bytes`);
    if (a.durationSec !== null && !(typeof a.durationSec === "number" && a.durationSec > 0)) errors.push(`assets.${id}.durationSec`);
    assets[id] = { key: a.key, bytes: a.bytes, contentType: a.contentType ?? null, durationSec: a.durationSec ?? null, width: a.width ?? null, height: a.height ?? null };
  }
  if (errors.length) return { ok: false, errors };
  return { ok: true, manifest: { version: o.version as number, bucket: o.bucket as string, assets } };
}

export function isSafeObjectKey(key: string): boolean {
  return (
    key.length > 0 &&
    key.length <= 1024 &&
    !key.startsWith("/") &&
    !key.includes("..") &&
    !key.includes("//") &&
    !/^[a-z][a-z0-9+.-]*:\/\//i.test(key) &&
    !/[\u0000-\u001f\u007f\\]/.test(key)
  );
}

/* ------------------------------ Portão ------------------------------ */

/**
 * `MVF_AULAS` (servidor, D194):
 *  - liberado (PADRÃO, vazio): toda conta com acesso ativo (compra Kiwify, liberação manual ou equipe);
 *  - equipe: só papéis de equipe (admin, expert, suporte, moderação) veem as aulas reais;
 *  - desligado: ninguém (alunas veem “Em breve”) — interruptor explícito.
 * A variável antiga `MVF_AULAS_MODE` (padrão desligado) e a prévia `MVF_PREVIEW_MODULES` não têm mais efeito:
 * aula pronta nunca volta a “Em breve” por causa de configuração antiga.
 */
export type AulasMode = "desligado" | "equipe" | "liberado";

export function readAulasMode(env: Record<string, string | undefined>): AulasMode {
  const v = (env.MVF_AULAS ?? "").trim().toLowerCase();
  if (["desligado", "off", "false", "0", "nao", "não"].includes(v)) return "desligado";
  return v === "equipe" ? "equipe" : "liberado";
}

const STAFF = new Set(["admin", "expert", "support", "moderator"]);

export type AulasView = "demo" | "real" | "placeholder";

export type AulasViewer =
  /** `realPreview`: só no desenvolvimento local (modo demo + MVF_AULAS_DEMO_REAIS=true), para testar o player real. */
  | { kind: "demo"; realPreview?: boolean }
  | { kind: "member"; roles: readonly string[] }
  | { kind: "anonymous" | "denied" | "unconfigured" };

/** Qual área de aulas esta pessoa vê. Decidido no servidor; sem acesso ativo, nunca “real”. */
export function aulasViewFor(viewer: AulasViewer, mode: AulasMode): AulasView {
  if (viewer.kind === "demo") return viewer.realPreview ? "real" : "demo";
  if (viewer.kind !== "member") return "placeholder";
  if (mode === "liberado") return "real";
  if (mode === "equipe" && viewer.roles.some((r) => STAFF.has(r))) return "real";
  return "placeholder";
}

/* ---------------------------- Reprodução ---------------------------- */

/**
 * Prazo da URL assinada: o bastante para assistir com pausas (2× a duração + 10 min), entre 15 min e
 * 2 h. Vencendo no meio, o player pede outra ao servidor (que reconfere o acesso) e segue do ponto.
 */
export function lessonUrlTtlSec(durationSec: number | null): number {
  const base = durationSec ? Math.ceil(durationSec * 2 + 600) : 3600;
  return Math.min(7200, Math.max(900, base));
}

export type LessonPlaybackDeny = "unauthenticated" | "forbidden" | "invalid" | "not_found" | "unavailable";

export type LessonPlaybackDecision =
  | { kind: "sign"; key: string; ttlSec: number }
  | { kind: "deny"; code: LessonPlaybackDeny };

export interface PlayableLesson {
  id: string;
  availability: string;
  origin: string;
  media: { kind: string; assetId?: string };
}

/**
 * Decide a reprodução SÓ com o ID da aula (nunca com caminho vindo do navegador). Demo local só assina
 * com a prévia real ligada (view "real", que no modo demo exige development + MVF_AULAS_DEMO_REAIS). Falha fechado:
 * sem sessão → unauthenticated; sem acesso ativo (revogado/sem matrícula) → forbidden; área de aulas
 * fechada para esta conta → forbidden; aula inexistente, oculta, de exemplo ou sem arquivo → not_found;
 * R2 sem configuração → unavailable.
 */
export function decideLessonPlayback(input: {
  view: AulasView;
  viewerKind: AulasViewer["kind"];
  lessonId: unknown;
  getLesson: (id: string) => PlayableLesson | undefined;
  manifest: MediaManifest;
  r2Ready: boolean;
}): LessonPlaybackDecision {
  if (input.viewerKind === "anonymous" || input.viewerKind === "unconfigured") return { kind: "deny", code: "unauthenticated" };
  if (input.viewerKind === "denied") return { kind: "deny", code: "forbidden" };
  if (input.view === "placeholder") return { kind: "deny", code: "forbidden" };
  if (typeof input.lessonId !== "string" || !LESSON_ID_RE.test(input.lessonId)) return { kind: "deny", code: "invalid" };
  const lesson = input.getLesson(input.lessonId);
  if (!lesson || lesson.id !== input.lessonId || lesson.origin !== "oficial" || lesson.availability !== "disponivel") return { kind: "deny", code: "not_found" };
  if (lesson.media.kind !== "proprio" || !lesson.media.assetId) return { kind: "deny", code: "not_found" };
  const asset = input.manifest.assets[lesson.media.assetId];
  if (!asset) return { kind: "deny", code: "not_found" };
  if (!input.r2Ready) return { kind: "deny", code: "unavailable" };
  return { kind: "sign", key: asset.key, ttlSec: lessonUrlTtlSec(asset.durationSec) };
}

/** Mensagens da tela (sem detalhe técnico). */
export const LESSON_PLAYBACK_MESSAGE: Record<LessonPlaybackDeny | "rate_limited" | "error", string> = {
  unauthenticated: "Sua sessão terminou. Entre de novo para assistir.",
  forbidden: "Seu acesso às aulas não está ativo no momento.",
  invalid: "Aula não encontrada.",
  not_found: "O vídeo desta aula não está disponível.",
  unavailable: "O vídeo está temporariamente indisponível. Tente de novo em instantes.",
  rate_limited: "Muitos pedidos em pouco tempo. Aguarde alguns minutos e tente de novo.",
  error: "Não foi possível carregar o vídeo. Verifique sua conexão e tente de novo.",
};

/**
 * Volta da aula para o plano (`?voltar=`): só caminho INTERNO do Meu Plano com âncora simples, ou o
 * plano da Dani com o ID do card (`/jornada/plano#<card>`, etapa 04). Qualquer outra coisa (URL externa,
 * //, protocolo, parâmetros) é ignorada.
 */
export function safeReturnHref(v: string | null | undefined): string | null {
  if (!v) return null;
  if (/^\/jornada\/plano(?:#(?:B\d{2}|V[1-3]|PRES))?$/.test(v)) return v;
  return /^\/meu-plano(?:\/[a-z0-9-]{1,40}){0,3}(?:#[A-Za-z0-9-]{1,60})?$/.test(v) ? v : null;
}
