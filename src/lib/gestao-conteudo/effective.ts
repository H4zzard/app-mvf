/**
 * Conteúdo EFETIVO para as alunas (D192): base do repositório + publicado na Gestão. PURO.
 * Uma única lista por tipo (sem catálogo paralelo): ver `mergeOverlay`. Dado do banco passa de novo pelos
 * validadores; inválido é ignorado e o catálogo nunca quebra a tela.
 */
import type { CatalogFile, CatalogLesson, CatalogModule } from "../../types/catalog.ts";
import { parseCatalogFile } from "../catalog/schema.ts";
import { parseProduct } from "../products/schema.ts";
import type { Product } from "../products/types.ts";
import { parseViral } from "../virais/schema.ts";
import type { ViralVideo } from "../virais/types.ts";
import type { LessonAsset } from "../aulas-r2/media.ts";
import { BASE_PRESETS, parsePreset, sortPresets, type AiPreset } from "../studio-ai/presets.ts";
import { mergeOverlay, type PublishedOverlay } from "./kinds.ts";
import { parseLive, type OfficialLive } from "./lives.ts";
import { normalizeForPublish, parseMediaAsset } from "./validate.ts";

const asLesson = (d: Record<string, unknown>) => d as unknown as CatalogLesson;
const asModule = (d: Record<string, unknown>) => d as unknown as CatalogModule;

/**
 * Catálogo de aulas efetivo. Aulas de módulo fora do ar saem junto; pré-requisitos/aliases/materiais que
 * apontam para aula fora do ar são limpos. Se ainda assim o arquivo não validar, volta à base (nunca quebra).
 */
export function effectiveCatalogFile(base: CatalogFile, modules: PublishedOverlay | null, lessons: PublishedOverlay | null): { file: CatalogFile; fallback: boolean } {
  if (!modules && !lessons) return { file: base, fallback: false };
  const mods = mergeOverlay(base.modules, modules, (d) => asModule(normalizeForPublish("modulo", d)));
  const modIds = new Set(mods.map((m) => m.id));
  const less = mergeOverlay(base.lessons, lessons, (d) => asLesson(normalizeForPublish("aula", d))).filter((l) => modIds.has(l.moduleId));
  const lessonIds = new Set(less.map((l) => l.id));
  const file: CatalogFile = {
    ...base,
    modules: mods,
    lessons: less.map((l) => ({ ...l, prerequisites: (l.prerequisites ?? []).filter((p) => lessonIds.has(p)) })),
    materials: base.materials.map((m) => (m.lessonId && !lessonIds.has(m.lessonId) ? { ...m, lessonId: null } : m)),
    lessonAliases: Object.fromEntries(Object.entries(base.lessonAliases).filter(([, to]) => lessonIds.has(to))),
  };
  const parsed = parseCatalogFile(file, { requireOfficial: true });
  return parsed.ok ? { file: parsed.file, fallback: false } : { file: base, fallback: true };
}

/** Produtos oficiais efetivos (o publicado na Gestão é aprovado; rascunho nunca aparece). */
export function effectiveProducts(base: readonly Product[], overlay: PublishedOverlay | null): Product[] {
  return mergeOverlay(base, overlay, (d, id) => {
    const r = parseProduct(normalizeForPublish("produto", { ...d, id }), `produto(${id})`);
    return r.product && r.errors.length === 0 ? r.product : null;
  });
}

/** Vídeos virais efetivos (publicado na Gestão = status “publicado”). */
export function effectiveVirals(base: readonly ViralVideo[], overlay: PublishedOverlay | null): ViralVideo[] {
  return mergeOverlay(base, overlay, (d, id) => {
    const r = parseViral(normalizeForPublish("viral", { ...d, id }));
    return r.video && r.errors.length === 0 ? r.video : null;
  });
}

/** Presets publicados (base = 13 originais). */
export function effectivePresets(overlay: PublishedOverlay | null): AiPreset[] {
  return sortPresets(mergeOverlay(BASE_PRESETS, overlay, (d, id) => parsePreset({ ...d, id }, id).preset));
}

/** Lives oficiais publicadas (não há base no repositório). */
export function effectiveLives(overlay: PublishedOverlay | null): OfficialLive[] {
  return mergeOverlay([], overlay, (d, id) => parseLive({ ...d, id }, id).live);
}

/** Manifesto de vídeos das aulas: arquivos do repositório + arquivos registrados e publicados na Gestão. */
export function effectiveAssets(base: Readonly<Record<string, LessonAsset>>, overlay: PublishedOverlay | null): Record<string, LessonAsset> {
  if (!overlay) return { ...base };
  const out: Record<string, LessonAsset> = {};
  const hidden = new Set(overlay.hidden);
  for (const [id, a] of Object.entries(base)) if (!hidden.has(id) && !overlay.items.some((i) => i.id === id)) out[id] = a;
  for (const i of overlay.items) {
    const a = parseMediaAsset({ ...i.data, id: i.id }, i.id).asset;
    if (a) out[a.id] = { key: a.key, bytes: a.bytes, contentType: a.contentType, durationSec: a.durationSec, width: a.width, height: a.height };
  }
  return out;
}
