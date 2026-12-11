import type { Metadata } from "next";
import { CatalogView } from "@/components/aulas/catalog-view";

// Área de membros em trilhos (capas oficiais). O portão (demo, aulas reais ou “Em breve”) fica no layout.
export const metadata: Metadata = { title: "Aulas" };

export default function Page() {
  return <CatalogView />;
}
