"use client";

import Link from "next/link";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { ChevronDown, ExternalLink, KeyRound, LifeBuoy, SearchX } from "lucide-react";
import { ChipGroup, SearchField } from "@/components/ui/chips";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { HELP_TOPIC_LABEL, matchesHelp, type HelpFaq, type HelpTopic, type PlatformRule } from "@/lib/ajuda/labels";
import { cn } from "@/lib/cn";

type Section = "faq" | "regras" | "conta";
const SECTION_LABEL: Record<Section, string> = { faq: "Perguntas frequentes", regras: "Regras da plataforma", conta: "Orientações de acesso" };

/** `?secao=` vindo do Perfil e da Central (faq, regras ou conta). */
const sectionFrom = (v: string | null): Section => (v === "regras" || v === "conta" ? v : "faq");

export interface AccessGuide {
  steps: string[];
  notes: string[];
  problems: { question: string; answer: string }[];
  facts: { label: string; value: string }[];
}

/**
 * Perguntas frequentes, Regras da plataforma e Orientações de acesso (D200), conteúdo OFICIAL montado no servidor
 * (`src/lib/ajuda/content.ts`). A tela fica montada entre visitas (<Activity>): um novo `?secao=` reabre a seção.
 */
export function HelpPages({ faq, rules, rulesUpdatedAt, access }: { faq: HelpFaq[]; rules: readonly PlatformRule[]; rulesUpdatedAt: string; access: AccessGuide }) {
  const secao = useSearchParams().get("secao");
  const [section, setSection] = useState<Section>(() => sectionFrom(secao));
  const [lastSecao, setLastSecao] = useState(secao);
  if (secao !== lastSecao) {
    setLastSecao(secao);
    setSection(sectionFrom(secao));
  }
  const [query, setQuery] = useState("");
  const [topic, setTopic] = useState<HelpTopic | "todas">("todas");
  const topics = [...new Set(faq.map((f) => f.topic))];
  const shown = faq.filter((f) => (topic === "todas" || f.topic === topic) && matchesHelp(query, f.question, f.answer));

  return (
    <div className="space-y-5">
      <PageHeader title={SECTION_LABEL[section]} description="Respostas oficiais da equipe MVF sobre o app, a sua conta e as regras de uso." />

      <div role="tablist" aria-label="Seções da ajuda" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden">
        {(Object.keys(SECTION_LABEL) as Section[]).map((s) => (
          <button
            key={s}
            type="button"
            role="tab"
            aria-selected={section === s}
            onClick={() => setSection(s)}
            className={cn(
              "min-h-10 shrink-0 rounded-full border px-4 text-sm font-semibold transition-colors",
              section === s ? "border-brand bg-brand text-paper" : "border-line bg-card text-fg hover:border-brand/60",
            )}
          >
            {SECTION_LABEL[s]}
          </button>
        ))}
      </div>

      {section === "faq" ? (
        <section aria-label="Perguntas frequentes" className="space-y-4">
          <SearchField value={query} onChange={setQuery} placeholder="Buscar uma dúvida" label="Buscar nas perguntas frequentes" />
          <ChipGroup
            label="Temas"
            value={topic}
            onChange={(v) => setTopic(v as HelpTopic | "todas")}
            options={[{ value: "todas", label: "Todas" }, ...topics.map((t) => ({ value: t, label: HELP_TOPIC_LABEL[t] }))]}
          />
          {shown.length === 0 ? (
            <EmptyState icon={SearchX} title="Nenhuma pergunta encontrada" description="Tente outra palavra ou fale com a Nina na Central de ajuda." />
          ) : (
            <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card">
              {shown.map((f) => (
                <details key={f.id} className="group">
                  <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-medium text-fg hover:bg-blush/30 [&::-webkit-details-marker]:hidden">
                    <span className="min-w-0">
                      {f.question}
                      {topic === "todas" ? <span className="mt-0.5 block text-xs font-normal text-subtle">{HELP_TOPIC_LABEL[f.topic]}</span> : null}
                    </span>
                    <ChevronDown aria-hidden className="size-4 shrink-0 text-muted transition-transform group-open:rotate-180" />
                  </summary>
                  <div className="space-y-2 px-4 pb-4 text-sm text-muted">
                    <p>{f.answer}</p>
                    {f.link ? (
                      f.link.external ? (
                        <a href={f.link.href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center gap-1 font-semibold text-accent hover:underline">
                          {f.link.label}
                          <ExternalLink aria-hidden className="size-3.5" />
                        </a>
                      ) : (
                        <Link href={f.link.href} className="inline-flex min-h-10 items-center font-semibold text-accent hover:underline">
                          {f.link.label}
                        </Link>
                      )
                    ) : null}
                  </div>
                </details>
              ))}
            </div>
          )}
        </section>
      ) : null}

      {section === "regras" ? (
        <section aria-label="Regras da plataforma" className="space-y-3">
          <ol className="grid gap-3 md:grid-cols-2">
            {rules.map((r, i) => (
              <li key={r.id} className="rounded-2xl border border-line bg-card p-4">
                <p className="flex items-baseline gap-2 font-semibold text-fg">
                  <span className="text-accent tabular-nums">{i + 1}.</span>
                  {r.title}
                </p>
                <p className="mt-1 text-sm text-muted">{r.body}</p>
              </li>
            ))}
          </ol>
          <p className="text-xs text-muted">
            Atualizadas em {rulesUpdatedAt.split("-").reverse().join("/")}. As condições de acesso, uso e reembolso estão nos{" "}
            <Link href="/termos" className="font-semibold text-accent hover:underline">
              Termos de uso
            </Link>
            .
          </p>
        </section>
      ) : null}

      {section === "conta" ? (
        <section aria-label="Orientações de acesso" className="space-y-4">
          <div className="rounded-2xl border border-line bg-card p-4 sm:p-5">
            <h2 className="flex items-center gap-2 font-semibold text-fg">
              <KeyRound aria-hidden className="size-4 text-accent" />
              Como entrar no app
            </h2>
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-fg">
              {access.steps.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
            {access.notes.map((n) => (
              <p key={n} className="mt-2 text-sm text-muted">
                {n}
              </p>
            ))}
          </div>
          {access.facts.length ? (
            <dl className="grid gap-3 sm:grid-cols-2">
              {access.facts.map((f) => (
                <div key={f.label} className="rounded-2xl border border-line bg-card p-4">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-subtle">{f.label}</dt>
                  <dd className="mt-1 text-sm text-fg">{f.value}</dd>
                </div>
              ))}
            </dl>
          ) : null}
          {access.problems.length ? (
            <div>
              <h2 className="mb-2 text-sm font-semibold text-fg">Se algo der errado</h2>
              <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card">
                {access.problems.map((p) => (
                  <details key={p.question} className="group">
                    <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-medium text-fg hover:bg-blush/30 [&::-webkit-details-marker]:hidden">
                      {p.question}
                      <ChevronDown aria-hidden className="size-4 shrink-0 text-muted transition-transform group-open:rotate-180" />
                    </summary>
                    <p className="px-4 pb-4 text-sm text-muted">{p.answer}</p>
                  </details>
                ))}
              </div>
            </div>
          ) : null}
          <p className="text-sm text-muted">
            Reembolso e demais condições: veja os{" "}
            <Link href="/termos#reembolso" className="font-semibold text-accent hover:underline">
              Termos de uso
            </Link>
            .
          </p>
        </section>
      ) : null}

      <Link
        href="/suporte"
        className="flex min-h-14 items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 text-sm text-fg hover:border-brand/60"
      >
        <LifeBuoy aria-hidden className="size-5 shrink-0 text-accent" />
        <span className="min-w-0 flex-1">
          <span className="font-semibold">Não encontrou?</span> Fale com a Nina ou com a equipe na Central de ajuda.
        </span>
      </Link>
    </div>
  );
}
