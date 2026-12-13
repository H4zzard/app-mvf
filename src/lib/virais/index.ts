/**
 * Catálogo OFICIAL de Vídeos Virais: ponto único de acesso (página, player, CLI e testes).
 * Arquivo inválido → build e testes falham (não sobe catálogo errado).
 *
 * Não há virais demonstrativos: a biblioteca só mostra vídeos reais cadastrados.
 */
import raw from "../../content/virais-oficiais.json" with { type: "json" };
import { productCatalog } from "../products/index.ts";
import { commercialInfo, coverOf } from "../products/display.ts";
import { formatBrl } from "./format.ts";
import { isVisibleTo, localUrl, type ViewerKind } from "./media.ts";
import { parseViralsFile } from "./schema.ts";
import type { MediaRef, ViralCard, ViralVideo } from "./types.ts";

export const isOfficialProduct = (id: string) => productCatalog.get(id)?.origin === "oficial";

const parsed = parseViralsFile(raw, { isOfficialProduct });
if (!parsed.ok) throw new Error(`Catálogo de vídeos virais inválido (src/content/virais-oficiais.json):\n- ${parsed.errors.join("\n- ")}`);

export function createViralCatalog(videos: ViralVideo[]) {
  const byOrder = [...videos].sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
  const byId = new Map(videos.map((v) => [v.id, v]));
  return {
    all: () => byOrder,
    get: (id: string) => byId.get(id),
    visibleTo: (viewer: ViewerKind) => byOrder.filter((v) => isVisibleTo(v, viewer)),
  };
}

export const viralsFile = parsed.file;
export const viralCatalog = createViralCatalog(parsed.file.videos);

/** URL de imagem que NÃO precisa de assinatura (arquivo local em /public). As demais vêm do servidor. */
export const publicImageUrl = (ref: MediaRef | null) => (ref && ref.provider === "local" ? localUrl(ref.key) : null);

/**
 * Dados do card para o navegador. Sem chave de arquivo, hash, bucket ou observação interna.
 * Produto do Marketplace: nome, imagem e preço vêm do cadastro oficial (preço só se conferido).
 */
export function toViralCard(v: ViralVideo, urls: { thumbnail: string | null; productImage: string | null }, products: Pick<typeof productCatalog, "get"> = productCatalog): ViralCard {
  let product: ViralCard["product"] = null;
  if (v.product) {
    const linked = v.product.marketplaceId ? products.get(v.product.marketplaceId) : undefined;
    if (linked) {
      const price = commercialInfo(linked).price;
      const cover = coverOf(linked);
      product = {
        name: linked.name,
        imageUrl: cover ? cover.src : urls.productImage,
        price: price.confirmed ? price.label : null,
        priceVerifiedAt: linked.price?.verifiedAt ?? null,
        marketplaceId: linked.id,
      };
    } else {
      const verified = v.product.priceCents !== null && v.product.priceVerifiedAt !== null;
      product = {
        name: v.product.name,
        imageUrl: urls.productImage,
        price: verified ? formatBrl(v.product.priceCents as number) : null,
        priceVerifiedAt: verified ? v.product.priceVerifiedAt : null,
        marketplaceId: null,
      };
    }
  }
  return {
    id: v.id,
    title: v.title,
    status: v.status,
    order: v.order,
    addedAt: v.addedAt,
    durationSec: v.video.durationSec,
    thumbnailUrl: urls.thumbnail,
    gmv: v.gmv ? { cents: v.gmv.amountCents, approximate: v.gmv.approximate, referenceDate: v.gmv.referenceDate, source: v.gmv.source } : null,
    caption: v.caption,
    category: v.category,
    product,
    script: v.script ? { kind: v.script.kind, text: v.script.text } : null,
    format: v.format,
    credit: v.rights.credit,
  };
}
