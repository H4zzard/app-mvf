"use client";

import { RefreshCw } from "lucide-react";
import { applyNow, checkForUpdate, useAppUpdate, type UpdateStatus } from "@/lib/app-update/client";
import { versionLabel } from "@/lib/app-update/version";

const STATUS_TEXT: Record<UpdateStatus, string> = {
  inicial: "Ainda não verificado nesta abertura",
  verificando: "Verificando…",
  atualizada: "Você está na versão mais recente",
  disponivel: "Nova atualização disponível",
  aguardando: "Atualização pronta: será aplicada assim que terminar de salvar",
  aplicando: "Atualizando…",
  sem_conexao: "Sem internet: verifique quando a conexão voltar",
  erro: "Não foi possível verificar agora. Tente de novo em instantes.",
  bloqueada: "Para terminar a atualização, feche e abra o app",
};

/** Perfil → “Sobre o aplicativo” (D179). Verificação real em `/api/versao`. */
export function AppAbout() {
  const u = useAppUpdate();
  const available = u.status === "disponivel" || u.status === "bloqueada";
  const busy = u.status === "verificando" || u.status === "aplicando";
  return (
    <section aria-labelledby="perfil-app">
      <h2 id="perfil-app" className="mb-2 px-1 text-xs font-semibold uppercase tracking-[0.12em] text-subtle">
        Sobre o aplicativo
      </h2>
      <div className="rounded-xl border border-line bg-card p-4 shadow-card">
        <p className="text-sm text-fg">
          Versão <span className="font-semibold" data-mvf-version>{versionLabel(u.current)}</span>
        </p>
        <p aria-live="polite" data-mvf-update-status={u.status} className={available ? "mt-1 text-sm font-semibold text-accent" : "mt-1 text-sm text-muted"}>
          {STATUS_TEXT[u.status]}
        </p>
        {available ? <p className="mt-1 text-xs text-muted">Seus dados e seu progresso continuam guardados.</p> : null}
        <div className="mt-3 flex flex-wrap gap-2">
          {available ? (
            <button
              type="button"
              onClick={applyNow}
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-brand px-4 text-sm font-semibold text-paper hover:bg-brand-hover"
            >
              <RefreshCw aria-hidden className="size-4" />
              Atualizar aplicativo
            </button>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() => void checkForUpdate("verificacao")}
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line-strong px-4 text-sm font-semibold text-fg hover:bg-canvas disabled:opacity-60"
            >
              <RefreshCw aria-hidden className={busy ? "size-4 animate-spin motion-reduce:animate-none" : "size-4"} />
              Verificar atualizações
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
