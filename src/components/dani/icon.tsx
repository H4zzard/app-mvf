import { DANI_ICONS, type DaniIconName } from "@/lib/design/dani-icons";

/**
 * Ícone do protótipo da Dani (`ic(nome, tamanho)`): SVG 24×24 em `currentColor`, 22 px por padrão.
 * O desenho vem de constantes literais do protótipo (nunca de dado externo). Decorativo: aria-hidden.
 */
export function DaniIcon({ name, size = 22, className }: { name: DaniIconName; size?: number; className?: string }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false" className={className} dangerouslySetInnerHTML={{ __html: DANI_ICONS[name] }} />;
}
