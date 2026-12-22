"use server";

import { revalidatePath } from "next/cache";
import { maskEmail, parseManualAccount, type ManualAccountErrors } from "@/lib/admin/manual-account";
import { createManualAccount } from "@/lib/contas-manuais/server";
import { TURMA_LABEL } from "@/config/turmas";

/**
 * “Adicionar aluna manualmente” (D201). Reautoriza no servidor (modo real + papel admin do banco), valida e grava UMA
 * conta. O resultado nunca diz “enviado” sem o retorno do envio do e-mail.
 */
export type ManualAccountState =
  | { status: "idle" }
  | { status: "invalido"; errors: ManualAccountErrors }
  | { status: "ok"; message: string; warning: string | null }
  | { status: "erro"; message: string };

export async function manualAccountAction(_prev: ManualAccountState, form: FormData): Promise<ManualAccountState> {
  const parsed = parseManualAccount({ name: form.get("nome"), email: form.get("email"), turma: form.get("turma"), invite: form.get("convite") });
  if (!parsed.ok) return { status: "invalido", errors: parsed.errors };
  const r = await createManualAccount(parsed.input);
  if (!r.ok) {
    return {
      status: "erro",
      message:
        r.error === "sem_permissao"
          ? "Só administradores criam contas manuais."
          : r.error === "indisponivel"
            ? "Esta ação só existe na operação real (com o banco configurado)."
            : "Não conseguimos salvar agora. Tente de novo em instantes.",
    };
  }
  revalidatePath("/gestao/alunas");
  const who = maskEmail(parsed.input.email);
  const turma = TURMA_LABEL[parsed.input.turma];
  const what = r.created ? `Conta criada para ${who} na turma ${turma}.` : `${who} já tinha conta: acesso manual ${r.reactivated ? "reativado" : "confirmado"} na turma ${turma}.`;
  const invite =
    r.invite === "enviado"
      ? " O convite com o link de acesso foi enviado para o e-mail."
      : r.invite === "nao_pedido"
        ? " Nenhum e-mail foi enviado: ela pode entrar pela tela de login com esse e-mail."
        : "";
  const warning =
    r.invite === "limite"
      ? "O convite não saiu agora: o limite de envio de e-mails foi atingido. Tente reenviar mais tarde ou peça para ela entrar pela tela de login com esse e-mail."
      : r.invite === "falhou"
        ? "O acesso foi liberado, mas o convite não pôde ser enviado. Tente reenviar ou peça para ela entrar pela tela de login com esse e-mail."
        : null;
  return { status: "ok", message: what + invite, warning };
}
