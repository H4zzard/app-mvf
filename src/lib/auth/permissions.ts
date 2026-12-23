/**
 * Verificador central de permissões por papel (salvo no banco, nunca vindo da UI).
 * Permissões finas do módulo de gestão serão detalhadas no próximo prompt.
 * Módulo puro.
 */
import type { UserRole } from "@/types";

export const STAFF_ROLES: UserRole[] = ["admin", "expert", "support", "moderator"];

export type Permission =
  | "admin:access"
  | "integration:read"
  | "community:moderate"
  | "support:assign"
  | "support:history"
  | "content:edit"
  | "content:review"
  | "content:publish"
  | "students:read"
  | "students:sensitive"
  | "students:reset"
  | "students:manage"
  | "audit:read"
  | "notifications:send";

const MATRIX: Record<Permission, UserRole[]> = {
  /** Entrar em /admin. */
  "admin:access": ["admin", "expert", "support", "moderator"],
  /** Ver saúde da integração Kiwify (eventos, importações). */
  "integration:read": ["admin", "support"],
  /** Fila de denúncias da Comunidade: ocultar ou manter publicações e comentários. */
  "community:moderate": ["admin", "moderator"],
  /** Atribuir e responder solicitações de suporte (futuro backend). */
  "support:assign": ["admin", "support"],
  /** Consultar atendimentos do Assistente MVF, ler mensagens e baixar o TXT (auditado no banco). */
  "support:history": ["admin", "support"],
  /** Criar e editar rascunhos de conteúdo (aulas, produtos, roteiros). */
  "content:edit": ["admin", "expert"],
  /** Revisar: aprovar ou devolver conteúdo em revisão. */
  "content:review": ["admin", "expert"],
  /** Publicar conteúdo aprovado. */
  "content:publish": ["admin"],
  /**
   * MVF SCALE (Etapa 06): lista e detalhe da jornada das alunas (respostas que montam o plano,
   * progresso, histórico). Toda leitura é auditada no banco (`scale_admin_*`). Proposta para aprovação.
   */
  "students:read": ["admin", "support", "expert"],
  /** Perguntas 3–6 (WhatsApp, ocupação, renda, objetivo): só admin, auditado. Proposta para aprovação. */
  "students:sensitive": ["admin"],
  /**
   * Reiniciar a triagem de uma conta de TESTE (D178): só admin, só contas da lista de teste
   * (`scale_test_accounts`, mantida por CLI), uma conta por vez, arquivada e auditada no banco.
   */
  "students:reset": ["admin"],
  /**
   * Criar conta MANUAL pela Gestão (D201): nome, e-mail e turma (MVF ou SCALE) + convite por link mágico. Só admin;
   * cada criação vai para admin_audit_log. Uma conta por vez (sem importação em massa).
   */
  "students:manage": ["admin"],
  /** Registro de auditoria da equipe (quem fez o quê na Gestão), D192. Só admin; o banco confere de novo. */
  "audit:read": ["admin"],
  /** Disparar notificações push para os aparelhos (D206). Só admin; o banco confere de novo e audita cada disparo. */
  "notifications:send": ["admin"],
};

/** Permissões de um papel (para telas de explicação; a checagem continua em `can`). */
export function permissionsOf(roles: readonly UserRole[]): Permission[] {
  return (Object.keys(MATRIX) as Permission[]).filter((p) => can(roles, p));
}

/** Papéis que têm a permissão (para conferir com as funções do banco). */
export function rolesWith(permission: Permission): readonly UserRole[] {
  return MATRIX[permission];
}

export function can(roles: readonly UserRole[], permission: Permission): boolean {
  return roles.some((r) => MATRIX[permission].includes(r));
}

const PRIORITY: UserRole[] = ["owner", "admin", "expert", "support", "moderator", "partner", "student"];

/** Papel principal para exibição (o menu usa isto; a autorização usa `can`). */
export function primaryRole(roles: readonly UserRole[]): UserRole {
  return PRIORITY.find((r) => roles.includes(r)) ?? "student";
}

const VALID = new Set<string>(["student", "admin", "expert", "moderator", "support", "partner"]);

export function parseRoles(value: unknown): UserRole[] {
  return Array.isArray(value) ? (value.filter((r) => typeof r === "string" && VALID.has(r)) as UserRole[]) : [];
}

/** Decisão HTTP para rotas de gestão (testável sem Next). */
export function adminRequestStatus(
  viewer: { kind: "member"; roles: UserRole[] } | { kind: "anonymous" | "denied" | "demo" | "unconfigured" },
  permission: Permission,
): 200 | 401 | 403 {
  if (viewer.kind === "anonymous" || viewer.kind === "unconfigured") return 401;
  if (viewer.kind !== "member") return 403; // demo e sem acesso nunca leem dados de gestão
  return can(viewer.roles, permission) ? 200 : 403;
}
