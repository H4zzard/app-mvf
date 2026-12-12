import { DaniIcon } from "@/components/dani/icon";
import type { PrimaryNavIcon } from "@/config/navigation";

/** Ícone de uma aba (D190): o do protótipo da Dani ou, para Produtos/Vídeos Virais, o ícone que o app já usava. 22 px, decorativo. */
export function NavIcon({ icon }: { icon: PrimaryNavIcon }) {
  if (icon.kind === "dani") return <DaniIcon name={icon.name} />;
  const Icon = icon.icon;
  return <Icon size={22} strokeWidth={2} aria-hidden="true" focusable="false" />;
}
