"use server";
/**
 * “Gerenciar conta” (D207). Cada Action reconfere no servidor (Gestão real + papel admin do banco) dentro de
 * `src/lib/contas-manuais/gerenciar.ts`, aplica as travas e audita. A mensagem nunca diz “feito” sem o banco confirmar.
 */
import { revalidatePath } from "next/cache";
import { TURMA_LABEL } from "@/config/turmas";
import { ROLE_INFO, isManageableRole } from "@/lib/admin/account-manage";
import { resendInvite, setAccountRole, setAccountTurma, setManualAccess, type ManageError } from "@/lib/contas-manuais/gerenciar";

export type ManageResult = { ok: true; message: string } | { ok: false; message: string };

const MESSAGES: Record<ManageError, string> = {
  sem_permissao: "Só administradores gerenciam contas.",
  indisponivel: "Esta ação só existe na operação real (com o banco configurado).",
  nao_encontrada: "Não encontramos esta conta.",
  falha: "Não conseguimos salvar agora. Nada foi alterado; tente de novo em instantes.",
  papel_invalido: "Papel inválido.",
  proprio_admin: "Você não pode tirar o seu próprio admin. Peça para outra pessoa admin fazer isso.",
  ultimo_admin: "Esta é a única conta admin. Dê admin para outra pessoa antes de remover este.",
  sem_mudanca: "Nada mudou: a conta já estava assim.",
  turma_invalida: "Escolha a turma: MVF ou MVF SCALE.",
  compra_scale: "Esta conta comprou o MVF SCALE na Kiwify: a compra mantém a turma SCALE. Nada foi alterado.",
  sem_manual: "Esta conta não tem acesso manual (o acesso vem da compra na Kiwify).",
  limite: "O limite de envio de e-mails foi atingido. Tente de novo em alguns minutos.",
  sem_email: "Esta conta não tem e-mail cadastrado.",
};

const done = (id: string, message: string): ManageResult => {
  revalidatePath(`/gestao/alunas/${id}`);
  revalidatePath("/gestao/alunas");
  return { ok: true, message };
};

export async function roleAction(id: unknown, role: unknown, grant: unknown): Promise<ManageResult> {
  if (typeof id !== "string" || typeof grant !== "boolean" || !isManageableRole(role)) return { ok: false, message: MESSAGES.papel_invalido };
  const r = await setAccountRole(id, role, grant);
  if (!r.ok) return { ok: false, message: MESSAGES[r.error] };
  return done(id, grant ? `Papel ${ROLE_INFO[role].label} concedido. Vale no próximo carregamento do app dela.` : `Papel ${ROLE_INFO[role].label} removido.`);
}

export async function turmaAction(id: unknown, turma: unknown): Promise<ManageResult> {
  if (typeof id !== "string") return { ok: false, message: MESSAGES.nao_encontrada };
  const r = await setAccountTurma(id, turma);
  if (!r.ok) return { ok: false, message: MESSAGES[r.error] };
  return done(id, `Turma ${TURMA_LABEL[r.turma]} liberada (acesso manual ativo). Tribo, avisos e aulas mudam no próximo carregamento do app dela.`);
}

export async function manualAccessAction(id: unknown, active: unknown): Promise<ManageResult> {
  if (typeof id !== "string" || typeof active !== "boolean") return { ok: false, message: MESSAGES.falha };
  const r = await setManualAccess(id, active);
  if (!r.ok) return { ok: false, message: MESSAGES[r.error] };
  return done(id, active ? "Acesso manual reativado." : "Acesso manual encerrado. Se ela não tiver compra ativa, perde o acesso ao app.");
}

export async function resendInviteAction(id: unknown): Promise<ManageResult> {
  if (typeof id !== "string") return { ok: false, message: MESSAGES.nao_encontrada };
  const r = await resendInvite(id);
  if (!r.ok) return { ok: false, message: MESSAGES[r.error] };
  return { ok: true, message: "Link de acesso enviado para o e-mail da conta." };
}
