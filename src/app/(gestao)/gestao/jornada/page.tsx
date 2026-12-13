import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ContentArea } from "@/components/gestao/content-area";
import { listContent, validationContext } from "@/lib/gestao-conteudo/gestao";
import { overlayFromRows } from "@/lib/gestao-conteudo/kinds";
import { cardOverlayFrom } from "@/lib/gestao-conteudo/cards";
import { GestaoHeader } from "@/components/gestao/gestao-header";
import { NoAccess } from "@/components/gestao/no-access";
import { Badge } from "@/components/ui/badge";
import { areaAccess } from "@/lib/admin/gestao-mode";
import { BLOCKS, DANI_QUIZ_VERSION, QS, TEAM_ONLY_IDS } from "@/lib/jornada-dani/quiz";
import { PERFIS } from "@/lib/jornada-dani/perfis";
import { CARD_IDS, CARD_META, DANI_MOTOR_VERSION, DIVERGENCIAS_DANI, NOMES, STAGES, parsePlano } from "@/lib/jornada-dani/motor";
import { DIVERGENCIAS_FERRAMENTAS } from "@/lib/jornada-dani/ferramentas";
import { cardAxes, cardVariantsForInspector, lessonComplements, lessonLinks } from "@/lib/jornada-dani/cards-data";
import { PRESENTATION_CHANNEL, DANI_PRIVACY_NOTICE } from "@/config/jornada-dani";

export const metadata: Metadata = { title: "Jornada da Dani" };

/**
 * Jornada da Dani (D192): substitui “Metodologia SCALE” no menu (o histórico SCALE continua em /gestao/metodologia).
 * Inspetor SOMENTE LEITURA de tudo que forma a jornada (lido do mesmo código que monta os planos, sem cópia) +
 * propostas de alteração versionadas no banco. Nada aqui muda quiz, fórmulas, cards ou planos: aplicar uma
 * proposta exige nova versão validada do motor e publicação explícita no app.
 */
export default function Page() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Carregando…</p>}>
      <Content />
    </Suspense>
  );
}

const S = ({ id, title, count, children }: { id: string; title: string; count?: number; children: React.ReactNode }) => (
  <details id={id} className="group rounded-2xl border border-line bg-card p-4 shadow-card">
    <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 font-semibold text-fg">
      <span className="flex-1">{title}</span>
      {count !== undefined ? <Badge tone="neutral">{count}</Badge> : null}
      <span aria-hidden className="text-muted transition-transform group-open:rotate-90">›</span>
    </summary>
    <div className="mt-3 min-w-0 text-sm">{children}</div>
  </details>
);

async function Content() {
  const access = await areaAccess("content:edit");
  if (access.kind === "demo") notFound();
  if (access.kind === "forbidden") return <NoAccess title="Jornada da Dani" />;
  // Catálogo e associações EFETIVOS (o mesmo que as alunas recebem): base + publicado.
  const [ctx, cardRows] = await Promise.all([validationContext(), listContent("card")]);
  const overlay = cardRows.ok ? cardOverlayFrom(overlayFromRows(cardRows.value)) : undefined;
  const links = lessonLinks(ctx.catalogFile);
  const complements = lessonComplements(ctx.catalogFile, overlay);
  const variants = cardVariantsForInspector(overlay);
  return (
    <div className="space-y-4">
      <GestaoHeader
        title="Jornada da Dani"
        description={`Quiz ${DANI_QUIZ_VERSION} · motor ${DANI_MOTOR_VERSION}. Tudo abaixo é lido do mesmo código que monta os planos (somente leitura). Mudanças entram como proposta versionada; nunca recalculam planos nem apagam progresso.`}
      />
      <dl className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {[
          ["Perguntas", QS.length],
          ["Perfis", PERFIS.length],
          ["Caminhos", 4],
          ["Fases", STAGES.length],
          ["Cards", CARD_IDS.length],
        ].map(([l, v]) => (
          <div key={String(l)} className="rounded-2xl border border-line bg-card p-4 shadow-card">
            <dt className="text-xs text-muted">{l}</dt>
            <dd className="mt-1 font-serif text-3xl font-semibold text-fg">{v}</dd>
          </div>
        ))}
      </dl>

      <S id="quiz" title="Quiz: perguntas, opções e condições" count={QS.length}>
        <ol className="space-y-3">
          {QS.map((q) => (
            <li key={q.id} className="rounded-xl border border-line p-3">
              <p className="flex flex-wrap items-center gap-2">
                <Badge tone="brand">Q{q.id}</Badge>
                <span className="text-xs text-muted">{BLOCKS[q.b]}</span>
                <span className="text-xs text-muted">· {q.type}</span>
                {q.show ? <Badge tone="warning">Condicional</Badge> : null}
                {TEAM_ONLY_IDS.includes(q.id) ? <Badge tone="neutral">Só equipe (não entra no plano)</Badge> : null}
              </p>
              <p className="mt-1 font-medium text-fg [overflow-wrap:anywhere]">{q.t}</p>
              {q.h ? <p className="text-xs text-muted [overflow-wrap:anywhere]">{q.h}</p> : null}
              {q.o?.length ? (
                <ul className="mt-1 list-disc pl-5 text-xs text-fg">
                  {q.o.map((o) => (
                    <li key={o} className="[overflow-wrap:anywhere]">
                      {o}
                      {q.more === o ? " (abre campo extra)" : ""}
                    </li>
                  ))}
                </ul>
              ) : null}
            </li>
          ))}
        </ol>
      </S>

      <S id="perfis" title="Perfis (tabela 9.1)" count={PERFIS.length}>
        <ul className="space-y-2">
          {PERFIS.map((p) => (
            <li key={p.n} className="rounded-xl border border-line p-3">
              <p className="font-medium text-fg">
                {p.n}. {p.nome}
              </p>
              <p className="text-xs text-muted [overflow-wrap:anywhere]">
                {Object.entries(p.define)
                  .map(([q, v]) => `Q${q} = ${v}`)
                  .join(" · ")}
              </p>
            </li>
          ))}
        </ul>
      </S>

      <S id="caminhos" title="Caminhos e ordem dos cards" count={4}>
        <ul className="space-y-3">
          {([1, 2, 3, 4] as const).map((n) => (
            <li key={n}>
              <p className="font-medium text-fg">
                Caminho {n}: {NOMES[n]}
              </p>
              <p className="text-xs text-muted [overflow-wrap:anywhere]">{parsePlano(n).map(([id, st]) => `${id} (fase ${st})`).join(" → ")}</p>
            </li>
          ))}
        </ul>
      </S>

      <S id="fases" title="Fases do mapa" count={STAGES.length}>
        <ol className="list-decimal space-y-1 pl-5">
          {STAGES.map((s, i) => (
            <li key={s} value={i}>
              {s}
            </li>
          ))}
        </ol>
      </S>

      <S id="cards" title="Cards: instruções, checklists, prints e aulas" count={CARD_IDS.length}>
        <ul className="space-y-3">
          {CARD_IDS.map((id) => {
            const m = CARD_META[id];
            const v = variants[id];
            return (
              <li key={id} className="rounded-xl border border-line p-3">
                <p className="flex flex-wrap items-center gap-2">
                  <Badge tone="brand">{id}</Badge>
                  <span className="text-xs text-muted">
                    Fase {m.phase} · {m.goal ?? `${m.min} min`}
                    {v ? ` · ${v.variants} variação(ões)` : ""}
                    {cardAxes(id).length ? ` · varia por: ${cardAxes(id).join(", ")}` : ""}
                  </span>
                </p>
                <p className="mt-1 font-medium text-fg [overflow-wrap:anywhere]">{m.title}</p>
                {v ? (
                  <div className="mt-2 space-y-2 text-xs">
                    {v.steps.length ? (
                      <ol className="list-decimal space-y-1 pl-5">
                        {v.steps.map((s, i) => (
                          <li key={i} className="[overflow-wrap:anywhere]">
                            <span className="font-medium text-fg">{s.title}</span>
                            {s.desc ? <span className="text-muted"> — {s.desc}</span> : null}
                            {s.prints.length ? <span className="text-subtle"> · {s.prints.length} print(s): {s.prints.join(", ")}</span> : null}
                          </li>
                        ))}
                      </ol>
                    ) : null}
                    {v.extraPrints.length ? <p className="text-subtle [overflow-wrap:anywhere]">Prints no bloco do card: {v.extraPrints.join(", ")}</p> : null}
                    {v.check.length ? <p className="text-muted [overflow-wrap:anywhere]">Checklist: {v.check.join(" · ")}</p> : null}
                    {v.lessons.length ? (
                      <p className="text-muted [overflow-wrap:anywhere]">
                        Aulas:{" "}
                        {v.lessons.map((t, i) => (
                          <span key={t}>
                            {i ? " · " : ""}
                            {links[t] ? (
                              <Link href={`/aulas/${links[t]}`} className="text-accent hover:underline">
                                {t}
                              </Link>
                            ) : (
                              <span>{t} (sem aula oficial vinculada)</span>
                            )}
                          </span>
                        ))}
                      </p>
                    ) : null}
                    {complements[id]?.length ? <p className="text-muted [overflow-wrap:anywhere]">Complementares: {complements[id].map((c) => c.title).join(" · ")}</p> : null}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      </S>

      <S id="pendencias" title="Pendências e divergências registradas" count={DIVERGENCIAS_DANI.length + DIVERGENCIAS_FERRAMENTAS.length + 2}>
        <ul className="space-y-2">
          <li className="rounded-xl border border-warning/40 bg-warning-soft p-3 text-xs">
            Canal oficial de apresentação: {PRESENTATION_CHANNEL ? PRESENTATION_CHANNEL.label : "NÃO definido (decisão do operador; nada é publicado nem anunciado)."}
          </li>
          <li className="rounded-xl border border-warning/40 bg-warning-soft p-3 text-xs">
            Aviso de dados da jornada: {DANI_PRIVACY_NOTICE.status === "aprovado" ? "aprovado" : "pendente de aprovação do operador/jurídico"}.
          </li>
          {[...DIVERGENCIAS_DANI, ...DIVERGENCIAS_FERRAMENTAS].map((d) => (
            <li key={d.id} className="rounded-xl border border-line p-3 text-xs">
              <p className="font-medium text-fg">{d.onde}</p>
              <p className="mt-1 text-muted [overflow-wrap:anywhere]">{d.descricao}</p>
            </li>
          ))}
        </ul>
      </S>

      <section aria-labelledby="associacoes" className="space-y-3 pt-2">
        <h2 id="associacoes" className="font-serif text-xl font-semibold text-fg">
          Associações dos cards: aulas complementares e prints
        </h2>
        <p className="text-sm text-muted">
          Um item por card (ID em minúsculas, ex.: b22). Aulas complementares aparecem depois das aulas da Dani; prints só
          entre os prints oficiais da Dani e só em passo sem imagem. Publicar muda o card para as alunas; textos, aulas da
          Dani, quiz e fórmulas não mudam por aqui.
        </p>
        <ContentArea kind="card" />
      </section>

      <section aria-labelledby="propostas" className="space-y-3 pt-2">
        <h2 id="propostas" className="font-serif text-xl font-semibold text-fg">
          Propostas de alteração
        </h2>
        <ContentArea kind="dani" />
      </section>

      <p className="text-sm text-muted">
        Histórico:{" "}
        <Link href="/gestao/metodologia" className="font-semibold text-accent hover:underline">
          Metodologia SCALE (versão anterior, somente leitura)
        </Link>
      </p>
    </div>
  );
}
