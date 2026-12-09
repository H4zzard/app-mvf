/**
 * Textos EDITORIAIS da metodologia MVF SCALE (local; não toca banco nem APIs). Ver docs/SCALE_GESTAO.md.
 *
 *   npm run scale-editorial -- check                       # valida src/content/scale-editorial.json
 *   npm run scale-editorial -- check proposta.json         # valida um arquivo da equipe
 *   npm run scale-editorial -- diff proposta.json          # PRÉVIA: o que muda em relação ao catálogo
 *   npm run scale-editorial -- import proposta.json        # PRÉVIA da importação (nada é gravado)
 *   npm run scale-editorial -- import proposta.json --write  # grava (só sem erro; versão precisa subir)
 *
 * Publicar = status "publicado" + approvedBy + versão maior que a atual. Regras, IDs e condições
 * NUNCA mudam por aqui (só no código, com teste).
 */
import { parseArgs } from "node:util";
import { readFileSync, writeFileSync } from "node:fs";
import { METHODOLOGY_VERSION, STRUCTURAL_BLOCKS } from "../src/lib/plano-scale/catalog.ts";
import { diffEditorial, parseEditorial, type EditorialFile } from "../src/lib/plano-scale/editorial.ts";

const OFFICIAL = "src/content/scale-editorial.json";
const { positionals, values } = parseArgs({ allowPositionals: true, options: { write: { type: "boolean", default: false } } });
const [command, fileArg] = positionals;

function die(msg: string): never {
  console.error(`✖ ${msg}`);
  process.exit(1);
}
function load(path: string): EditorialFile {
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(path, "utf8"));
  } catch (e) {
    return die(`Não consegui ler ${path}: ${(e as Error).message}`);
  }
  const r = parseEditorial(raw, STRUCTURAL_BLOCKS, METHODOLOGY_VERSION);
  if (!r.ok) die(`${path} inválido:\n  - ${r.errors.join("\n  - ")}`);
  return r.file;
}
function show(file: EditorialFile) {
  const changes = diffEditorial(STRUCTURAL_BLOCKS, file);
  console.log(`versão ${file.version} · ${file.status}${file.approvedBy ? ` · aprovado por ${file.approvedBy}` : ""} · ${changes.length} alteração(ões)`);
  for (const c of changes) console.log(`\n• ${c.key} (${c.field})\n  antes:  ${c.before}\n  depois: ${c.after}`);
  if (file.status !== "publicado") console.log("\n(ainda não vale para as alunas: só textos com status \"publicado\" entram no plano)");
}

switch (command) {
  case "check": {
    const f = load(fileArg ?? OFFICIAL);
    console.log(`✔ ${fileArg ?? OFFICIAL} válido`);
    show(f);
    break;
  }
  case "diff":
    if (!fileArg) die("informe o arquivo");
    show(load(fileArg));
    break;
  case "import": {
    if (!fileArg) die("informe o arquivo");
    const next = load(fileArg);
    const current = load(OFFICIAL);
    if (next.version <= current.version) die(`a versão precisa subir (atual ${current.version}, proposta ${next.version})`);
    show(next);
    if (!values.write) {
      console.log("\nPRÉVIA: nada foi gravado. Repita com --write para gravar (e revise o diff no Git).");
      break;
    }
    writeFileSync(OFFICIAL, `${JSON.stringify({ ...next, updatedAt: next.updatedAt ?? null }, null, 2)}\n`);
    console.log(`\n✔ gravado em ${OFFICIAL}. Rode npm test e registre a publicação em docs/DECISOES.md.`);
    break;
  }
  default:
    die("uso: npm run scale-editorial -- check [arquivo] | diff <arquivo> | import <arquivo> [--write]");
}
