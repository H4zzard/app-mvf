/** Cabeçalho das telas da Gestão real (servidor; mesmo visual do painel demonstrativo). */
export function GestaoHeader({ title, description, actions }: { title: string; description: string; actions?: React.ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0 max-w-3xl">
        <h1 className="font-serif text-[1.75rem] font-semibold leading-tight text-fg sm:text-3xl">{title}</h1>
        <p className="mt-1 text-sm text-muted">{description}</p>
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </header>
  );
}
