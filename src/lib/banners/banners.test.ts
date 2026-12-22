/** Banners do topo do Início e das Aulas (D199): regras puras, medidas da imagem e travas de segurança. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  applySlideInput,
  BANNER_SLOTS,
  brDate,
  checkBannerImage,
  emptySlide,
  imageInfo,
  moveSlide,
  parseConfig,
  safeBannerHref,
  visibleSlides,
  type BannerConfig,
  type SlideInput,
} from "./rules.ts";

const read = (p: string) => readFileSync(fileURLToPath(new URL(`../../../${p}`, import.meta.url)), "utf8");
const img = (n: number) => ({ key: `slides/${n}-desktop-0123456789abcdef.jpg`, width: 1800, height: 600 });
const input = (over: Partial<SlideInput> = {}): SlideInput => ({ active: true, placements: ["inicio", "aulas"], alt: "Live de quinta", clickable: false, link: "", startsOn: "", endsOn: "", ...over });

function configWith(slides: Partial<ReturnType<typeof emptySlide>>[]): BannerConfig {
  return parseConfig({ schema: 1, revision: 3, slides: Array.from({ length: BANNER_SLOTS }, (_, i) => ({ ...emptySlide(), ...(slides[i] ?? {}) })) });
}

test("sempre 4 posições; formato desconhecido ou quebrado vira tudo vazio (falha fechada)", () => {
  for (const raw of [null, "x", { schema: 2 }, { schema: 1, slides: "nada" }]) {
    const c = parseConfig(raw);
    assert.equal(c.slides.length, 4);
    assert.ok(c.slides.every((s) => !s.active && !s.desktop));
  }
  const c = parseConfig({ schema: 1, revision: 7, slides: [{ active: true, alt: "x" }, { active: true, desktop: img(2), alt: "  " }, { active: true, desktop: { key: "../x.jpg", width: 1, height: 1 }, alt: "y" }] });
  assert.equal(c.revision, 7);
  assert.equal(c.slides[0].active, false, "ligado sem imagem fica desligado");
  assert.equal(c.slides[1].active, false, "ligado sem descrição fica desligado");
  assert.equal(c.slides[2].desktop, null, "chave fora do padrão é recusada");
});

test("link do banner: só https ou caminho interno; nada de javascript:, http, //host ou espaço", () => {
  assert.equal(safeBannerHref("/aulas"), "/aulas");
  assert.equal(safeBannerHref(" /marketplace?x=1 "), "/marketplace?x=1");
  assert.equal(safeBannerHref("https://postiq.com.br/cadastro"), "https://postiq.com.br/cadastro");
  for (const bad of ["javascript:alert(1)", "http://site.com", "//evil.com", "/\\evil.com", "https://user:pw@site.com", "/a b", "data:text/html,x", "aulas", "https://localhost", ""])
    assert.equal(safeBannerHref(bad), null, bad);
  // Link inválido guardado no arquivo nunca vira clicável.
  const c = parseConfig({ schema: 1, slides: [{ ...emptySlide(), active: true, desktop: img(1), alt: "a", clickable: true, link: "javascript:x" }] });
  assert.equal(c.slides[0].clickable, false);
  assert.equal(c.slides[0].link, null);
});

test("salvar um slide: ligar exige imagem, descrição e lugar; clicável exige link válido; datas em ordem", () => {
  const blank = emptySlide();
  const r1 = applySlideInput(blank, input());
  assert.ok(!r1.ok && r1.errors.some((e) => /Envie a imagem/.test(e)));
  const withImg = { ...blank, desktop: img(1) };
  assert.ok(!applySlideInput(withImg, input({ alt: "" })).ok);
  assert.ok(!applySlideInput(withImg, input({ placements: [] })).ok);
  const r2 = applySlideInput(withImg, input({ clickable: true, link: "http://x.com" }));
  assert.ok(!r2.ok && r2.errors.some((e) => /Link inválido/.test(e)));
  assert.ok(!applySlideInput(withImg, input({ startsOn: "2026-12-20", endsOn: "2026-12-10" })).ok);
  const ok = applySlideInput(withImg, input({ clickable: true, link: "/lives", alt: "  Live   de quinta " }));
  assert.ok(ok.ok);
  assert.equal(ok.slide.alt, "Live de quinta");
  assert.equal(ok.slide.link, "/lives");
  // Desligado salva mesmo sem imagem (rascunho do slide).
  assert.ok(applySlideInput(blank, input({ active: false, alt: "" })).ok);
});

test("o que as alunas veem: só ligado + imagem + lugar + período, na ordem 1→4", () => {
  const c = configWith([
    { active: true, desktop: img(1), alt: "um", placements: ["inicio"] },
    { active: false, desktop: img(2), alt: "dois" },
    { active: true, desktop: img(3), alt: "três", clickable: true, link: "https://postiq.com.br/", startsOn: "2026-12-20", endsOn: "2026-12-31" },
    { active: true, desktop: img(4), alt: "quatro", placements: ["aulas"] },
  ]);
  assert.deepEqual(visibleSlides(c, "inicio", "2026-12-22").map((s) => s.position), [1, 3]);
  assert.deepEqual(visibleSlides(c, "aulas", "2026-12-22").map((s) => s.position), [3, 4]);
  assert.deepEqual(visibleSlides(c, "inicio", "2026-12-19").map((s) => s.position), [1], "antes do início");
  assert.deepEqual(visibleSlides(c, "inicio", "2027-01-01").map((s) => s.position), [1], "depois do fim");
  assert.equal(visibleSlides(c, "inicio", "2026-12-31")[1].href, "https://postiq.com.br/", "fim é inclusive");
  assert.equal(visibleSlides(c, "inicio", "2026-12-22")[0].href, null, "não clicável = sem link");
  assert.equal(brDate(new Date("2026-12-23T02:30:00Z")), "2026-12-22", "data de Brasília");
});

test("ordem: subir/descer troca dois slides e respeita os limites", () => {
  const c = configWith([{ alt: "a" }, { alt: "b" }]);
  assert.deepEqual(moveSlide(c, 0, 1)?.slides.slice(0, 2).map((s) => s.alt), ["b", "a"]);
  assert.equal(moveSlide(c, 0, -1), null);
  assert.equal(moveSlide(c, 3, 1), null);
});

function png(w: number, h: number) {
  const b = new Uint8Array(40);
  b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
  new DataView(b.buffer).setUint32(16, w);
  new DataView(b.buffer).setUint32(20, h);
  return b;
}
function jpeg(w: number, h: number) {
  // SOI, APP0 (16 bytes), SOF0 com altura/largura
  return new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0, 0xff, 0xc0, 0, 17, 8, h >> 8, h & 255, w >> 8, w & 255, 3, 0, 0, 0, 0, 0, 0]);
}
function webpX(w: number, h: number) {
  const b = new Uint8Array(40);
  b.set([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x58]);
  const W = w - 1, H = h - 1;
  b.set([W & 255, (W >> 8) & 255, (W >> 16) & 255, H & 255, (H >> 8) & 255, (H >> 16) & 255], 24);
  return b;
}

test("medidas lidas dos bytes (PNG, JPG, WebP); arquivo qualquer não passa", () => {
  assert.deepEqual(imageInfo(png(1800, 600)), { mime: "image/png", width: 1800, height: 600 });
  assert.deepEqual(imageInfo(jpeg(1800, 600)), { mime: "image/jpeg", width: 1800, height: 600 });
  assert.deepEqual(imageInfo(webpX(1200, 600)), { mime: "image/webp", width: 1200, height: 600 });
  assert.equal(imageInfo(new TextEncoder().encode("<svg xmlns='http://www.w3.org/2000/svg'></svg> ...........")), null);
});

test("medidas pedidas: 1800×600 (3:1) no computador, 1200×600 (2:1) no celular, até 3 MB", () => {
  const info = (w: number, h: number) => ({ mime: "image/jpeg" as const, width: w, height: h });
  assert.equal(checkBannerImage("desktop", 500_000, info(1800, 600)), null);
  assert.equal(checkBannerImage("desktop", 500_000, info(1500, 500)), null);
  assert.match(checkBannerImage("desktop", 500_000, info(1080, 1080)) ?? "", /1080 × 1080 px.*3:1.*1800 × 600/);
  assert.match(checkBannerImage("desktop", 500_000, info(900, 300)) ?? "", /pelo menos 1200 px/);
  assert.match(checkBannerImage("desktop", 4_000_000, info(1800, 600)) ?? "", /3 MB/);
  assert.equal(checkBannerImage("mobile", 300_000, info(1200, 600)), null);
  assert.match(checkBannerImage("mobile", 300_000, info(1800, 600)) ?? "", /2:1/);
  assert.match(checkBannerImage("desktop", 1, null) ?? "", /JPG, PNG ou WebP/);
});

test("segurança: toda Action exige admin (content:publish) e a revisão; service role só no servidor", () => {
  const actions = read("src/app/(gestao)/gestao/banners/actions.ts");
  assert.match(actions, /^"use server";/);
  assert.match(actions, /can\(mode\.roles, "content:publish"\)/);
  const exported = [...actions.matchAll(/export async function (\w+)/g)].map((m) => m[1]);
  assert.equal(exported.length, 5);
  for (const name of exported) {
    const body = actions.slice(actions.indexOf(`export async function ${name}`)).split("\nexport async function")[0];
    assert.match(body, /const actor = await bannerAdmin\(\);\s*if \(!actor\) return fail\("sem_permissao"\);/, name);
  }
  const server = read("src/lib/banners/server.ts");
  assert.match(server, /^import "server-only";/);
  assert.match(server, /seenRevision/);
  assert.doesNotMatch(server, /email/i, "auditoria nunca guarda e-mail");
  const page = read("src/app/(gestao)/gestao/banners/page.tsx");
  assert.match(page, /areaAccess\("content:publish"\)/);
  for (const f of ["src/components/banners/banner-editor.tsx", "src/components/banners/banner-carousel.tsx"]) {
    const src = read(f);
    assert.doesNotMatch(src, /banners\/server|supabase\/admin|SERVICE_ROLE|localStorage|sessionStorage/, f);
  }
});

test("carrossel acessível: pausa, reduzir movimento, slides fora de vista inertes, link externo em nova aba", () => {
  const c = read("src/components/banners/banner-carousel.tsx");
  assert.match(c, /prefers-reduced-motion/);
  assert.match(c, /Pausar a troca automática/);
  assert.match(c, /inert=\{many && i !== index\}/);
  assert.match(c, /target="_blank" rel="noopener noreferrer"/);
  assert.match(c, /document\.hidden/);
  const banner = read("src/components/banners/app-banner.tsx");
  assert.match(banner, /viewer\.kind !== "member"/, "só alunas com acesso; demo não tem banner");
  assert.match(read("src/app/(app)/inicio/page.tsx"), /<AppBanner placement="inicio"/);
  assert.match(read("src/app/(app)/aulas/page.tsx"), /<AppBanner placement="aulas"/);
});
