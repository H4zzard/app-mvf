import type { Metadata } from "next";
import { Suspense } from "react";
import { ScriptsAdminView } from "@/components/gestao/scripts-admin";
import { ContentArea } from "@/components/gestao/content-area";
import { GestaoHeader } from "@/components/gestao/gestao-header";
import { NoAccess } from "@/components/gestao/no-access";
import { areaAccess } from "@/lib/admin/gestao-mode";
import { PRESET_CATEGORIES, PRESET_CATEGORY_LABEL } from "@/lib/studio-ai/presets";

export const metadata: Metadata = { title: "Roteiros e presets" };

/** Roteiros e presets. Demo: ferramenta demonstrativa dos roteiros do Animador. Real (D192): presets da IA no banco, com versões. */
export default function Page() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Carregando…</p>}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const access = await areaAccess("content:edit");
  if (access.kind === "demo") return <ScriptsAdminView />;
  if (access.kind === "forbidden") return <NoAccess title="Roteiros e presets" />;
  return (
    <div>
      <GestaoHeader
        title="Roteiros e presets"
        description="Presets do Roteiro com IA do Estúdio. Só os PUBLICADOS alimentam a geração. Os 13 originais são a base (mesmos IDs); edite criando uma nova versão e publique. Presets novos entram na geração por IA (até 4 por pedido de 10). O texto das alunas nunca vira instrução."
      />
      <ContentArea kind="preset" options={{ presetCategories: PRESET_CATEGORIES.map((c) => ({ value: c, label: PRESET_CATEGORY_LABEL[c] })) }} />
    </div>
  );
}
