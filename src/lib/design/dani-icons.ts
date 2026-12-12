/**
 * Ícones do protótipo da Dani (D184), copiados LITERALMENTE de `const ICONS` em
 * MVF_REDESIGN_DANI/prototipo-plano-mvf.html (há teste que compara). SVG 24×24, desenhados em
 * `currentColor`; no protótipo são renderizados com 22 px (`ic(nome, 22)`).
 */
export const DANI_ICONS = {
  check: "<path d=\"M5 12.5l4.2 4.2L19 7\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
  lock: "<rect x=\"5\" y=\"10.5\" width=\"14\" height=\"9.5\" rx=\"2.5\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\"/><path d=\"M8.5 10.5V8a3.5 3.5 0 017 0v2.5\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\"/>",
  play: "<path d=\"M8 5.5v13l11-6.5z\" fill=\"currentColor\"/>",
  home: "<path d=\"M4 11l8-6.5 8 6.5v8.5a1 1 0 01-1 1h-4.5v-6h-5v6H5a1 1 0 01-1-1z\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linejoin=\"round\"/>",
  route: "<circle cx=\"6\" cy=\"6\" r=\"2.4\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\"/><circle cx=\"18\" cy=\"18\" r=\"2.4\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\"/><path d=\"M8.4 6H14a3 3 0 010 6h-4a3 3 0 000 6h5.6\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\"/>",
  book: "<path d=\"M4 5.5C6.5 4.5 9.5 4.5 12 6c2.5-1.5 5.5-1.5 8-.5v12.5c-2.5-1-5.5-1-8 .5-2.5-1.5-5.5-1.5-8-.5z\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linejoin=\"round\"/><path d=\"M12 6v12.5\" stroke=\"currentColor\" stroke-width=\"2\"/>",
  spark: "<path d=\"M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9zM18.5 15.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z\" fill=\"currentColor\"/>",
  user: "<circle cx=\"12\" cy=\"8.5\" r=\"3.6\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\"/><path d=\"M5 20c.7-3.6 3.6-5.5 7-5.5s6.3 1.9 7 5.5\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\"/>",
  chev: "<path d=\"M9 6l6 6-6 6\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
  back: "<path d=\"M15 6l-6 6 6 6\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
  clock: "<circle cx=\"12\" cy=\"12\" r=\"8.5\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\"/><path d=\"M12 7.5V12l3 2\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\"/>",
  heart: "<path d=\"M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linejoin=\"round\"/>",
  pen: "<path d=\"M5 19l1-4L16.5 4.5a2 2 0 013 3L9 18z\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linejoin=\"round\"/>",
} as const;

export type DaniIconName = keyof typeof DANI_ICONS;
