/**
 * Gera src/app/dani.css a partir de MVF_REDESIGN_DANI/design-escuro.css (D184). Local, sem rede.
 *   npm run dani-css          # grava
 *   npm run dani-css -- check # só confere (sai 1 se estiver diferente)
 */
import { readFileSync, writeFileSync } from "node:fs";
import { buildDaniCss } from "../src/lib/design/dani-css.ts";

const SRC = "MVF_REDESIGN_DANI/design-escuro.css";
const OUT = "src/app/dani.css";
const css = buildDaniCss(readFileSync(SRC, "utf8"));
if (process.argv.includes("check")) {
  const same = readFileSync(OUT, "utf8") === css;
  console.log(same ? "dani.css confere com o original." : "dani.css DIFERENTE do original: rode npm run dani-css.");
  process.exit(same ? 0 : 1);
}
writeFileSync(OUT, css);
console.log(`Gravado ${OUT} (${css.split("\n").length} linhas) a partir de ${SRC}.`);
