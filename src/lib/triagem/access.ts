import "server-only";
import { getViewer } from "@/lib/auth/viewer";
import { triagemActivation } from "./activation.ts";

export interface FirstAccessGate {
  allowVideoSimulation: boolean;
  /** Sugestão editável para a pergunta 1 (nome da conta). */
  suggestedName: string | null;
}

/**
 * Portão de `/primeiro-acesso`, decidido NO SERVIDOR a cada requisição.
 * Fora do desenvolvimento → null (404). Sem sessão válida/matrícula → null (o layout do app já
 * redireciona antes). Não grava nada: a persistência real é da Etapa 06.
 */
export async function firstAccessGate(): Promise<FirstAccessGate | null> {
  const activation = triagemActivation(process.env);
  if (!activation.enabled) return null;
  const viewer = await getViewer();
  if (viewer.kind === "demo") return { allowVideoSimulation: activation.allowVideoSimulation, suggestedName: null };
  if (viewer.kind !== "member") return null;
  return { allowVideoSimulation: activation.allowVideoSimulation, suggestedName: viewer.displayName };
}
