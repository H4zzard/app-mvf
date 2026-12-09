import type { Metadata } from "next";
import { MethodologyEditor } from "@/components/gestao/methodology-editor";
import { requireDemoGestao } from "@/lib/admin/gestao-mode";
import { EDITORIAL, METHODOLOGY_VERSION, STRUCTURAL_BLOCKS } from "@/lib/plano-scale/catalog";

export const metadata: Metadata = { title: "Metodologia" };

/** Textos da metodologia MVF SCALE: edição em memória + exportação (publicar só pelo CLI, com revisão). */
export default async function Page() {
  await requireDemoGestao();
  const blocks = STRUCTURAL_BLOCKS.map((b) => ({
    id: b.id,
    title: b.title,
    items: b.items.map((i) => ({ key: i.key, text: i.text, group: i.group ?? null })),
  }));
  return <MethodologyEditor blocks={blocks} methodologyVersion={METHODOLOGY_VERSION} current={EDITORIAL} />;
}
