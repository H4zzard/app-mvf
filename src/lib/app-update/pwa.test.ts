/** Instalação (PWA, D181): manifesto, ícones oficiais, iPhone e convivência com o service worker. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { pwaManifest, PWA_ICON_COLOR, PWA_ICONS } from "../../config/pwa.ts";
import { inflateSync } from "node:zlib";
import { BRAND } from "../../config/brand.ts";
import { serviceWorkerScript } from "./sw-script.ts";

const root = (p: string) => fileURLToPath(new URL(`../../../${p}`, import.meta.url));
const read = (p: string) => readFileSync(root(p), "utf8");
/** Largura e altura de um PNG (cabeçalho IHDR). */
const pngSize = (p: string) => {
  const b = readFileSync(root(`public${p}`));
  assert.equal(b.toString("ascii", 1, 4), "PNG", p);
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
};

/** Cor única da moldura de 2 px de um PNG RGB/RGBA (decodifica os filtros); "misturada" se houver outra cor ou alfa < 255. */
const edgeColor = (p: string) => {
  const b = readFileSync(root(`public${p}`));
  const w = b.readUInt32BE(16), h = b.readUInt32BE(20), type = b[25];
  const bpp = type === 6 ? 4 : type === 2 ? 3 : 0;
  assert.ok(bpp, `${p}: PNG RGB/RGBA`);
  const chunks: Buffer[] = [];
  for (let i = 8; i < b.length; ) {
    const len = b.readUInt32BE(i), kind = b.toString("ascii", i + 4, i + 8);
    if (kind === "IDAT") chunks.push(b.subarray(i + 8, i + 8 + len));
    i += 12 + len;
  }
  const raw = inflateSync(Buffer.concat(chunks));
  const rows: Buffer[] = [];
  let prev = Buffer.alloc(w * bpp);
  for (let y = 0, k = 0; y < h; y++) {
    const f = raw[k++], line = Buffer.from(raw.subarray(k, k + w * bpp));
    k += w * bpp;
    for (let x = 0; x < line.length; x++) {
      const a = x >= bpp ? line[x - bpp] : 0, up = prev[x], c = x >= bpp ? prev[x - bpp] : 0;
      const pr = a + up - c, pa = Math.abs(pr - a), pb = Math.abs(pr - up), pc = Math.abs(pr - c);
      line[x] = (line[x] + [0, a, up, (a + up) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? up : c][f]) & 255;
    }
    rows.push(line);
    prev = line;
  }
  const seen = new Set<string>();
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (x > 1 && y > 1 && x < w - 2 && y < h - 2) continue;
      const px = rows[y].subarray(x * bpp, x * bpp + bpp);
      if (bpp === 4 && px[3] !== 255) return "transparente";
      seen.add(`#${[px[0], px[1], px[2]].map((v) => v.toString(16).padStart(2, "0")).join("")}`);
    }
  return seen.size === 1 ? [...seen][0] : "misturada";
};

test("manifesto: nome e id estáveis, standalone, borgonha e off-white", () => {
  const m = pwaManifest();
  assert.equal(m.id, "/", "trocar o id = outro app no celular");
  assert.equal(m.scope, "/");
  assert.equal(m.start_url, "/inicio");
  assert.equal(m.name, BRAND.appName);
  assert.equal(m.short_name, BRAND.shortName);
  assert.equal(m.display, "standalone");
  assert.equal(m.theme_color, "#150a0e");
  assert.equal(m.background_color, "#150a0e");
  assert.equal(m.lang, "pt-BR");
});

test("ícones 192, 512 e Apple Touch: monograma MVF (D197), tamanho declarado, nunca a logo da NUMI", () => {
  assert.equal(PWA_ICONS.source, "monograma MVF");
  const m = pwaManifest();
  assert.deepEqual(m.icons.map((i) => `${i.sizes}:${i.purpose}`), ["192x192:any", "512x512:any", "192x192:maskable", "512x512:maskable"]);
  for (const i of m.icons) assert.deepEqual(pngSize(i.src), i.sizes.split("x").map(Number), i.src);
  assert.deepEqual(pngSize(PWA_ICONS.apple), [180, 180]);
  for (const src of [PWA_ICONS.icon192, PWA_ICONS.icon512, PWA_ICONS.apple]) {
    assert.doesNotMatch(src, /numi/i);
    assert.equal(edgeColor(src), PWA_ICON_COLOR, `${src}: borda inteira no vinho, opaca (sem rebarba branca)`);
  }
  assert.equal(PWA_ICON_COLOR, /--brand:\s*(#[0-9a-f]{6})/i.exec(read("src/app/globals.css"))![1], "mesmo vinho do app");
  assert.doesNotMatch(read("src/config/pwa.ts") + read("src/app/layout.tsx") + read("src/app/manifest.ts"), /logo-numi|BRAND\.logoSrc/);
});

test("iPhone: tela cheia, ícone Apple e barra de status sem cobrir o conteúdo; layout preservado", () => {
  const layout = read("src/app/layout.tsx");
  assert.match(layout, /appleWebApp: \{ capable: true, title: BRAND\.shortName, statusBarStyle: "black" \}/);
  assert.match(layout, /icons: \{ apple: \[\{ url: PWA_ICONS\.apple, sizes: "180x180"/);
  assert.match(layout, /viewportFit: "cover"/, "área segura continua disponível");
  assert.match(read("src/app/manifest.ts"), /pwaManifest\(\)/);
});

test("manifesto e ícones convivem com o SW, o Proxy e o login", async () => {
  // O SW não guarda manifesto nem ícones (só /_next/static); fora do Proxy (sem renovar sessão à toa).
  const sw = serviceWorkerScript("X", true);
  assert.match(sw, /indexOf\("\/_next\/static\/"\) === 0/);
  // Os ícones aparecem só como ícone/selo da notificação push (D206): exibidos, nunca guardados no cache.
  const withoutPushIcons = sw.replace(/^\s*(icon|badge): "\/pwa\/mvf-(icon-192|badge-96)\.png",$/gm, "");
  assert.doesNotMatch(withoutPushIcons, /manifest|\/pwa\//);
  assert.match(read("src/proxy.ts"), /manifest\\\\\.webmanifest\$/);
  // Início é rota privada: sem sessão o Proxy leva ao login e volta para lá (autenticação preservada).
  const { isPrivatePath, sanitizeReturnTo } = await import("../auth/return-to.ts");
  assert.equal(isPrivatePath("/inicio"), true);
  assert.equal(sanitizeReturnTo("/inicio"), "/inicio");
});
