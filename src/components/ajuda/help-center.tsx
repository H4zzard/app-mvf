import Link from "next/link";
import { BookOpenText, ChevronRight, ExternalLink, FileText, KeyRound, MessageCircle, ScrollText, ShieldCheck } from "lucide-react";
import { buttonClasses } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { COMPANY } from "@/config/legal";
import { officialFaq } from "@/lib/ajuda/content";

const SHORTCUTS = [
  { href: "/regras-faq?secao=faq", label: "Perguntas frequentes", description: "Conta, aulas, Estúdio IA, produtos e vídeos virais", icon: BookOpenText },
  { href: "/regras-faq?secao=conta", label: "Orientações de acesso", description: "Como entrar, duração e cobrança", icon: KeyRound },
  { href: "/regras-faq?secao=regras", label: "Regras da plataforma", description: "Combinados de uso do app", icon: ScrollText },
  { href: "/termos", label: "Termos de uso", description: "Regras de acesso, uso e reembolso", icon: FileText },
  { href: "/privacidade", label: "Privacidade", description: "Quais dados usamos e seus direitos", icon: ShieldCheck },
] as const;

/** Perguntas que aparecem já na Central (as mais procuradas). */
const TOP_IDS = ["conta-duracao", "app-entrar-o-link-nao-chegou", "app-aulas-continuar-marcar-a-aula-conclui-a-etapa-do-plano", "app-estudio-o-app-cria-a-imagem-ou-o-video", "app-videos-virais-o-gmv-e-lucro-ou-comissao"];

/**
 * Central de ajuda OFICIAL (D200): Nina e os avisos da turma (D201) ficam acima (vêm da página), depois o WhatsApp oficial da
 * equipe, os atalhos e as perguntas mais procuradas. Tudo real: nada de ticket simulado.
 */
export function HelpCenter({ children }: { children?: React.ReactNode }) {
  const faq = officialFaq();
  const top = TOP_IDS.map((id) => faq.find((f) => f.id === id)).filter((f): f is NonNullable<typeof f> => !!f);
  return (
    <div className="space-y-6">
      <PageHeader title="Central de ajuda" description="Tire dúvidas com a Nina, fale com a equipe e encontre as respostas mais comuns." />
      {children}

      {COMPANY.supportChannel ? (
        <section aria-labelledby="ajuda-equipe" className="flex flex-col gap-3 rounded-2xl border border-line bg-card p-4 shadow-card sm:flex-row sm:items-center sm:p-5">
          <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-xl bg-blush text-accent">
            <MessageCircle className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="ajuda-equipe" className="font-semibold text-fg">
              Falar com a equipe
            </h2>
            <p className="mt-0.5 text-sm text-muted">
              Para acesso, cobrança, reembolso ou o que a Nina não resolver. Canal oficial: {COMPANY.supportChannelLabel}.
            </p>
          </div>
          <a
            href={COMPANY.supportChannel}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonClasses("secondary", "md", "w-full shrink-0 sm:w-auto")}
            aria-label="Falar com a equipe no WhatsApp (abre em nova aba)"
          >
            Falar com a equipe no WhatsApp
            <ExternalLink aria-hidden className="size-4" />
          </a>
        </section>
      ) : null}

      <nav aria-labelledby="ajuda-atalhos">
        <h2 id="ajuda-atalhos" className="mb-2 text-sm font-semibold text-fg">
          Informações
        </h2>
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {SHORTCUTS.map(({ href, label, description, icon: Icon }) => (
            <li key={href}>
              <Link
                href={href}
                className="flex min-h-16 items-center gap-3 rounded-2xl border border-line bg-card px-4 py-3 transition-colors hover:border-brand/60 hover:bg-blush/40 focus-visible:outline-2 focus-visible:outline-brand"
              >
                <Icon aria-hidden className="size-5 shrink-0 text-accent" />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-fg">{label}</span>
                  <span className="block text-xs text-muted">{description}</span>
                </span>
                <ChevronRight aria-hidden className="size-4 shrink-0 text-muted" />
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {top.length ? (
        <section aria-labelledby="ajuda-comuns">
          <h2 id="ajuda-comuns" className="mb-2 text-sm font-semibold text-fg">
            Dúvidas mais comuns
          </h2>
          <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card">
            {top.map((f) => (
              <details key={f.id} className="group">
                <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-medium text-fg hover:bg-blush/30 [&::-webkit-details-marker]:hidden">
                  {f.question}
                  <ChevronRight aria-hidden className="size-4 shrink-0 text-muted transition-transform group-open:rotate-90" />
                </summary>
                <p className="px-4 pb-4 text-sm text-muted">{f.answer}</p>
              </details>
            ))}
          </div>
          <Link href="/regras-faq?secao=faq" className="mt-2 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-accent hover:underline">
            Ver todas as perguntas
            <ChevronRight aria-hidden className="size-4" />
          </Link>
        </section>
      ) : null}
    </div>
  );
}
