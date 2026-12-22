import type { Metadata } from "next";
import { CatalogView } from "@/components/aulas/catalog-view";
import { AppBanner } from "@/components/banners/app-banner";

// Área de membros em trilhos (capas oficiais). O portão (demo, aulas reais ou “Em breve”) fica no layout.
export const metadata: Metadata = { title: "Aulas" };

export default function Page() {
  return (
    <>
      {/* Banners do topo (D199): editados pela equipe na Gestão; sem slide ligado, nada aparece. */}
      <AppBanner placement="aulas" className="mb-5" />
      <CatalogView />
    </>
  );
}
