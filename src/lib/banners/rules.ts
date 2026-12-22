/**
 * Banners do topo do Início e das Aulas (D199). Módulo PURO (sem React, sem rede, sem `Date` implícito):
 * formato da configuração, validação dos campos, links seguros e leitura das medidas da imagem.
 *
 * - São sempre 4 posições (slides). Cada uma pode estar ligada ou desligada, ter imagem própria para
 *   computador/tablet (obrigatória para ligar) e, se quiser, uma versão para celular.
 * - Clicável é opcional; link só `https://` ou caminho interno do app (`/aulas`). Nada de `javascript:`.
 * - Só a equipe com `content:publish` (admin) altera; a regra é conferida no servidor (`server.ts`).
 */

export const BANNER_SLOTS = 4;
export const BANNER_PLACEMENTS = ["inicio", "aulas"] as const;
export type BannerPlacement = (typeof BANNER_PLACEMENTS)[number];
export const PLACEMENT_LABEL: Record<BannerPlacement, string> = { inicio: "Início", aulas: "Aulas" };

export type BannerVariant = "desktop" | "mobile";
export const BANNER_MIME = ["image/jpeg", "image/png", "image/webp"] as const;
export type BannerMime = (typeof BANNER_MIME)[number];
export const BANNER_MAX_BYTES = 3 * 1024 * 1024;

/** Medidas pedidas na caixa de envio. A proporção é conferida com tolerância de 4%. */
export const BANNER_SPECS: Record<BannerVariant, { label: string; width: number; height: number; ratio: number; minWidth: number; ratioLabel: string }> = {
  desktop: { label: "Computador e tablet", width: 1800, height: 600, ratio: 3, minWidth: 1200, ratioLabel: "3:1" },
  mobile: { label: "Celular (opcional)", width: 1200, height: 600, ratio: 2, minWidth: 800, ratioLabel: "2:1" },
};
const RATIO_TOLERANCE = 0.04;

export const ALT_MAX = 140;
export const LINK_MAX = 500;

export interface BannerImage {
  key: string;
  width: number;
  height: number;
}

export interface BannerSlide {
  active: boolean;
  placements: BannerPlacement[];
  desktop: BannerImage | null;
  mobile: BannerImage | null;
  /** Descrição da imagem para leitores de tela (obrigatória para ligar). */
  alt: string;
  clickable: boolean;
  link: string | null;
  /** AAAA-MM-DD (horário de Brasília), inclusive. */
  startsOn: string | null;
  endsOn: string | null;
}

export interface BannerConfig {
  schema: 1;
  revision: number;
  updatedAt: string | null;
  slides: BannerSlide[];
}

export const emptySlide = (): BannerSlide => ({
  active: false,
  placements: ["inicio", "aulas"],
  desktop: null,
  mobile: null,
  alt: "",
  clickable: false,
  link: null,
  startsOn: null,
  endsOn: null,
});

export const emptyConfig = (): BannerConfig => ({ schema: 1, revision: 0, updatedAt: null, slides: Array.from({ length: BANNER_SLOTS }, emptySlide) });

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const DATE_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
export const KEY_RE = /^slides\/[a-z0-9-]{8,80}\.(jpg|png|webp)$/;

function parseImage(v: unknown): BannerImage | null {
  if (!isObj(v) || typeof v.key !== "string" || !KEY_RE.test(v.key)) return null;
  const w = Number(v.width), h = Number(v.height);
  if (!Number.isInteger(w) || !Number.isInteger(h) || w <= 0 || h <= 0) return null;
  return { key: v.key, width: w, height: h };
}

/** Lê a configuração guardada. Qualquer coisa fora do formato vira posição vazia (falha fechada). */
export function parseConfig(raw: unknown): BannerConfig {
  const base = emptyConfig();
  if (!isObj(raw) || raw.schema !== 1) return base;
  const slides = Array.isArray(raw.slides) ? raw.slides : [];
  base.revision = Number.isInteger(raw.revision) && (raw.revision as number) >= 0 ? (raw.revision as number) : 0;
  base.updatedAt = typeof raw.updatedAt === "string" ? raw.updatedAt : null;
  base.slides = base.slides.map((empty, i) => {
    const s = slides[i];
    if (!isObj(s)) return empty;
    const placements = Array.isArray(s.placements) ? BANNER_PLACEMENTS.filter((p) => (s.placements as unknown[]).includes(p)) : empty.placements;
    const link = typeof s.link === "string" ? safeBannerHref(s.link) : null;
    const slide: BannerSlide = {
      active: s.active === true,
      placements,
      desktop: parseImage(s.desktop),
      mobile: parseImage(s.mobile),
      alt: typeof s.alt === "string" ? s.alt.slice(0, ALT_MAX) : "",
      clickable: s.clickable === true && link !== null,
      link,
      startsOn: typeof s.startsOn === "string" && DATE_RE.test(s.startsOn) ? s.startsOn : null,
      endsOn: typeof s.endsOn === "string" && DATE_RE.test(s.endsOn) ? s.endsOn : null,
    };
    // Ligado sem imagem ou sem descrição nunca aparece (e é guardado como desligado).
    if (!slide.desktop || !slide.alt.trim()) slide.active = false;
    return slide;
  });
  return base;
}

/**
 * Link aceito no banner: `https://…` (abre em nova aba) ou caminho interno começando com uma `/` só
 * (ex.: `/aulas`, `/marketplace?x=1`). Devolve o link limpo ou null.
 */
export function safeBannerHref(input: string): string | null {
  const v = input.trim();
  if (!v || v.length > LINK_MAX || /\s/.test(v)) return null;
  if (v.startsWith("/")) {
    if (v.startsWith("//") || v.startsWith("/\\")) return null;
    return /^\/[A-Za-z0-9\-._~/?#[\]@!$&'()*+,;=%]*$/.test(v) ? v : null;
  }
  try {
    const u = new URL(v);
    if (u.protocol !== "https:" || !u.hostname.includes(".") || u.username || u.password) return null;
    return u.toString();
  } catch {
    return null;
  }
}

export const isExternalHref = (href: string) => href.startsWith("https://");

export interface SlideInput {
  active: boolean;
  placements: BannerPlacement[];
  alt: string;
  clickable: boolean;
  link: string;
  startsOn: string;
  endsOn: string;
}

/** Valida o que a equipe preencheu para uma posição. Mensagens prontas para a tela. */
export function applySlideInput(current: BannerSlide, input: SlideInput): { ok: true; slide: BannerSlide } | { ok: false; errors: string[] } {
  const errors: string[] = [];
  const alt = input.alt.trim().replace(/\s+/g, " ");
  if (alt.length > ALT_MAX) errors.push(`A descrição da imagem pode ter até ${ALT_MAX} caracteres.`);
  const placements = BANNER_PLACEMENTS.filter((p) => input.placements.includes(p));
  let link: string | null = null;
  if (input.clickable) {
    link = safeBannerHref(input.link);
    if (!link) errors.push("Link inválido. Use um endereço que comece com https:// ou um caminho do app, como /aulas.");
  } else if (input.link.trim()) {
    link = safeBannerHref(input.link); // guardado para quando voltar a ser clicável
  }
  const startsOn = input.startsOn.trim() || null;
  const endsOn = input.endsOn.trim() || null;
  if (startsOn && !DATE_RE.test(startsOn)) errors.push("Data de início inválida.");
  if (endsOn && !DATE_RE.test(endsOn)) errors.push("Data de fim inválida.");
  if (startsOn && endsOn && endsOn < startsOn) errors.push("A data de fim vem antes da data de início.");
  if (input.active) {
    if (!current.desktop) errors.push("Envie a imagem do banner (computador e tablet) antes de ligar.");
    if (!alt) errors.push("Escreva a descrição da imagem antes de ligar (é lida para quem usa leitor de tela).");
    if (!placements.length) errors.push("Escolha onde o banner aparece: Início, Aulas ou os dois.");
  }
  if (errors.length) return { ok: false, errors };
  return { ok: true, slide: { ...current, active: input.active, placements, alt, clickable: input.clickable, link, startsOn, endsOn } };
}

/** Data de hoje no horário de Brasília (AAAA-MM-DD), a partir de um instante dado. */
export function brDate(now: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export interface VisibleSlide {
  position: number;
  desktop: BannerImage;
  mobile: BannerImage | null;
  alt: string;
  href: string | null;
}

/** Posições que as alunas veem agora num lugar (ligadas, com imagem, no período e na ordem). */
export function visibleSlides(config: BannerConfig, placement: BannerPlacement, today: string): VisibleSlide[] {
  return config.slides.flatMap((s, i) => {
    if (!s.active || !s.desktop || !s.alt.trim() || !s.placements.includes(placement)) return [];
    if (s.startsOn && today < s.startsOn) return [];
    if (s.endsOn && today > s.endsOn) return [];
    return [{ position: i + 1, desktop: s.desktop, mobile: s.mobile, alt: s.alt, href: s.clickable && s.link ? s.link : null }];
  });
}

/** Troca a posição de dois slides (para “Subir”/“Descer”). */
export function moveSlide(config: BannerConfig, index: number, dir: -1 | 1): BannerConfig | null {
  const to = index + dir;
  if (index < 0 || index >= BANNER_SLOTS || to < 0 || to >= BANNER_SLOTS) return null;
  const slides = [...config.slides];
  [slides[index], slides[to]] = [slides[to], slides[index]];
  return { ...config, slides };
}

// ---------------------------------------------------------------------------------------------
// Medidas da imagem a partir dos bytes (JPG, PNG, WebP). Nada de decodificar a imagem inteira.
// ---------------------------------------------------------------------------------------------

export interface ImageInfo {
  mime: BannerMime;
  width: number;
  height: number;
}

export function imageInfo(b: Uint8Array): ImageInfo | null {
  if (b.length < 30) return null;
  // PNG: assinatura + IHDR
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) {
    const w = (b[16] << 24) | (b[17] << 16) | (b[18] << 8) | b[19];
    const h = (b[20] << 24) | (b[21] << 16) | (b[22] << 8) | b[23];
    return w > 0 && h > 0 ? { mime: "image/png", width: w >>> 0, height: h >>> 0 } : null;
  }
  // JPEG: percorre os marcadores até um SOFn
  if (b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) return null;
      const m = b[i + 1];
      if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) {
        i += 2;
        continue;
      }
      const len = (b[i + 2] << 8) | b[i + 3];
      if ((m >= 0xc0 && m <= 0xc3) || (m >= 0xc5 && m <= 0xc7) || (m >= 0xc9 && m <= 0xcb) || (m >= 0xcd && m <= 0xcf)) {
        const h = (b[i + 5] << 8) | b[i + 6];
        const w = (b[i + 7] << 8) | b[i + 8];
        return w > 0 && h > 0 ? { mime: "image/jpeg", width: w, height: h } : null;
      }
      if (len < 2) return null;
      i += 2 + len;
    }
    return null;
  }
  // WebP: RIFF....WEBP + VP8 / VP8L / VP8X
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) {
    const chunk = String.fromCharCode(b[12], b[13], b[14], b[15]);
    if (chunk === "VP8X") {
      const w = 1 + (b[24] | (b[25] << 8) | (b[26] << 16));
      const h = 1 + (b[27] | (b[28] << 8) | (b[29] << 16));
      return { mime: "image/webp", width: w, height: h };
    }
    if (chunk === "VP8L" && b[20] === 0x2f) {
      const bits = b[21] | (b[22] << 8) | (b[23] << 16) | (b[24] << 24);
      return { mime: "image/webp", width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
    }
    if (chunk === "VP8 " && b[23] === 0x9d && b[24] === 0x01 && b[25] === 0x2a) {
      return { mime: "image/webp", width: (b[26] | (b[27] << 8)) & 0x3fff, height: (b[28] | (b[29] << 8)) & 0x3fff };
    }
  }
  return null;
}

/** Confere tipo, tamanho e medidas para a versão pedida. Devolve a mensagem para a tela ou null se ok. */
export function checkBannerImage(variant: BannerVariant, bytes: number, info: ImageInfo | null): string | null {
  const spec = BANNER_SPECS[variant];
  if (!info) return "Formato não reconhecido. Envie JPG, PNG ou WebP.";
  if (bytes > BANNER_MAX_BYTES) return "A imagem passa de 3 MB. Exporte de novo com mais compressão (JPG ou WebP).";
  const ratio = info.width / info.height;
  if (Math.abs(ratio - spec.ratio) / spec.ratio > RATIO_TOLERANCE)
    return `A imagem tem ${info.width} × ${info.height} px. Para ${spec.label.toLowerCase()}, use a proporção ${spec.ratioLabel} (ideal ${spec.width} × ${spec.height} px).`;
  if (info.width < spec.minWidth) return `A imagem tem ${info.width} px de largura: fica borrada. Use pelo menos ${spec.minWidth} px (ideal ${spec.width} × ${spec.height} px).`;
  return null;
}

export const extensionFor = (mime: BannerMime) => (mime === "image/jpeg" ? "jpg" : mime === "image/png" ? "png" : "webp");
export const isBannerMime = (v: unknown): v is BannerMime => typeof v === "string" && (BANNER_MIME as readonly string[]).includes(v);
