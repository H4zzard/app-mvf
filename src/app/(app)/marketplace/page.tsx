import type { Metadata } from "next";
import { MarketplaceView } from "@/components/marketplace/marketplace-view";

// O acesso (catálogo completo × só publicados) é decidido no layout, no servidor.
export const metadata: Metadata = { title: "Produtos" };

export default function Page() {
  return <MarketplaceView />;
}
