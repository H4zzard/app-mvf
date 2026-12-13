/**
 * Base inicial da Gestão (D192): o conteúdo que HOJE está nos arquivos do repositório, com os MESMOS IDs.
 * Importada pelo admin (“Importar base”) com `gestao_content_seed`, que é idempotente e nunca sobrescreve
 * um item que já existe no banco. PURO (imports relativos `.ts`).
 *
 * Publicado na base = o que as alunas já veem hoje (aulas/módulos oficiais, produtos aprovados, virais
 * publicados, os 13 presets, as aulas complementares de cada card). O resto entra como rascunho (as alunas continuam sem ver).
 */
import { officialCatalogFile } from "../catalog/index.ts";
import { officialProductsFile } from "../products/index.ts";
import { isApprovedOfficial } from "../products/display.ts";
import { viralsFile } from "../virais/index.ts";
import { BASE_PRESETS } from "../studio-ai/presets.ts";
import { CARD_LESSON_COMPLEMENTS } from "../../config/jornada-dani.ts";
import { itemIdFromCard } from "./cards.ts";
import type { ContentKind } from "./kinds.ts";

export interface SeedItem {
  id: string;
  data: Record<string, unknown>;
  published: boolean;
}

const obj = (v: unknown) => JSON.parse(JSON.stringify(v)) as Record<string, unknown>;

export const SEEDABLE_KINDS = ["modulo", "aula", "produto", "viral", "preset", "card"] as const satisfies readonly ContentKind[];
export type SeedableKind = (typeof SEEDABLE_KINDS)[number];
export const isSeedable = (k: ContentKind): k is SeedableKind => (SEEDABLE_KINDS as readonly string[]).includes(k);

export function seedItems(kind: SeedableKind): SeedItem[] {
  switch (kind) {
    case "modulo":
      return officialCatalogFile.modules.map((m) => ({ id: m.id, data: obj(m), published: true }));
    case "aula":
      return officialCatalogFile.lessons.map((l) => ({ id: l.id, data: obj(l), published: true }));
    case "produto":
      return officialProductsFile.products.map((p) => ({ id: p.id, data: obj(p), published: isApprovedOfficial(p) }));
    case "viral":
      return viralsFile.videos.map((v) => ({ id: v.id, data: obj(v), published: v.status === "publicado" }));
    case "preset":
      return BASE_PRESETS.map((p) => ({ id: p.id, data: obj(p), published: true }));
    case "card":
      // Só as complementares de hoje (D191). Prints da D191 continuam no código (cópias de quadros da Dani).
      return Object.entries(CARD_LESSON_COMPLEMENTS).map(([card, list]) => ({ id: itemIdFromCard(card), data: { aulas: list.map((x) => x.id), prints: [] }, published: true }));
  }
}
