/**
 * D184 — componentes do design escuro da Dani para o app real.
 *
 * Gera `src/app/dani.css` a partir do original `MVF_REDESIGN_DANI/design-escuro.css` SEM mudar valores
 * (cores, medidas, raios, sombras, animações). Transformações, e só estas:
 *  1. tira o que é moldura do protótipo (telefone, seletores “Tela/Testar caso”, painel de notas,
 *     barra de status simulada) — o app real mostra só o conteúdo, sem moldura;
 *  2. tira as regras globais que o app já aplica em `globals.css` (`:root`, `*`, `html,body`, `body`,
 *     foco) — mesmos valores, escritos lá;
 *  3. escopa cada seletor em `:where(.dani)` (especificidade zero): só vale dentro de telas da Dani,
 *     sem alterar telas que ela não desenhou;
 *  4. renomeia a classe `.ring` → `.pring` (no Tailwind `ring` é um utilitário e venceria a regra);
 *  5. prefixa os keyframes com `dani-` (`pulse`/`spin` existem no Tailwind com outro efeito).
 * Tudo vai em `@layer components` (utilitários do Tailwind continuam podendo complementar).
 *
 * Puro (sem fs): usado pelo CLI `npm run dani-css` e pelo teste que compara o arquivo gerado.
 */

/** Seletores que são só moldura/controle do protótipo (nunca no app). */
const PROTOTYPE_ONLY = [
  /^\.stage\b/,
  /^\.ctrl\b/,
  /^\.seg\b/,
  /^\.phone\b/,
  /^\.statusbar\b/,
  /^\.notes\b/,
  /^\.note\b/,
  /^select\.caso\b/,
];

/** Regras globais já aplicadas em globals.css com os mesmos valores. */
const GLOBAL_DONE = [/^:root$/, /^\*$/, /^html$/, /^body$/, /^html,body$/, /^button:focus-visible,summary:focus-visible,input:focus-visible$/];

type Node = { kind: "rule"; selector: string; body: string } | { kind: "at"; prelude: string; children: Node[] } | { kind: "keyframes"; name: string; body: string };

function parse(css: string): Node[] {
  const out: Node[] = [];
  let i = 0;
  const src = css.replace(/\/\*[\s\S]*?\*\//g, "");
  while (i < src.length) {
    const open = src.indexOf("{", i);
    if (open < 0) break;
    const prelude = src.slice(i, open).trim();
    let depth = 1;
    let j = open + 1;
    for (; j < src.length && depth; j++) {
      if (src[j] === "{") depth++;
      else if (src[j] === "}") depth--;
    }
    const inner = src.slice(open + 1, j - 1);
    if (prelude.startsWith("@keyframes")) out.push({ kind: "keyframes", name: prelude.replace("@keyframes", "").trim(), body: inner.trim() });
    else if (prelude.startsWith("@")) out.push({ kind: "at", prelude, children: parse(inner) });
    else out.push({ kind: "rule", selector: prelude, body: inner.trim() });
    i = j;
  }
  return out;
}

const KEYFRAME_RE = /\b(pulse|spin|rise|obdrift|obping|obshine|tgp)\b/g;

function renameClasses(sel: string): string {
  return sel.replace(/\.ring\b/g, ".pring");
}

function scopeSelector(sel: string): string | null {
  const parts = sel
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s && !PROTOTYPE_ONLY.some((re) => re.test(s)));
  if (!parts.length) return null;
  return parts.map((s) => `:where(.dani) ${renameClasses(s)}`).join(",\n");
}

function body(b: string): string {
  return b
    .split(";")
    .map((d) => d.trim())
    .filter(Boolean)
    .map((d) => (/^animation(-name)?\s*:/.test(d) ? d.replace(KEYFRAME_RE, "dani-$1") : d))
    .map((d) => `  ${d};`)
    .join("\n");
}

function emit(nodes: Node[], indent = ""): string[] {
  const lines: string[] = [];
  for (const n of nodes) {
    if (n.kind === "keyframes") {
      lines.push(`${indent}@keyframes dani-${n.name} { ${n.body.replace(/\s+/g, " ")} }`);
    } else if (n.kind === "at") {
      const kids = emit(n.children, `${indent}  `);
      if (kids.length) lines.push(`${indent}${n.prelude} {`, ...kids, `${indent}}`);
    } else {
      if (GLOBAL_DONE.some((re) => re.test(n.selector.replace(/\s+/g, "")))) continue;
      const sel = scopeSelector(n.selector);
      if (!sel) continue;
      lines.push(`${indent}${sel.replace(/\n/g, `\n${indent}`)} {`, ...body(n.body).split("\n").map((l) => indent + l), `${indent}}`);
    }
  }
  return lines;
}

export const DANI_CSS_HEADER = `/*
 * GERADO por \`npm run dani-css\` a partir de MVF_REDESIGN_DANI/design-escuro.css (D184).
 * NÃO EDITAR À MÃO: há teste que compara este arquivo com o original.
 * Componentes da Dani, valores exatos, escopados em .dani (telas desenhadas por ela).
 * Diferenças do original (só estas): sem moldura do protótipo; .ring → .pring; keyframes dani-*.
 */`;

export function buildDaniCss(original: string): string {
  const nodes = parse(original);
  return `${DANI_CSS_HEADER}\n@layer components {\n${emit(nodes, "  ").join("\n")}\n}\n`;
}

/** Todas as cores literais do CSS original (hex e rgba), normalizadas — a paleta permitida no app. */
export function daniColors(original: string): Set<string> {
  const set = new Set<string>();
  for (const m of original.matchAll(/#([0-9a-f]{3}|[0-9a-f]{6})\b/gi)) set.add(normHex(m[0]));
  for (const m of original.matchAll(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/gi)) set.add(`${m[1]},${m[2]},${m[3]}`);
  return set;
}

export function normHex(h: string): string {
  let x = h.replace("#", "").toLowerCase();
  if (x.length === 3) x = [...x].map((c) => c + c).join("");
  return `${parseInt(x.slice(0, 2), 16)},${parseInt(x.slice(2, 4), 16)},${parseInt(x.slice(4, 6), 16)}`;
}
