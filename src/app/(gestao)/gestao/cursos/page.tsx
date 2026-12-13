import type { Metadata } from "next";
import { Suspense } from "react";
import { CoursesAdminView } from "@/components/gestao/courses-admin";
import { ContentArea } from "@/components/gestao/content-area";
import { AreaTabs } from "@/components/gestao/area-tabs";
import { GestaoHeader } from "@/components/gestao/gestao-header";
import { NoAccess } from "@/components/gestao/no-access";
import { areaAccess } from "@/lib/admin/gestao-mode";
import { validationContext, listContent } from "@/lib/gestao-conteudo/gestao";
import { baseMediaAssetIds } from "@/lib/aulas-r2/server";
import { officialCatalogFile } from "@/lib/catalog";

export const metadata: Metadata = { title: "Cursos e aulas" };

const TABS = [
  { id: "aulas", label: "Aulas" },
  { id: "modulos", label: "Módulos" },
  { id: "arquivos", label: "Arquivos de vídeo" },
];

/**
 * Cursos e aulas. Demo local: ferramenta demonstrativa (memória). Operação real (D192): módulos, aulas e arquivos
 * de vídeo gravados no banco, com rascunho/publicação/histórico; o publicado aparece na área de aulas sem editar código.
 */
export default function Page(props: PageProps<"/gestao/cursos">) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Carregando…</p>}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ searchParams }: PageProps<"/gestao/cursos">) {
  const access = await areaAccess("content:edit");
  if (access.kind === "demo") return <CoursesAdminView />;
  if (access.kind === "forbidden") return <NoAccess title="Cursos e aulas" />;
  const sp = await searchParams;
  const tab = TABS.some((t) => t.id === sp.aba) ? String(sp.aba) : "aulas";
  const [ctx, media] = await Promise.all([validationContext(), listContent("midia")]);
  const file = ctx.catalogFile;
  const lessonCount = (id: string) => file.lessons.filter((l) => l.moduleId === id).length;
  const registered = media.ok ? media.value.filter((r) => r.state === "publicado").map((r) => r.id) : [];
  const options = {
    rails: file.rails.map((r) => ({ value: r.id, label: r.title })),
    covers: [...new Set(officialCatalogFile.modules.map((m) => m.cover))].map((c) => ({ value: c, label: c.replace("/area-membros/", "") })),
    modules: [...file.modules].sort((a, b) => a.order - b.order).map((m) => ({ value: m.id, label: `${m.title} (${lessonCount(m.id)} aulas)` })),
    assets: [...new Set([...baseMediaAssetIds(), ...registered])].sort().map((id) => ({ value: id, label: id })),
  };
  const kind = tab === "modulos" ? "modulo" : tab === "arquivos" ? "midia" : "aula";
  return (
    <div>
      <GestaoHeader
        title="Cursos e aulas"
        description={`${file.lessons.length} aulas oficiais em ${file.modules.filter((m) => lessonCount(m.id) > 0).length} módulos com aulas (de ${file.modules.length}). IDs nunca mudam: o progresso das alunas depende deles.`}
      />
      <AreaTabs base="/gestao/cursos" tabs={TABS} current={tab} />
      <ContentArea
        kind={kind}
        options={options}
        intro={
          kind === "midia" ? (
            <p className="text-sm text-muted">
              Os vídeos ficam só no bucket privado <code>mvf-aulas</code>. O painel nunca envia, renomeia, move ou apaga arquivos: a equipe envia o vídeo
              fora do app e registra aqui o caminho exato; o painel confere tamanho e duração com a credencial de leitura. Os {baseMediaAssetIds().length}{" "}
              arquivos já usados pelas aulas continuam no manifesto do repositório.
            </p>
          ) : undefined
        }
      />
    </div>
  );
}
