"use server";
/**
 * Disparo de notificações push (D206). Só admin: Gestão real ligada + papel do banco com `notifications:send`;
 * o banco confere o papel de novo, grava o disparo e audita. O navegador manda só o texto, o destino e o público.
 */
import { revalidatePath } from "next/cache";
import { gestaoMode } from "@/lib/admin/gestao-mode";
import { can } from "@/lib/auth/permissions";
import { getViewer } from "@/lib/auth/viewer";
import { parsePushInput, type PushInput } from "@/lib/notificacoes/rules";
import { pushSend, type PushError, type SendSummary } from "@/lib/notificacoes/server";

export type SendResult = { ok: true; value: SendSummary } | { ok: false; message: string; errors?: string[] };

const MESSAGES: Record<PushError | "sem_permissao", string> = {
  sem_permissao: "Só administradores podem disparar notificações.",
  sem_acesso: "Só administradores podem disparar notificações.",
  desligado: "As chaves de notificação não estão configuradas neste ambiente. Nada foi enviado.",
  inativa: "O banco ainda não tem a migration das notificações (20261224120000). Nada foi enviado.",
  limite: "Muitos disparos em pouco tempo. Espere um minuto e tente de novo.",
  invalida: "Confira o texto e o destino. Nada foi enviado.",
  nao_encontrada: "Disparo não encontrado.",
  falha: "Não conseguimos disparar agora. Nada foi enviado; tente de novo em instantes.",
};

async function sender(): Promise<boolean> {
  const mode = await gestaoMode();
  if (mode?.kind !== "real" || !can(mode.roles, "notifications:send")) return false;
  return (await getViewer()).kind === "member";
}

export async function sendNotificationAction(input: PushInput): Promise<SendResult> {
  if (!(await sender())) return { ok: false, message: MESSAGES.sem_permissao };
  const parsed = parsePushInput(input ?? ({} as PushInput));
  if (!parsed.ok) return { ok: false, message: "Confira os campos.", errors: parsed.errors };
  const r = await pushSend(parsed.message);
  if (!r.ok) return { ok: false, message: MESSAGES[r.error] };
  revalidatePath("/gestao/notificacoes");
  return r;
}
