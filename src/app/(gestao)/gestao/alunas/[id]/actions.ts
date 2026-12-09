"use server";

import { revalidatePath } from "next/cache";
import { resetTestTriage } from "@/lib/admin/gestao-server";

/**
 * “Reiniciar triagem” (D178). Reautoriza no servidor (`students:reset` + papel admin conferido no
 * banco), exige a confirmação explícita e as revisões vistas na prévia (impede repetir ou concorrer).
 */
export type ResetState = { status: "idle" } | { status: "ok"; archiveId: number } | { status: "erro"; message: string };

const MESSAGES: Record<string, string> = {
  invalido: "Confirme a operação e escreva o motivo (3 a 200 caracteres).",
  nao_teste: "Esta conta não está na lista de contas de teste. Nada foi alterado.",
  mudou: "A jornada desta conta mudou desde a prévia (ou já foi reiniciada). Nada foi alterado: confira de novo.",
  nada: "Esta conta não tem triagem nem plano SCALE para reiniciar.",
  sem_permissao: "O seu papel não permite reiniciar a triagem.",
  indisponivel: "Esta ação só existe na operação real.",
  nao_encontrado: "Não encontramos esta conta.",
  falha: "Não conseguimos reiniciar agora. Nada foi alterado; tente de novo em instantes.",
};

export async function resetTriageAction(_prev: ResetState, form: FormData): Promise<ResetState> {
  if (form.get("confirmo") !== "sim") return { status: "erro", message: MESSAGES.invalido };
  const id = String(form.get("id") ?? "");
  const r = await resetTestTriage({
    id,
    triageRevision: Number(form.get("triageRevision")),
    recordRevision: Number(form.get("recordRevision")),
    reason: String(form.get("motivo") ?? ""),
  });
  if (!r.ok) return { status: "erro", message: MESSAGES[r.error] ?? MESSAGES.falha };
  revalidatePath(`/gestao/alunas/${id}`);
  return { status: "ok", archiveId: r.archiveId };
}
