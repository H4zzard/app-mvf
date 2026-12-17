/**
 * Instalação do app (PWA, D181 → D197). Fonte única do manifesto e dos ícones. Desde D197 o ícone é a
 * marca do APP (não a da NUMI): quadrado inteiro no vinho `--brand` com “MVF” em branco, o mesmo
 * monograma das telas de entrada. Puro (usado por teste).
 */
import { BRAND } from "./brand.ts";

/** Tema escuro único (D184): barra do sistema e tela de abertura no fundo do app (--bg da Dani). */
export const PWA_THEME_COLOR = "#150a0e";
export const PWA_BACKGROUND_COLOR = "#150a0e";

/** Vinho da marca (`--brand` em globals.css): fundo do ícone, de ponta a ponta (sem borda branca). */
export const PWA_ICON_COLOR = "#b3173b";

export const PWA_ICONS = {
  /**
   * Monograma do app (D197): fundo `PWA_ICON_COLOR` preenchendo o quadrado inteiro, opaco, e “MVF” em
   * branco (Plus Jakarta Sans 800, a fonte do app) no centro, dentro da área segura do Android (o texto
   * ocupa ~59% da largura), então serve também como `maskable`. Nomes novos para o celular não reaproveitar
   * em cache o ícone antigo da NUMI.
   */
  source: "monograma MVF",
  icon192: "/pwa/mvf-icon-192.png",
  icon512: "/pwa/mvf-icon-512.png",
  apple: "/pwa/mvf-apple-touch-icon.png",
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
  icons: { src: string; sizes: string; type: string; purpose: "any" | "maskable" }[];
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
    // `maskable`: o Android recorta no formato do aparelho sem encolher o ícone sobre fundo branco.
    icons: [
      { src: PWA_ICONS.icon192, sizes: "192x192", type: "image/png", purpose: "any" },
      { src: PWA_ICONS.icon512, sizes: "512x512", type: "image/png", purpose: "any" },
      { src: PWA_ICONS.icon192, sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: PWA_ICONS.icon512, sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
