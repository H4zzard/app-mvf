/** Instalação (PWA, D181): manifesto, ícones oficiais, iPhone e convivência com o service worker. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { pwaManifest, PWA_ICONS } from "../../config/pwa.ts";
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

test("manifesto: nome e id estáveis, standalone, borgonha e off-white", () => {
  const m = pwaManifest();
  assert.equal(m.id, "/", "trocar o id = outro app no celular");
  assert.equal(m.scope, "/");
  assert.equal(m.start_url, "/inicio");
  assert.equal(m.name, BRAND.appName);
  assert.equal(m.short_name, BRAND.shortName);
  assert.equal(m.display, "standalone");
  assert.equal(m.theme_color, "#800020");
  assert.equal(m.background_color, "#FAF9F6");
  assert.equal(m.lang, "pt-BR");
});

test("ícones 192, 512 e Apple Touch existem, têm o tamanho declarado e vêm da logo oficial", () => {
  assert.equal(PWA_ICONS.source, BRAND.logoSrc, "fonte = logo oficial (nenhuma logo nova)");
  assert.ok(existsSync(root(`public${PWA_ICONS.source}`)));
  const m = pwaManifest();
  assert.deepEqual(m.icons.map((i) => i.sizes), ["192x192", "512x512"]);
  for (const i of m.icons) assert.deepEqual(pngSize(i.src), i.sizes.split("x").map(Number), i.src);
  assert.deepEqual(pngSize(PWA_ICONS.apple), [180, 180]);
});

test("iPhone: tela cheia, ícone Apple e barra de status sem cobrir o conteúdo; layout preservado", () => {
  const layout = read("src/app/layout.tsx");
  assert.match(layout, /appleWebApp: \{ capable: true, title: BRAND\.shortName, statusBarStyle: "default" \}/);
  assert.match(layout, /icons: \{ apple: \[\{ url: PWA_ICONS\.apple, sizes: "180x180"/);
  assert.match(layout, /viewportFit: "cover"/, "área segura continua disponível");
  assert.match(read("src/app/manifest.ts"), /pwaManifest\(\)/);
});

test("manifesto e ícones convivem com o SW, o Proxy e o login", async () => {
  // O SW não guarda manifesto nem ícones (só /_next/static); fora do Proxy (sem renovar sessão à toa).
  const sw = serviceWorkerScript("X", true);
  assert.match(sw, /indexOf\("\/_next\/static\/"\) === 0/);
  assert.doesNotMatch(sw, /manifest|\/pwa\//);
  assert.match(read("src/proxy.ts"), /manifest\\\\\.webmanifest\$/);
  // Início é rota privada: sem sessão o Proxy leva ao login e volta para lá (autenticação preservada).
  const { isPrivatePath, sanitizeReturnTo } = await import("../auth/return-to.ts");
  assert.equal(isPrivatePath("/inicio"), true);
  assert.equal(sanitizeReturnTo("/inicio"), "/inicio");
});
