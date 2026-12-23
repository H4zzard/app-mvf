/**
 * Gerenciar conta pela Gestão (D207). Módulo PURO: quais papéis a equipe pode dar, as travas de segurança e a turma
 * que a conta tem. O servidor (`src/lib/contas-manuais/gerenciar.ts`) grava DEPOIS de reconferir o papel admin.
 *
 * Travas: ninguém tira o PRÓPRIO admin; o ÚLTIMO admin nunca é removido; só papéis da equipe (nunca “student”/“partner”);
 * turma comprada como SCALE na Kiwify não é rebaixada pela Gestão (a compra continua valendo).
 */
import { turmaFromProducts, type TurmaId } from "../../config/turmas.ts";

export const MANAGEABLE_ROLES = ["admin", "support", "moderator", "expert"] as const;
export type ManageableRole = (typeof MANAGEABLE_ROLES)[number];
export const isManageableRole = (v: unknown): v is ManageableRole => typeof v === "string" && (MANAGEABLE_ROLES as readonly string[]).includes(v);

export const ROLE_INFO: Record<ManageableRole, { label: string; hint: string }> = {
  admin: { label: "Admin", hint: "Tudo na Gestão: contas, papéis, publicar, banners, notificações e auditoria." },
  support: { label: "Suporte", hint: "Lê as alunas e os atendimentos da Nina." },
  moderator: { label: "Moderação", hint: "Modera a Tribo e publica avisos." },
  expert: { label: "Especialista", hint: "Edita conteúdo (aulas, produtos, roteiros, lives) e lê as alunas." },
};

export type RoleChangeError = "papel_invalido" | "proprio_admin" | "ultimo_admin" | "sem_mudanca";

export function decideRoleChange(c: { actorId: string; targetId: string; role: unknown; grant: boolean; currentRoles: readonly string[]; adminCount: number }): { ok: true; role: ManageableRole } | { ok: false; error: RoleChangeError } {
  if (!isManageableRole(c.role)) return { ok: false, error: "papel_invalido" };
  const has = c.currentRoles.includes(c.role);
  if (c.grant === has) return { ok: false, error: "sem_mudanca" };
  if (!c.grant && c.role === "admin") {
    if (c.actorId === c.targetId) return { ok: false, error: "proprio_admin" };
    if (c.adminCount <= 1) return { ok: false, error: "ultimo_admin" };
  }
  return { ok: true, role: c.role };
}

export interface EntitlementRow {
  orderId: string;
  productId: string;
  source: string;
  state: string;
}

export interface AccountAccessSummary {
  /** Turma pelas compras ATIVAS da Kiwify (sem o acesso manual). */
  kiwifyTurma: TurmaId | null;
  kiwifyActive: boolean;
  /** Acesso manual (pedido sintético `manual-…`), se existir. */
  manual: { orderId: string; active: boolean; turma: TurmaId | null } | null;
  /** Turma efetiva (o que a Tribo, as aulas e os avisos usam). SCALE vence. */
  turma: TurmaId | null;
}

export function summarizeAccess(rows: readonly EntitlementRow[]): AccountAccessSummary {
  const active = rows.filter((r) => r.state === "active");
  const kiwify = active.filter((r) => r.source !== "manual");
  const manualRow = rows.find((r) => r.source === "manual" && r.orderId.startsWith("manual-")) ?? null;
  return {
    kiwifyTurma: turmaFromProducts(kiwify.map((r) => r.productId)),
    kiwifyActive: kiwify.length > 0,
    manual: manualRow ? { orderId: manualRow.orderId, active: manualRow.state === "active", turma: turmaFromProducts([manualRow.productId]) } : null,
    turma: turmaFromProducts(active.map((r) => r.productId)),
  };
}

export type TurmaChangeError = "turma_invalida" | "compra_scale" | "sem_mudanca";

/**
 * Mudar a turma = gravar (ou ajustar) o acesso MANUAL com o produto da turma, ativo. Compra SCALE ativa na Kiwify
 * mantém a conta no SCALE: rebaixar para MVF pela Gestão é recusado (o acesso pago não é mexido por aqui).
 */
export function decideTurmaChange(s: AccountAccessSummary, to: unknown): { ok: true; turma: TurmaId } | { ok: false; error: TurmaChangeError } {
  if (to !== "mvf" && to !== "scale") return { ok: false, error: "turma_invalida" };
  if (to === "mvf" && s.kiwifyTurma === "scale") return { ok: false, error: "compra_scale" };
  if (s.turma === to && (s.kiwifyTurma === to || s.manual?.active)) return { ok: false, error: "sem_mudanca" };
  return { ok: true, turma: to };
}
