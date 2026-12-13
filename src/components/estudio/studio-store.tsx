"use client";

/**
 * Estado do Estúdio IA (D193): rascunhos, fichas de personagem, roteiros salvos e o “envio” vindo do Marketplace /
 * Vídeos Virais. Na demo/prévia vem do DemoProvider (como antes); para as alunas reais, de um provedor só do Estúdio,
 * em MEMÓRIA da sessão do app (some ao recarregar; nada vai para localStorage nem banco). Usa o mesmo redutor puro,
 * mas começa VAZIO (sem nenhum dado de exemplo).
 */
import { createContext, useContext, useMemo, useReducer } from "react";
import { useOptionalDemo } from "@/components/demo/demo-provider";
import { demoReducer, initialDemoState, type DemoAction, type DemoState } from "@/lib/demo/store";

export interface StudioStore {
  state: DemoState;
  dispatch: (action: DemoAction) => void;
  /** "demo" = demonstração local/prévia; "app" = aluna real (memória da sessão). */
  session: "demo" | "app";
}

const Ctx = createContext<StudioStore | null>(null);

export function StudioSessionProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(demoReducer, undefined, () => initialDemoState({ posts: [] }));
  const value = useMemo<StudioStore>(() => ({ state, dispatch, session: "app" }), [state]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useOptionalStudioStore(): StudioStore | null {
  const demo = useOptionalDemo();
  const app = useContext(Ctx);
  const demoState = demo?.state;
  const demoDispatch = demo?.dispatch;
  return useMemo<StudioStore | null>(
    () => (demoState && demoDispatch ? { state: demoState, dispatch: demoDispatch, session: "demo" } : app),
    [demoState, demoDispatch, app],
  );
}

export function useStudioStore(): StudioStore {
  const s = useOptionalStudioStore();
  if (!s) throw new Error("useStudioStore deve ser usado dentro de <StudioSessionProvider> ou <DemoProvider>.");
  return s;
}
