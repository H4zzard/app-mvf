import type { Metadata } from "next";
import { ScriptsAdminView } from "@/components/gestao/scripts-admin";
import { requireDemoGestao } from "@/lib/admin/gestao-mode";

export const metadata: Metadata = { title: "Roteiros e presets" };

/** Ferramenta DEMONSTRATIVA (memória + exportação): não existe na operação real. */
export default async function Page() {
  await requireDemoGestao();
  return <ScriptsAdminView />;
}
