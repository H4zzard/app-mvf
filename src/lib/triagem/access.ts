import "server-only";
import { getViewer } from "@/lib/auth/viewer";
import { getScaleContext } from "@/lib/plano-scale/server";
import type { FirstAccessVideoId, ResolvedVideoSource } from "@/config/primeiro-acesso";
import { resolveFirstAccessVideos } from "./videos-server.ts";

export interface FirstAccessGate {
  allowVideoSimulation: boolean;
  /** Sugestão editável para a pergunta 1 (nome da conta). */
  suggestedName: string | null;
  /** Conta real com persistência no banco (a tela espera o estado gravado antes de mostrar). */
  persisted: boolean;
  /** Vídeos já resolvidos no servidor (URL assinada quando o vídeo é privado). */
  videos: Record<FirstAccessVideoId, ResolvedVideoSource | null>;
}

/**
 * Portão de `/primeiro-acesso` e `/meu-plano/scale`, decidido NO SERVIDOR a cada requisição
 * (`decideScaleGate`): memória só no desenvolvimento local; persistido só com ambiente autorizado,
 * matrícula, migration, grupo controlado/aprovações. Qualquer outro caso → null (404) e o fluxo
 * atual (`/onboarding`, Meu Plano) continua intacto.
 */
export async function firstAccessGate(): Promise<FirstAccessGate | null> {
  const { gate } = await getScaleContext();
  if (gate.mode === "desligado") return null;
  const viewer = await getViewer();
  if (viewer.kind !== "demo" && viewer.kind !== "member") return null;
  return {
    allowVideoSimulation: gate.allowVideoSimulation,
    suggestedName: viewer.kind === "member" ? viewer.displayName : null,
    persisted: gate.mode === "persistido",
    videos: await resolveFirstAccessVideos(),
  };
}
