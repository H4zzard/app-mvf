/**
 * Carregamento do painel. Também é o limite de Suspense das páginas do `/gestao`: todas leem a sessão
 * (modo demo/real e permissão) a cada requisição, o que exige um limite acima da página (Cache Components).
 */
export default function Loading() {
  return (
    <div role="status" aria-live="polite" className="animate-pulse space-y-4 p-6 motion-reduce:animate-none">
      <span className="sr-only">Carregando…</span>
      <div className="h-8 w-56 max-w-full rounded-lg bg-blush-strong/70" />
      <div className="h-40 rounded-2xl bg-card" />
    </div>
  );
}
