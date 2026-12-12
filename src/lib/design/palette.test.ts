import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { buildDaniCss, daniColors, normHex } from "./dani-css.ts";
import { DANI_ICONS } from "./dani-icons.ts";

/**
 * Identidade escura única da Dani (D184; substitui D127/D128). Os originais ficam em
 * MVF_REDESIGN_DANI/ (nunca editados; o teste os lê como fonte de verdade).
 */
const DIR = "MVF_REDESIGN_DANI";
const ORIGINAL_CSS = readFileSync(join(DIR, "design-escuro.css"), "utf8");
const SPEC = readFileSync(join(DIR, "PROMPT-PARA-O-CLAUDE-DO-DEV.md"), "utf8");
const PROTOTYPE = readFileSync(join(DIR, "prototipo-plano-mvf.html"), "utf8");
const GLOBALS = readFileSync("src/app/globals.css", "utf8");
const ALLOWED = daniColors(ORIGINAL_CSS);

function files(dir: string, out: string[] = []): string[] {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) files(p, out);
    else if (/\.(tsx|ts|css)$/.test(f) && !/\.test\.tsx?$/.test(f)) out.push(p);
  }
  return out;
}

/** Hex e rgb(a) literais de um texto (CSS ou classes Tailwind com `_`). */
function literalColors(s: string): string[] {
  const out: string[] = [];
  for (const m of s.matchAll(/#([0-9a-f]{6}|[0-9a-f]{3})\b(?![0-9a-f])/gi)) out.push(normHex(m[0]));
  for (const m of s.matchAll(/rgba?\(\s*(\d+)[\s,_]+(\d+)[\s,_]+(\d+)/gi)) out.push(`${m[1]},${m[2]},${m[3]}`);
  return out;
}

test("tokens da seção 1.1 com os valores EXATOS da especificação", () => {
  const sec = SPEC.slice(SPEC.indexOf("### 1.1 Cores"), SPEC.indexOf("### 1.2 Tipografia"));
  const spec = [...sec.matchAll(/\|\s*`(--[a-z0-9-]+)`\s*\|\s*`([^`]+)`/g)].map((m) => [m[1], m[2]] as const);
  assert.equal(spec.length, 14, "a tabela 1.1 tem 14 tokens");
  const root = GLOBALS.slice(GLOBALS.indexOf(":root {"), GLOBALS.indexOf("}", GLOBALS.indexOf(":root {")));
  for (const [name, value] of spec) {
    const m = root.match(new RegExp(`\\n\\s*${name}:\\s*([^;]+);`));
    assert.ok(m, `token ausente: ${name}`);
    const norm = (v: string) => v.replace(/\s+/g, "").replace(/0\./g, ".").toLowerCase();
    assert.equal(norm(m[1]), norm(value), name);
  }
});

test("só modo escuro: color-scheme dark, sem tema claro, sem prefers-color-scheme, sem alternador", () => {
  assert.match(GLOBALS, /color-scheme:\s*dark/);
  for (const f of files("src")) {
    const s = readFileSync(f, "utf8");
    assert.doesNotMatch(s, /prefers-color-scheme/, f);
    assert.doesNotMatch(s, /color-scheme:\s*light|colorScheme:\s*["']light/, f);
    assert.doesNotMatch(s, /data-theme|setTheme|tema-claro|modo claro|light mode/i, f);
  }
  assert.match(readFileSync("src/app/layout.tsx", "utf8"), /colorScheme:\s*"dark"/);
});

test("dani.css é exatamente o design-escuro.css original transformado (sem moldura do protótipo)", () => {
  assert.equal(readFileSync("src/app/dani.css", "utf8"), buildDaniCss(ORIGINAL_CSS), "rode npm run dani-css");
  const dani = readFileSync("src/app/dani.css", "utf8");
  for (const proto of [".stage", ".phone", ".statusbar", ".notes", "select.caso", ".ctrl"]) assert.ok(!dani.includes(proto), proto);
  assert.match(GLOBALS, /@import "\.\/dani\.css";/);
});

test("ícones: cópia literal do ICONS do protótipo", () => {
  const i = PROTOTYPE.indexOf("const ICONS={");
  const body = PROTOTYPE.slice(PROTOTYPE.indexOf("{", i), PROTOTYPE.indexOf("};", i) + 1);
  const original = new Function(`return ${body}`)() as Record<string, string>;
  assert.deepEqual({ ...DANI_ICONS }, original);
});

test("nenhuma cor fora do CSS original da Dani (tokens, globals, componentes)", () => {
  const offenders: string[] = [];
  for (const f of files("src")) {
    if (f.endsWith("dani-icons.ts")) continue;
    for (const c of literalColors(readFileSync(f, "utf8"))) if (!ALLOWED.has(c)) offenders.push(`${f}: ${c}`);
  }
  assert.deepEqual(offenders, []);
});

test("componentes usam tokens: sem branco/preto/cores do Tailwind soltos", () => {
  const offenders: string[] = [];
  for (const f of files("src")) {
    const s = readFileSync(f, "utf8");
    if (/\b(text|bg|ring|border|fill|stroke|from|to|via|outline|shadow|divide|decoration)-(white|black)\b/.test(s)) offenders.push(`${f}: white/black`);
    const tw = s.match(/\b(text|bg|ring|border|fill|stroke|from|to|via)-(red|green|emerald|amber|yellow|blue|zinc|slate|gray|neutral|stone|rose|pink|orange|lime|teal|cyan|sky|indigo|violet|purple|fuchsia)-\d{2,3}\b/);
    if (tw) offenders.push(`${f}: ${tw[0]}`);
  }
  assert.deepEqual(offenders, []);
});

test("tipografia: Plus Jakarta Sans 400–800, corpo 15 px / 1.45", () => {
  const layout = readFileSync("src/app/layout.tsx", "utf8");
  assert.match(layout, /Plus_Jakarta_Sans\(/);
  assert.match(layout, /weight: \["400", "500", "600", "700", "800"\]/);
  assert.doesNotMatch(layout, /\bInter\b/);
  assert.match(GLOBALS, /font-size: 15px;\s*line-height: 1\.45;/);
});

test("menu inferior da Dani: classes .tabs/.tab/.ico, sem o vidro antigo", () => {
  const nav = readFileSync("src/components/layout/bottom-nav.tsx", "utf8");
  for (const c of ['"dani ', 'className="tabs', 'className="tab"', 'className="ico"']) assert.ok(nav.includes(c), c);
  assert.doesNotMatch(nav + GLOBALS, /mvf-glass|--nav-glass/);
});

test("topo sem marca: o cabeçalho não renderiza logo nem nome do app", () => {
  const header = readFileSync("src/components/layout/app-header.tsx", "utf8");
  assert.doesNotMatch(header, /BrandMark|BRAND\.|appName|tagline/);
  assert.match(header, /NotificationsButton/);
  assert.doesNotMatch(readFileSync("src/components/layout/app-shell.tsx", "utf8"), /<BrandMark/);
});

test("PWA no fundo escuro do app (--bg), sem trocar id/escopo", () => {
  const pwa = readFileSync("src/config/pwa.ts", "utf8");
  assert.match(pwa, /PWA_THEME_COLOR = "#150a0e"/);
  assert.match(pwa, /PWA_BACKGROUND_COLOR = "#150a0e"/);
  assert.match(pwa, /id: "\/"/);
  assert.match(pwa, /scope: "\/"/);
});
