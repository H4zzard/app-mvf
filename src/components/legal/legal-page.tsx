import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PublicShell } from "@/components/auth/public-shell";
import { LEGAL_STATUS, TO_CONFIRM } from "@/config/legal";

const formatDate = (iso: string) => iso.split("-").reverse().join("/");

/** Moldura comum das páginas legais (públicas, sem login). */
export function LegalPage({ title, intro, children }: { title: string; intro: string; children: React.ReactNode }) {
  return (
    <PublicShell className="max-w-2xl">
      <Link href="/inicio" className="-ml-2 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-accent hover:bg-blush">
        <ArrowLeft aria-hidden className="size-4" /> Voltar ao app
      </Link>
      <h1 className="mt-2 font-serif text-2xl font-semibold text-fg">{title}</h1>
      <p className="mt-1 text-sm text-muted">Última atualização: {formatDate(LEGAL_STATUS.updatedAt)}</p>
      {LEGAL_STATUS.draft ? (
        <p role="note" className="mt-4 rounded-xl bg-blush px-3 py-2 text-sm text-accent">
          Versão em validação. Itens marcados como “{TO_CONFIRM}” ainda dependem de confirmação oficial da empresa.
        </p>
      ) : null}
      <p className="mt-4 text-sm leading-relaxed text-fg">{intro}</p>
      <div className="mt-2 space-y-6">{children}</div>
    </PublicShell>
  );
}

export function LegalSection({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="pt-4">
      <h2 id={id} className="font-serif text-lg font-semibold text-fg">
        {title}
      </h2>
      <div className="mt-2 space-y-2 text-sm leading-relaxed text-fg">{children}</div>
    </section>
  );
}

/**
 * Valor oficial ou “A confirmar” destacado (nunca um valor inventado). `href` (só https) vira link para o canal
 * oficial; sem valor, nunca há link.
 */
export function Fact({ label, value, href }: { label: string; value: string | null; href?: string | null }) {
  const link = value && href && href.startsWith("https://") ? href : null;
  return (
    <div className="flex flex-col gap-0.5 border-b border-line py-2 last:border-0 sm:flex-row sm:gap-3">
      <dt className="shrink-0 font-semibold text-fg sm:w-48">{label}</dt>
      <dd className={value ? "text-fg" : "font-semibold text-accent"}>
        {link ? (
          <a href={link} target="_blank" rel="noopener noreferrer" className="font-semibold text-accent underline underline-offset-2">
            {value}
          </a>
        ) : (
          (value ?? TO_CONFIRM)
        )}
      </dd>
    </div>
  );
}

/** Lista em cartões (no lugar de tabela, para não estourar em 320 px). */
export function ItemList<T>({ items, title, rows }: { items: readonly T[]; title: (i: T) => string; rows: (i: T) => [string, string][] }) {
  return (
    <ul className="space-y-3">
      {items.map((it) => (
        <li key={title(it)} className="rounded-xl border border-line bg-canvas p-3">
          <p className="font-semibold text-fg">{title(it)}</p>
          <dl className="mt-1 space-y-1">
            {rows(it).map(([k, v]) => (
              <div key={k}>
                <dt className="inline font-medium text-muted">{k}: </dt>
                <dd className="inline text-fg">{v}</dd>
              </div>
            ))}
          </dl>
        </li>
      ))}
    </ul>
  );
}
