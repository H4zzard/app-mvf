/**
 * Ativação controlada da triagem nova (Etapa 01). Puro (lê só o objeto de ambiente recebido).
 *
 * A rota `/primeiro-acesso` existe SÓ no desenvolvimento:
 * - modo demo local (`MVF_DEMO_MODE=true`), ou
 * - conta real logada em `npm run dev` com `MVF_TRIAGEM_OFICIAL=true`.
 * Em produção (e em qualquer build com NODE_ENV ≠ development) ela responde 404 e o fluxo
 * atual (`/onboarding`) continua intacto. Login e matrícula continuam exigidos pelo layout.
 */
type Env = Record<string, string | undefined>;

export interface TriagemActivation {
  enabled: boolean;
  /** Simular “vídeo assistido” quando ainda não há mídia — só no desenvolvimento. */
  allowVideoSimulation: boolean;
}

export function triagemActivation(env: Env): TriagemActivation {
  const isDev = env.NODE_ENV === "development";
  const enabled = isDev && (env.MVF_DEMO_MODE === "true" || env.MVF_TRIAGEM_OFICIAL === "true");
  return { enabled, allowVideoSimulation: enabled };
}
