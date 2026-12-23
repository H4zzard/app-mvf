/**
 * Links de compra dos produtos NUMI com desconto, POR TURMA (D204, pedido do operador em 22/12/2026).
 * Módulo PURO (imports relativos `.ts`): a turma é decidida NO SERVIDOR (`marketplaceAccess`) e só o link
 * da turma da pessoa vai ao navegador.
 *
 * - Turma MVF (e conta sem turma reconhecida, como na D203): página de aluna, 20% de desconto.
 * - Turma MVF SCALE e equipe: página de mentorada, 25% de desconto.
 * Mudou link ou percentual? Só aqui, com confirmação do operador (nunca inventar desconto).
 */
import type { TurmaViewer } from "../lib/turmas/acesso.ts";

export interface NumiOffer {
  turma: "mvf" | "scale";
  url: string;
  percent: number;
  /** “de aluna” / “de mentorada”: completa “X% de desconto …”. */
  audience: string;
  /** Chamada do card NUMI (texto do operador, 23/12/2026, D209). */
  headline: string;
  /** Descrição do produto (texto do operador, 23/12/2026, D209). */
  pitch: string;
}

const NUMI_PITCH =
  "NUMI é 3 em 1: age na firmeza, na celulite e nas estrias ao mesmo tempo. Você passa antes de deitar e ele continua agindo enquanto você dorme.";

export const NUMI_OFFERS: Readonly<Record<NumiOffer["turma"], NumiOffer>> = {
  mvf: { turma: "mvf", url: "https://usenumi.com.br/aluna", percent: 20, audience: "de aluna", headline: "Use seu cupom de 20% exclusivo de aluna! 💛", pitch: NUMI_PITCH },
  scale: { turma: "scale", url: "https://usenumi.com.br/mentorada", percent: 25, audience: "de mentorada", headline: "Use seu cupom de 25% exclusivo de mentorada! 💛", pitch: NUMI_PITCH },
};

/** Link da pessoa: SCALE (ou equipe) → mentorada; qualquer outra conta com acesso → aluna. */
export const numiOfferFor = (v: TurmaViewer | null): NumiOffer => (v && (v.staff || v.turma === "scale") ? NUMI_OFFERS.scale : NUMI_OFFERS.mvf);
