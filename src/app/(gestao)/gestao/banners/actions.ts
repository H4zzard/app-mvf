"use server";
/**
 * Banners do Início e das Aulas (D199). Cada Action REAUTORIZA no servidor: Gestão real ligada + papel do banco
 * com `content:publish` (admin). O navegador manda só a posição, os campos e a revisão vista; a imagem vai direto
 * ao Storage por URL assinada e o servidor confere tipo/tamanho/medidas antes de usar.
 */
import { revalidatePath, updateTag } from "next/cache";
import { gestaoMode } from "@/lib/admin/gestao-mode";
import { can } from "@/lib/auth/permissions";
import { getViewer } from "@/lib/auth/viewer";
import {
  applySlideInput,
  BANNER_MAX_BYTES,
  BANNER_PLACEMENTS,
  BANNER_SLOTS,
  isBannerMime,
  moveSlide,
  type BannerConfig,
  type BannerPlacement,
  type BannerVariant,
} from "@/lib/banners/rules";
import { BANNERS_TAG, createBannerUpload, readBannerConfig, verifyBannerUpload, writeBannerConfig, type BannerStoreError } from "@/lib/banners/server";

export type BannerActionResult<T = BannerConfig> = { ok: true; value: T } | { ok: false; message: string; errors?: string[] };

const MESSAGES: Record<BannerStoreError | "sem_permissao" | "invalido", string> = {
  indisponivel: "O armazenamento dos banners não está configurado neste ambiente. Nada foi alterado.",
  falha: "Não conseguimos salvar agora. Nada foi alterado; tente de novo em instantes.",
  conflito: "Os banners foram alterados em outra aba ou por outra pessoa. Recarregue a página para ver a versão atual.",
  sem_permissao: "Só administradores podem alterar os banners.",
  invalido: "Pedido inválido. Recarregue a página e tente de novo.",
};
const fail = (k: keyof typeof MESSAGES, errors?: string[]): BannerActionResult<never> => ({ ok: false, message: MESSAGES[k], errors });

/** Conta admin da Gestão real (ou null). O papel vem do banco via `getViewer`. */
async function bannerAdmin(): Promise<string | null> {
  const mode = await gestaoMode();
  if (mode?.kind !== "real" || !can(mode.roles, "content:publish")) return null;
  const viewer = await getViewer();
  return viewer.kind === "member" ? viewer.userId : null;
}

const validPosition = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 1 && (v as number) <= BANNER_SLOTS;
const validVariant = (v: unknown): v is BannerVariant => v === "desktop" || v === "mobile";

function refresh() {
  updateTag(BANNERS_TAG);
  revalidatePath("/gestao/banners");
  revalidatePath("/inicio");
  revalidatePath("/aulas");
}

async function save(actor: string, next: BannerConfig, revision: number, action: string, details: Record<string, unknown>): Promise<BannerActionResult> {
  const r = await writeBannerConfig(next, revision, { actor, action, details });
  if (!r.ok) return fail(r.error);
  refresh();
  return { ok: true, value: r.config };
}

/** Passo 1 do envio: URL assinada para o navegador mandar a imagem direto ao Storage. */
export async function bannerUploadUrlAction(position: unknown, variant: unknown, mime: unknown, size: unknown): Promise<BannerActionResult<{ key: string; signedUrl: string }>> {
  const actor = await bannerAdmin();
  if (!actor) return fail("sem_permissao");
  if (!validPosition(position) || !validVariant(variant) || !isBannerMime(mime) || typeof size !== "number") return fail("invalido");
  if (size <= 0 || size > BANNER_MAX_BYTES) return { ok: false, message: "A imagem passa de 3 MB. Exporte de novo com mais compressão (JPG ou WebP)." };
  const r = await createBannerUpload(position, variant, mime);
  if (!r.ok) return fail(r.error);
  return { ok: true, value: { key: r.key, signedUrl: r.signedUrl } };
}

/** Passo 2 do envio: confere a imagem enviada e coloca no slide. */
export async function bannerAttachImageAction(position: unknown, variant: unknown, key: unknown, revision: unknown): Promise<BannerActionResult> {
  const actor = await bannerAdmin();
  if (!actor) return fail("sem_permissao");
  if (!validPosition(position) || !validVariant(variant) || typeof key !== "string" || typeof revision !== "number") return fail("invalido");
  const checked = await verifyBannerUpload(key, variant);
  if (!checked.ok) return { ok: false, message: checked.message };
  const current = await readBannerConfig();
  if (!current.ok) return fail(current.error);
  const slides = current.config.slides.map((s, i) => (i === position - 1 ? { ...s, [variant]: checked.image } : s));
  return save(actor, { ...current.config, slides }, revision, "banner.image", { position, variant });
}

/** Tira a versão de celular (o celular volta a mostrar a imagem principal). */
export async function bannerRemoveMobileAction(position: unknown, revision: unknown): Promise<BannerActionResult> {
  const actor = await bannerAdmin();
  if (!actor) return fail("sem_permissao");
  if (!validPosition(position) || typeof revision !== "number") return fail("invalido");
  const current = await readBannerConfig();
  if (!current.ok) return fail(current.error);
  const slides = current.config.slides.map((s, i) => (i === position - 1 ? { ...s, mobile: null } : s));
  return save(actor, { ...current.config, slides }, revision, "banner.image.remove", { position, variant: "mobile" });
}

/** Salva os campos de um slide (ligado, onde aparece, descrição, clicável, link, período). */
export async function bannerSaveSlideAction(position: unknown, data: unknown, revision: unknown): Promise<BannerActionResult> {
  const actor = await bannerAdmin();
  if (!actor) return fail("sem_permissao");
  if (!validPosition(position) || typeof revision !== "number" || typeof data !== "object" || data === null) return fail("invalido");
  const d = data as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === "string" ? v.slice(0, 600) : "");
  const placements = Array.isArray(d.placements) ? (d.placements.filter((p) => (BANNER_PLACEMENTS as readonly unknown[]).includes(p)) as BannerPlacement[]) : [];
  const current = await readBannerConfig();
  if (!current.ok) return fail(current.error);
  const applied = applySlideInput(current.config.slides[position - 1], {
    active: d.active === true,
    placements,
    alt: str(d.alt),
    clickable: d.clickable === true,
    link: str(d.link),
    startsOn: str(d.startsOn),
    endsOn: str(d.endsOn),
  });
  if (!applied.ok) return { ok: false, message: "Confira os campos do slide.", errors: applied.errors };
  const slides = current.config.slides.map((s, i) => (i === position - 1 ? applied.slide : s));
  return save(actor, { ...current.config, slides }, revision, "banner.save", { position, active: applied.slide.active, placements: applied.slide.placements, clickable: applied.slide.clickable });
}

/** Troca a ordem: o slide sobe ou desce uma posição. */
export async function bannerMoveAction(position: unknown, dir: unknown, revision: unknown): Promise<BannerActionResult> {
  const actor = await bannerAdmin();
  if (!actor) return fail("sem_permissao");
  if (!validPosition(position) || (dir !== -1 && dir !== 1) || typeof revision !== "number") return fail("invalido");
  const current = await readBannerConfig();
  if (!current.ok) return fail(current.error);
  const moved = moveSlide(current.config, position - 1, dir);
  if (!moved) return fail("invalido");
  return save(actor, moved, revision, "banner.move", { position, to: position + dir });
}
