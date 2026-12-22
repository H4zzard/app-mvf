import "server-only";
/**
 * Conteúdo PUBLICADO na Gestão para as telas das alunas (D192). SÓ NO SERVIDOR.
 *
 * Lido com a SESSÃO da aluna (`content_published`, exige acesso ativo; nunca service role). Demo local e quem não
 * tem conta → só a base do repositório (nada do banco). Função ausente (migration não aplicada) → base, como antes.
 * Falha transitória do banco → última leitura boa desta instância (ou a base): a tela nunca quebra e um item
 * tirado do ar não volta por causa de uma falha momentânea depois de lido uma vez.
 */
import { cache } from "react";
import { getViewer } from "@/lib/auth/viewer";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { officialCatalogFile } from "@/lib/catalog";
import { createProductCatalog, INCLUDE_DEMO_PRODUCTS, officialProductsFile } from "@/lib/products";
import { DEMO_PRODUCTS } from "@/demo/products";
import { viralsFile } from "@/lib/virais";
import { toOverlay, type ContentKind, type PublishedOverlay } from "./kinds.ts";
import { effectiveCatalogFile, effectiveLives, effectivePresets, effectiveProducts, effectiveVirals } from "./effective.ts";
import { cardOverlayFrom } from "./cards";
import { communityMe } from "@/lib/comunidade/server";
import { catalogForViewer, seesScale } from "@/lib/turmas/acesso";

const lastGood = new Map<ContentKind, PublishedOverlay>();
const isMissingFunction = (e: { code?: string; message?: string }) => e.code === "PGRST202" || e.code === "42883" || /Could not find the function/i.test(e.message ?? "");

/** Overlay publicado de um tipo, por requisição. null = usar só a base do repositório. */
export const publishedOverlay = cache(async (kind: ContentKind): Promise<PublishedOverlay | null> => {
  const viewer = await getViewer();
  if (viewer.kind !== "member") return null;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("content_published", { p_kind: kind });
  if (error) {
    // Função ausente (migration não aplicada) ou tipo ainda não aceito pelo banco (migration do tipo pendente): base.
    if (isMissingFunction(error) || error.code === "22023") return null;
    if (error.code !== "42501") console.error("[conteudo] falha ao ler publicado", { kind, code: error.code ?? "?" });
    return error.code === "42501" ? null : (lastGood.get(kind) ?? null);
  }
  const overlay = toOverlay(data);
  if (overlay) lastGood.set(kind, overlay);
  return overlay;
});

/**
 * Catálogo oficial de aulas efetivo (alunas reais), JÁ filtrado pela turma (D203): quem não é da turma SCALE nem da
 * equipe não recebe módulos/aulas do SCALE. Turma lida no banco com a sessão da pessoa; falha = não vê SCALE.
 */
export const effectiveCatalogForViewer = cache(async () => {
  const [modules, lessons, me] = await Promise.all([publishedOverlay("modulo"), publishedOverlay("aula"), communityMe().catch(() => null)]);
  const r = effectiveCatalogFile(officialCatalogFile, modules, lessons);
  if (r.fallback) console.error("[conteudo] catálogo publicado inválido; usando a base do repositório");
  return catalogForViewer(r.file, seesScale(me?.ok ? me.me : null));
});

/** Produtos oficiais efetivos (os demonstrativos continuam vindo de `src/demo`, só na demo/prévia). */
/** Associações publicadas dos cards da jornada da Dani (aulas complementares e prints, D193). */
export const effectiveCardOverlayForViewer = cache(async () => cardOverlayFrom(await publishedOverlay("card")));

export const effectiveProductsForViewer = cache(async () => effectiveProducts(officialProductsFile.products, await publishedOverlay("produto")));

export const effectiveViralsForViewer = cache(async () => effectiveVirals(viralsFile.videos, await publishedOverlay("viral")));

export const effectivePresetsForViewer = cache(async () => effectivePresets(await publishedOverlay("preset")));

export const effectiveLivesForViewer = cache(async () => effectiveLives(await publishedOverlay("live")));

/**
 * Lista de oficiais para o `ProductCatalogProvider` do navegador: só alunas reais (para a demo, null = base).
 * O catálogo completo (com demonstrativos) para o servidor: `effectiveProductCatalog()`.
 */
export const officialProductsForClient = cache(async () => ((await getViewer()).kind === "member" ? effectiveProductsForViewer() : null));

export const effectiveProductCatalog = cache(async () => createProductCatalog(await effectiveProductsForViewer(), INCLUDE_DEMO_PRODUCTS ? DEMO_PRODUCTS : null));
