/**
 * Contratos da biblioteca de Vídeos Virais (catálogo OFICIAL). Puro.
 *
 * O catálogo guarda só METADADOS e CHAVES de arquivo; nunca o vídeo, nunca URL assinada.
 * Sem campos de criador (nome, arroba, foto, perfil): o validador recusa.
 */

export const VIRALS_SCHEMA_VERSION = 1;

/** Onde o arquivo mora. Trocar de provedor = trocar este campo (cards, catálogo e player não mudam). */
export type MediaProvider = "supabase" | "r2" | "local";

export interface MediaRef {
  provider: MediaProvider;
  /** Bucket (supabase/r2). `null` para arquivos locais (servidos de /public). */
  bucket: string | null;
  /** Caminho do arquivo dentro do bucket (ou de /public, no local). Nunca uma URL. */
  key: string;
}

export interface VideoAsset extends MediaRef {
  /** Medidos no arquivo enviado (npm run virais -- inspect). */
  bytes: number;
  sha256: string;
  width: number;
  height: number;
  durationSec: number;
}

export interface ImageAsset extends MediaRef {
  /** “fornecida” pela equipe ou “quadro-do-video” extraído automaticamente. Nunca gerada por IA. */
  origin: "fornecida" | "quadro-do-video";
}

export type ViralStatus = "rascunho" | "revisao" | "publicado" | "arquivado";

export interface Gmv {
  /** Faturamento BRUTO atribuído ao vídeo, em centavos. Não é lucro nem comissão. */
  amountCents: number;
  currency: "BRL";
  /** true quando foi informado arredondado (ex.: “R$ 228 mil”). */
  approximate: boolean;
  /** Data de referência do número (AAAA-MM-DD). Obrigatória para publicar. */
  referenceDate: string | null;
  /** De onde veio o número (ex.: painel da ferramenta X). Obrigatória para publicar. */
  source: string | null;
}

export interface ViralProduct {
  name: string;
  image: ImageAsset | null;
  /** Preço só com data de conferência. */
  priceCents: number | null;
  priceVerifiedAt: string | null;
  /** Produto OFICIAL do Marketplace MVF; `null` = produto externo, só referência de conteúdo. */
  marketplaceId: string | null;
}

export interface ViralScript {
  kind: "transcricao" | "roteiro";
  text: string;
  /** Só entra com autorização de uso. */
  authorized: true;
}

export interface ViralRights {
  /** Uso do vídeo autorizado para a biblioteca. Obrigatório para publicar. */
  authorized: boolean;
  /** Crédito exigido pela autorização, se houver (aparece discreto nos detalhes). */
  credit: string | null;
  /** Observação interna (não aparece para alunas). */
  note: string | null;
}

export type ViralFormat = "aparecendo" | "avatar_ia" | "maos_produto";

export interface ViralVideo {
  /** Estável. Nunca renomear (favoritos dependem dele). */
  id: string;
  /** Título interno (acessibilidade e gestão). */
  title: string;
  status: ViralStatus;
  /** Ordem de exibição (menor primeiro). */
  order: number;
  /** Data de entrada no catálogo (AAAA-MM-DD): base do “Mais recentes”. */
  addedAt: string;
  video: VideoAsset;
  thumbnail: ImageAsset | null;
  gmv: Gmv | null;
  caption: string | null;
  category: string | null;
  product: ViralProduct | null;
  script: ViralScript | null;
  /** Formato do vídeo, se informado: define a ferramenta do Estúdio. */
  format: ViralFormat | null;
  rights: ViralRights;
}

export interface ViralsFile {
  schemaVersion: number;
  updatedAt: string;
  videos: ViralVideo[];
}

/** O que vai para o navegador: sem chaves de arquivo, hash ou observações internas. */
export interface ViralCard {
  id: string;
  title: string;
  status: ViralStatus;
  order: number;
  addedAt: string;
  durationSec: number;
  thumbnailUrl: string | null;
  gmv: { cents: number; approximate: boolean; referenceDate: string | null; source: string | null } | null;
  caption: string | null;
  category: string | null;
  product: { name: string; imageUrl: string | null; price: string | null; priceVerifiedAt: string | null; marketplaceId: string | null } | null;
  script: { kind: ViralScript["kind"]; text: string } | null;
  format: ViralFormat | null;
  credit: string | null;
}
