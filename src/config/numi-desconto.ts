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
}

export const NUMI_OFFERS: Readonly<Record<NumiOffer["turma"], NumiOffer>> = {
  mvf: { turma: "mvf", url: "https://usenumi.com.br/aluna", percent: 20, audience: "de aluna" },
  scale: { turma: "scale", url: "https://usenumi.com.br/mentorada", percent: 25, audience: "de mentorada" },
};

/** Link da pessoa: SCALE (ou equipe) → mentorada; qualquer outra conta com acesso → aluna. */
export const numiOfferFor = (v: TurmaViewer | null): NumiOffer => (v && (v.staff || v.turma === "scale") ? NUMI_OFFERS.scale : NUMI_OFFERS.mvf);
