"use server";

import { revalidatePath } from "next/cache";
import { resetDaniJourney, resetTestTriage, setDaniTestAccess } from "@/lib/admin/gestao-server";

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

const DANI_MESSAGES: Record<string, string> = {
  ...MESSAGES,
  invalido: "Confirme o reinício e escreva o motivo (3 a 200 caracteres).",
  mudou: "A jornada desta conta mudou desde a prévia (ou já foi reiniciada). Nada foi alterado: confira de novo.",
  nada: "Esta conta ainda não começou a jornada da Dani e o banco ainda não tem a migration 20261220120000: aplique-a para reiniciar o quiz de qualquer conta.",
  sem_permissao: "O seu papel não permite reiniciar o quiz.",
  falha: "Não conseguimos reiniciar agora. Nada foi alterado; tente de novo em instantes.",
};

/**
 * “Reiniciar jornada da Dani” (D190): conta real ou de teste, uma por vez. Reautoriza no servidor
 * (`students:reset` + papel admin no banco), exige confirmação explícita, motivo e a revisão da prévia.
 */
export async function resetDaniAction(_prev: ResetState, form: FormData): Promise<ResetState> {
  if (form.get("confirmo") !== "sim") return { status: "erro", message: DANI_MESSAGES.invalido };
  const id = String(form.get("id") ?? "");
  const r = await resetDaniJourney({ id, revision: Number(form.get("revision")), reason: String(form.get("motivo") ?? "") });
  if (!r.ok) return { status: "erro", message: DANI_MESSAGES[r.error] ?? DANI_MESSAGES.falha };
  revalidatePath(`/gestao/alunas/${id}`);
  return { status: "ok", archiveId: r.archiveId };
}

export type TestAccessState = { status: "idle" } | { status: "ok"; enabled: boolean } | { status: "erro"; message: string };

const TEST_MESSAGES: Record<string, string> = {
  invalido: "Confirme e escreva o motivo (3 a 200 caracteres).",
  sem_permissao: "Só administradores ligam ou desligam o modo de teste.",
  nao_encontrado: "Não encontramos esta conta.",
  banco_desatualizado: "O banco ainda não tem a migration 20261220120000_reinicio_quiz_e_teste_jornada.sql.",
  indisponivel: "Esta ação só existe na operação real.",
  falha: "Não conseguimos salvar agora. Nada foi alterado; tente de novo.",
};

/**
 * Liga/desliga o modo de teste da jornada da Dani de UMA conta (D196). Reautoriza no servidor e no banco.
 * Ligar exige confirmar que é conta dedicada de teste com respostas fictícias (aviso de dados ainda pendente).
 */
export async function setTestAccessAction(_prev: TestAccessState, form: FormData): Promise<TestAccessState> {
  const enabled = form.get("ligar") === "sim";
  if (enabled && form.get("confirmo") !== "sim") return { status: "erro", message: TEST_MESSAGES.invalido };
  const id = String(form.get("id") ?? "");
  const r = await setDaniTestAccess({ id, enabled, reason: String(form.get("motivo") ?? "") });
  if (!r.ok) return { status: "erro", message: TEST_MESSAGES[r.error] ?? TEST_MESSAGES.falha };
  revalidatePath(`/gestao/alunas/${id}`);
  return { status: "ok", enabled: r.enabled };
}
