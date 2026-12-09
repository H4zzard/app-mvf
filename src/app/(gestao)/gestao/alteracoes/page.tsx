import type { Metadata } from "next";
import { ChangesView } from "@/components/gestao/changes-view";
import { requireDemoGestao } from "@/lib/admin/gestao-mode";

export const metadata: Metadata = { title: "Revisar e exportar" };

/** Ferramenta DEMONSTRATIVA (memória + exportação): não existe na operação real. */
export default async function Page() {
  await requireDemoGestao();
  return <ChangesView />;
}
