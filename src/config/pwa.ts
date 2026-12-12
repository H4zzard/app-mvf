/**
 * Instalação do app (PWA, D181). Fonte única do manifesto e dos ícones. Os ícones são a logo
 * oficial (`BRAND.logoSrc`) apenas redimensionada — nunca uma logo nova. Puro (usado por teste).
 */
import { BRAND } from "./brand.ts";

/** Tema escuro único (D184): barra do sistema e tela de abertura no fundo do app (--bg da Dani). */
export const PWA_THEME_COLOR = "#150a0e";
export const PWA_BACKGROUND_COLOR = "#150a0e";

export const PWA_ICONS = {
  /** Gerados de `public/area-membros/logo-numi.jpg` (1080×1080) por redimensionamento simples. */
  source: "/area-membros/logo-numi.jpg",
  icon192: "/pwa/icon-192.png",
  icon512: "/pwa/icon-512.png",
  apple: "/pwa/apple-touch-icon.png",
} as const;

export interface PwaManifest {
  id: string;
  name: string;
  short_name: string;
  description: string;
  lang: string;
  dir: "ltr";
  start_url: string;
  scope: string;
  display: "standalone";
  theme_color: string;
  background_color: string;
  icons: { src: string; sizes: string; type: string; purpose: "any" }[];
}

/**
 * Manifesto. `id` e `scope` FIXOS: trocar o `id` faz o celular tratar como outro app (nova instalação).
 * `start_url` = Início: sem sessão, o Proxy leva ao login e volta para o Início depois.
 */
export function pwaManifest(): PwaManifest {
  return {
    id: "/",
    name: BRAND.appName,
    short_name: BRAND.shortName,
    description: `${BRAND.tagline}: o seu plano e o seu próximo passo no TikTok Shop.`,
    lang: "pt-BR",
    dir: "ltr",
    start_url: "/inicio",
    scope: "/",
    display: "standalone",
    theme_color: PWA_THEME_COLOR,
    background_color: PWA_BACKGROUND_COLOR,
    icons: [
      { src: PWA_ICONS.icon192, sizes: "192x192", type: "image/png", purpose: "any" },
      { src: PWA_ICONS.icon512, sizes: "512x512", type: "image/png", purpose: "any" },
    ],
  };
}
