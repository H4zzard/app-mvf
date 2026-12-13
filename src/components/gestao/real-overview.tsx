import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { can } from "@/lib/auth/permissions";
import type { UserRole } from "@/types";
import { buildCatalog, createCatalogApi } from "@/lib/catalog/build";
import { officialProductsFile } from "@/lib/products";
import { viralsFile } from "@/lib/virais";
import { isApprovedOfficial } from "@/lib/products/display";
import { gestaoOverview, contentQueue, validationContext, listMany, studioUsageSummary } from "@/lib/gestao-conteudo/gestao";
import { effectiveLives, effectivePresets, effectiveProducts, effectiveVirals } from "@/lib/gestao-conteudo/effective";
import { HISTORY_LABEL, KIND_AREA, KIND_LABEL, overlayFromRows, isContentKind } from "@/lib/gestao-conteudo/kinds";
import { splitLives } from "@/lib/gestao-conteudo/lives";
import { GestaoHeader } from "./gestao-header";
import { DbPendingNotice } from "./db-notice";
import { fmtDateTime } from "./fmt";

function Stat({ label, value, hint }: { label: string; value: number | string; hint?: string }) {
  return (
    <div className="rounded-2xl border border-line bg-card p-4 shadow-card">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-1 font-serif text-3xl font-semibold text-fg">{value}</dd>
      {hint ? <dd className="mt-0.5 text-[0.7rem] leading-tight text-subtle">{hint}</dd> : null}
    </div>
  );
}

/**
 * Visão geral REAL (D192): só números do banco e do catálogo efetivo. Acesso manual nunca conta como venda.
 * Nenhum número de exemplo. Conteúdo só para quem edita conteúdo.
 */
export async function RealOverview({ roles }: { roles: UserRole[] }) {
  const content = can(roles, "content:edit");
  const [ov, queue, rows, ctx, studio] = await Promise.all([
    gestaoOverview(),
    content ? contentQueue() : Promise.resolve(null),
    content ? listMany(["produto", "viral", "preset", "live"]) : Promise.resolve(null),
    content ? validationContext() : Promise.resolve(null),
    studioUsageSummary(),
  ]);
  const dbMissing = !ov.ok && ov.error === "banco_desatualizado";
  const o = ov.ok ? ov.value : null;

  const r = rows?.ok ? rows.value : null;
  const catalog = ctx ? createCatalogApi(buildCatalog(ctx.catalogFile, null)) : null;
  const modulesWithLessons = ctx ? ctx.catalogFile.modules.filter((m) => ctx.catalogFile.lessons.some((l) => l.moduleId === m.id)).length : 0;
  const products = effectiveProducts(officialProductsFile.products, r ? overlayFromRows(r.produto) : null);
  const virais = effectiveVirals(viralsFile.videos, r ? overlayFromRows(r.viral) : null);
  const presets = effectivePresets(r ? overlayFromRows(r.preset) : null);
  const lives = effectiveLives(r ? overlayFromRows(r.live) : null);
  // eslint-disable-next-line react-hooks/purity -- servidor: relógio da requisição para separar lives futuras
  const upcoming = splitLives(lives, Date.now()).upcoming.filter((l) => !l.cancelled);

  return (
    <div className="space-y-6">
      <GestaoHeader title="Visão geral" description="Números reais do banco e do catálogo publicado. Nada de exemplo; acesso manual não conta como venda." />
      {dbMissing ? <DbPendingNotice what="A visão geral com números do banco" /> : null}
      {!ov.ok && !dbMissing ? <p className="text-sm text-muted">Não foi possível ler os números agora.</p> : null}

      {o ? (
        <section aria-labelledby="ov-alunas" className="space-y-2">
          <h2 id="ov-alunas" className="text-sm font-semibold text-fg">
            Alunas
          </h2>
          <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label="Contas de alunas autorizadas" value={o.students.authorized} hint="Sem equipe e sem contas de teste" />
            <Stat label="Compradoras Kiwify" value={o.students.kiwify} />
            <Stat label="Acesso manual (não é venda)" value={o.students.manual} />
            <Stat label="Com acesso ativo" value={o.students.active} hint={`${o.students.inactive} sem acesso ativo`} />
            <Stat label="Triagem SCALE iniciada" value={o.scale.triageStarted} hint={`${o.scale.triageCompleted} concluídas`} />
            <Stat label="Planos SCALE gerados" value={o.scale.plans} />
            <Stat label="Jornada da Dani iniciada" value={o.dani.started} hint={`${o.dani.plans} planos montados`} />
            <Stat label="Atendimentos da Nina" value={o.nina.total} hint={`${o.nina.open} em aberto · ${o.nina.last7} nos últimos 7 dias`} />
          </dl>
          <p className="text-xs text-subtle">
            Equipe: {o.students.team} conta(s) · contas de teste: {o.students.test}. Os totais incluem toda a equipe ou teste que também iniciou jornada.
          </p>
        </section>
      ) : null}

      <section aria-labelledby="ov-estudio" className="space-y-2">
        <h2 id="ov-estudio" className="text-sm font-semibold text-fg">
          Estúdio IA · roteiros por IA
        </h2>
        {studio ? (
          <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label="Pedidos hoje" value={studio.hoje} hint={`${studio.hoje_ok} certos · ${studio.hoje_erro} com erro`} />
            <Stat label="Alunas que usaram hoje" value={studio.alunas_hoje} />
            <Stat label="Recusados por limite hoje" value={studio.hoje_recusados} hint="Por minuto, por dia, simultâneos ou duplicados" />
            <Stat label="Pedidos em 7 dias" value={studio.ultimos_7_dias} hint={`${studio.em_andamento} em andamento agora`} />
          </dl>
        ) : (
          <DbPendingNotice
            what="O controle de consumo do Estúdio IA"
            migration="20261219120000_estudio_ia_consumo.sql"
            until="Até lá o Estúdio funciona para as alunas com o modelo local (sem IA); a geração por IA liga sozinha depois da migration."
          />
        )}
      </section>

      {content && ctx && catalog ? (
        <section aria-labelledby="ov-conteudo" className="space-y-2">
          <h2 id="ov-conteudo" className="text-sm font-semibold text-fg">
            Conteúdo publicado para as alunas
          </h2>
          <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label="Aulas oficiais" value={ctx.catalogFile.lessons.length} hint={`${modulesWithLessons} módulos com aulas (de ${ctx.catalogFile.modules.length})`} />
            <Stat label="Produtos publicados" value={products.filter(isApprovedOfficial).length} hint={`${products.filter((p) => !isApprovedOfficial(p)).length} em rascunho`} />
            <Stat label="Vídeos virais publicados" value={virais.filter((v) => v.status === "publicado").length} />
            <Stat label="Presets de roteiro publicados" value={presets.length} />
            <Stat label="Lives agendadas" value={upcoming.length} />
            <Stat label="Aguardando revisão" value={queue?.ok ? queue.value.length : "—"} hint="Rascunhos, erros e despublicados" />
          </dl>
        </section>
      ) : null}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {o && content ? (
          <Card className="p-5">
            <h2 className="font-semibold text-fg">Alterações recentes</h2>
            {o.recent.length === 0 ? <p className="mt-2 text-sm text-muted">Nenhuma alteração registrada ainda.</p> : null}
            <ul className="mt-2 divide-y divide-line">
              {o.recent.map((x) => (
                <li key={x.id} className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm">
                  <Badge tone="neutral">{isContentKind(x.kind) ? KIND_LABEL[x.kind] : x.kind}</Badge>
                  <span className="min-w-0 flex-1 text-fg [overflow-wrap:anywhere]">
                    {HISTORY_LABEL[x.action as keyof typeof HISTORY_LABEL] ?? x.action} · {x.item}
                  </span>
                  <span className="text-xs text-muted">{fmtDateTime(x.createdAt)}</span>
                </li>
              ))}
            </ul>
          </Card>
        ) : null}
        {queue?.ok && queue.value.length ? (
          <Card className="p-5">
            <h2 className="font-semibold text-fg">Pendências de conteúdo</h2>
            <ul className="mt-2 divide-y divide-line">
              {queue.value.slice(0, 8).map((x) => (
                <li key={`${x.kind}:${x.id}`} className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm">
                  <Badge tone="neutral">{KIND_LABEL[x.kind]}</Badge>
                  <span className="min-w-0 flex-1 text-fg [overflow-wrap:anywhere]">{x.title}</span>
                  <Link href={KIND_AREA[x.kind]} className="inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-accent hover:underline">
                    Abrir <ArrowRight aria-hidden className="size-4" />
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        ) : null}
      </div>
    </div>
  );
}
