/**
 * Conta manual criada pela Gestão (D201). Módulo PURO: valida o formulário e monta o direito de acesso. O servidor
 * (`manual-account-server.ts`) grava com service role DEPOIS de reconferir o papel admin.
 *
 * - O pedido sintético é o MESMO do CLI `scripts/access.ts` (`manual-<sha256(email)[0..16]>`): criar de novo o mesmo
 *   e-mail atualiza nome e turma, sem duplicar conta nem direito (e reativa um acesso manual revogado).
 * - A turma vira o ID do produto da Kiwify (`productForTurma`): a Comunidade e os avisos decidem igual a uma compra.
 */
import { isTurmaId, productForTurma, type TurmaId } from "../../config/turmas.ts";
import { normalizeEmail } from "../kiwify/rules.ts";

export const MANUAL_NAME_MIN = 2;
export const MANUAL_NAME_MAX = 60;

export interface ManualAccountInput {
  name: string;
  email: string;
  turma: TurmaId;
  invite: boolean;
}

export type ManualAccountErrors = Partial<Record<"name" | "email" | "turma", string>>;

export function parseManualAccount(form: { name?: unknown; email?: unknown; turma?: unknown; invite?: unknown }): { ok: true; input: ManualAccountInput } | { ok: false; errors: ManualAccountErrors } {
  const errors: ManualAccountErrors = {};
  const name = typeof form.name === "string" ? form.name.replace(/\s+/g, " ").trim() : "";
  if (name.length < MANUAL_NAME_MIN || name.length > MANUAL_NAME_MAX || /[@<>]|https?:/i.test(name)) errors.name = `Informe o nome (${MANUAL_NAME_MIN} a ${MANUAL_NAME_MAX} letras).`;
  const email = normalizeEmail(form.email);
  if (!email) errors.email = "Informe um e-mail válido.";
  if (!isTurmaId(form.turma)) errors.turma = "Escolha a turma: MVF ou MVF SCALE.";
  if (Object.keys(errors).length || !email || !isTurmaId(form.turma)) return { ok: false, errors };
  return { ok: true, input: { name, email, turma: form.turma, invite: form.invite === "sim" || form.invite === true } };
}

/** Direito de acesso manual (mesma forma do CLI), com o produto da turma. */
export function manualEntitlement(input: { email: string; turma: TurmaId }, userId: string, orderId: string, nowIso: string) {
  return {
    order_id: orderId,
    product_id: productForTurma(input.turma),
    customer_email: input.email,
    user_id: userId,
    kiwify_status: "manual",
    access_state: "active" as const,
    source: "manual" as const,
    granted_at: nowIso,
    revoked_at: null,
    revoked_reason: null,
    last_verified_at: nowIso,
    updated_at: nowIso,
  };
}

/** E-mail mascarado para mensagens e logs (nunca o endereço inteiro). */
export const maskEmail = (email: string) => email.replace(/^(.).*(@.*)$/, "$1***$2");
