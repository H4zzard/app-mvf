/**
 * Gera o catálogo dos 39 cards da Dani e copia os prints (D187). Local, sem rede.
 *   npm run dani-cards          # grava src/content/dani-cards.json e public/jornada-dani/*.jpg
 *   npm run dani-cards -- check # só confere (sai 1 se algo estiver diferente)
 * Fonte: MVF_REDESIGN_DANI/prototipo-plano-mvf.html (executado em sandbox) e MVF_REDESIGN_DANI/assets/
 * (copiados byte a byte; nunca editados, recomprimidos ou renomeados).
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildDaniCards } from "../src/lib/jornada-dani/cards-build.ts";

const OUT = "src/content/dani-cards.json";
const SRC_ASSETS = "MVF_REDESIGN_DANI/assets";
const PUB = "public/jornada-dani";

const file = buildDaniCards();
const json = `${JSON.stringify(file, null, 1)}\n`;
const assets = readdirSync(SRC_ASSETS).filter((f) => f.endsWith(".jpg")).sort();
const wanted = file.images.map((k) => `${k}.jpg`).sort();
const missing = wanted.filter((f) => !assets.includes(f));
if (missing.length) {
  console.error(`Imagens do protótipo sem arquivo em assets/: ${missing.join(", ")}`);
  process.exit(1);
}

if (process.argv.includes("check")) {
  const problems: string[] = [];
  if (!existsSync(OUT) || readFileSync(OUT, "utf8") !== json) problems.push(`${OUT} diferente do protótipo`);
  for (const f of wanted) {
    const p = join(PUB, f);
    if (!existsSync(p) || !readFileSync(p).equals(readFileSync(join(SRC_ASSETS, f)))) problems.push(`${p} ausente ou diferente`);
  }
  const extra = existsSync(PUB) ? readdirSync(PUB).filter((f) => !wanted.includes(f)) : [];
  if (extra.length) problems.push(`arquivos a mais em ${PUB}: ${extra.join(", ")}`);
  console.log(problems.length ? `DIFERENTE:\n- ${problems.join("\n- ")}\nRode npm run dani-cards.` : `Catálogo e ${wanted.length} imagens conferem com o protótipo.`);
  process.exit(problems.length ? 1 : 0);
}

writeFileSync(OUT, json);
mkdirSync(PUB, { recursive: true });
for (const f of wanted) copyFileSync(join(SRC_ASSETS, f), join(PUB, f));
const nv = Object.values(file.variants).reduce((s, v) => s + Object.keys(v).length, 0);
console.log(`Gravado ${OUT}: ${Object.keys(file.variants).length} cards, ${nv} versões (${(json.length / 1024).toFixed(0)} KB). ${wanted.length} imagens em ${PUB}.`);
