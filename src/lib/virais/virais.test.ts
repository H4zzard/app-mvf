import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { faststart, playbackCompatibility, probeMp4 } from "./mp4.ts";
import { durationLabel, formatBrl, formatDuration, formatGmvCompact, formatGmvFull, parseGmvInput } from "./format.ts";
import { MAX_VIDEO_BYTES, decidePlayback, isSafeKey, isVisibleTo, localMirrorKey, signedUrlTtlSec } from "./media.ts";
import { parseViral, parseViralsFile, viralGaps } from "./schema.ts";
import { DEFAULT_VIRAL_QUERY, filterViralCards, viralFilterOptions } from "./filters.ts";
import { studioPathFor, viralStudioSeed } from "./studio-seed.ts";
import { parsePriceInput, previewViralImport, rowsFromCsv, rowsFromJson, type ImportFacts } from "./import.ts";
import { createViralCatalog, toViralCard, viralCatalog, viralsFile } from "./index.ts";
import type { ViralCard, ViralVideo } from "./types.ts";

/* ------------------------------ dados fictícios ------------------------------ */

const SHA = (n: number) => n.toString(16).padStart(64, "0");
function video(over: Partial<ViralVideo> & { id: string }): ViralVideo {
  return {
    title: `Teste ${over.id}`,
    status: "publicado",
    order: 1,
    addedAt: "2026-01-10",
    video: { provider: "supabase", bucket: "videos-virais", key: `videos/${over.id}.mp4`, bytes: 1000, sha256: SHA(over.id.length + over.id.charCodeAt(over.id.length - 1)), width: 576, height: 1024, durationSec: 30 },
    thumbnail: { provider: "local", bucket: null, key: `virais/thumbs/${over.id}.webp`, origin: "fornecida" },
    gmv: { amountCents: 100_000_00, currency: "BRL", approximate: false, referenceDate: "2026-01-01", source: "Painel fictício" },
    caption: null,
    category: null,
    product: null,
    script: null,
    format: null,
    rights: { authorized: true, credit: null, note: null },
    ...over,
  };
}
const card = (v: ViralVideo): ViralCard => toViralCard(v, { thumbnail: null, productImage: null });

/* ------------------------------------ MP4 ------------------------------------ */

const u32 = (n: number) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const box = (type: string, ...children: number[][]): number[] => {
  const body = children.flat();
  return [...u32(body.length + 8), ...[...type].map((c) => c.charCodeAt(0)), ...body];
};
const full = (v = 0) => [v, 0, 0, 0];
function fakeMp4(moovFirst: boolean) {
  const mdat = box("mdat", [1, 2, 3, 4, 5, 6, 7, 8]);
  const ftyp = box("ftyp", [..."isom"].map((c) => c.charCodeAt(0)), u32(512));
  const mdatPayloadOffset = (moovFirst: boolean, moovSize: number) => ftyp.length + (moovFirst ? moovSize : 0) + 8;
  const build = (stcoOffset: number) => {
    const mvhd = box("mvhd", full(), u32(0), u32(0), u32(1000), u32(45_500), new Array(80).fill(0));
    const tkhd = box("tkhd", full(), new Array(72).fill(0), u32(576 * 65536), u32(1024 * 65536));
    const vhdlr = box("hdlr", full(), u32(0), [..."vide"].map((c) => c.charCodeAt(0)), new Array(12).fill(0), [0]);
    const avcC = box("avcC", [1, 100, 0, 31]);
    const avc1 = box("avc1", new Array(78).fill(0), avcC);
    const stsd = box("stsd", full(), u32(1), avc1);
    const stco = box("stco", full(), u32(1), u32(stcoOffset));
    const vtrak = box("trak", tkhd, box("mdia", vhdlr, box("minf", box("stbl", stsd, stco))));
    const shdlr = box("hdlr", full(), u32(0), [..."soun"].map((c) => c.charCodeAt(0)), new Array(12).fill(0), [0]);
    const mp4a = box("mp4a", new Array(28).fill(0));
    const atrak = box("trak", box("tkhd", full(), new Array(80).fill(0)), box("mdia", shdlr, box("minf", box("stbl", box("stsd", full(), u32(1), mp4a)))));
    return box("moov", mvhd, vtrak, atrak);
  };
  const size = build(0).length;
  const moov = build(mdatPayloadOffset(moovFirst, size));
  return { bytes: new Uint8Array(moovFirst ? [...ftyp, ...moov, ...mdat] : [...ftyp, ...mdat, ...moov]), payloadAt: mdatPayloadOffset(moovFirst, size) };
}
const stcoValue = (b: Uint8Array) => {
  const i = Buffer.from(b).indexOf("stco");
  return new DataView(b.buffer, b.byteOffset).getUint32(i + 12);
};

describe("MP4 (sem FFmpeg)", () => {
  test("mede duração, resolução, codecs e fast start", () => {
    const info = probeMp4(fakeMp4(true).bytes);
    assert.equal(info.durationSec, 45.5);
    assert.deepEqual([info.width, info.height, info.videoCodec, info.h264Profile, info.audioCodec, info.fastStart], [576, 1024, "avc1", 100, "mp4a", true]);
    assert.deepEqual(playbackCompatibility(info), { ok: true, issues: [] });
  });

  test("sem fast start: aponta o problema e faststart() corrige os offsets sem recomprimir", () => {
    const { bytes } = fakeMp4(false);
    const before = probeMp4(bytes);
    assert.equal(before.fastStart, false);
    assert.ok(playbackCompatibility(before).issues.some((i) => /fast start/.test(i)));
    const fixed = faststart(bytes);
    assert.equal(fixed.length, bytes.length);
    assert.deepEqual(probeMp4(fixed).topLevel, ["ftyp", "moov", "mdat"]);
    // O offset aponta para os MESMOS bytes de mídia depois de mover o índice.
    const at = stcoValue(fixed);
    assert.deepEqual([...fixed.subarray(at, at + 8)], [1, 2, 3, 4, 5, 6, 7, 8]);
    assert.equal(faststart(fixed), fixed, "já em fast start: devolve o mesmo arquivo");
  });

  test("arquivo que não é MP4 é recusado", () => {
    assert.throws(() => probeMp4(new Uint8Array([0, 0, 0, 8, 102, 114, 101, 101])), /moov/);
  });
});

/* ---------------------------------- formatação ---------------------------------- */

describe("GMV e formatação monetária (pt-BR)", () => {
  test("compacto para os cards, sem arredondar para cima", () => {
    assert.equal(formatGmvCompact(228_000_00), "R$ 228 mil");
    assert.equal(formatGmvCompact(228_999_00), "R$ 228 mil");
    assert.equal(formatGmvCompact(12_560_00), "R$ 12,5 mil");
    assert.equal(formatGmvCompact(1_250_000_00), "R$ 1,2 mi");
    assert.equal(formatGmvCompact(950_00), "R$ 950");
  });
  test("valor completo nos detalhes; arredondado vira “cerca de”", () => {
    assert.equal(formatBrl(228_000_00), "R$ 228.000,00");
    assert.equal(formatBrl(13_80), "R$ 13,80");
    assert.equal(formatGmvFull(534_000_00, true), "cerca de R$ 534.000,00");
    assert.equal(formatGmvFull(534_123_45, false), "R$ 534.123,45");
  });
  test("lê o GMV como a equipe escreve", () => {
    assert.deepEqual(parseGmvInput("R$228mil"), { amountCents: 228_000_00, approximate: true });
    assert.deepEqual(parseGmvInput("R$ 534 mil"), { amountCents: 534_000_00, approximate: true });
    assert.deepEqual(parseGmvInput("1,2 mi"), { amountCents: 1_200_000_00, approximate: true });
    assert.deepEqual(parseGmvInput("228.000,50"), { amountCents: 228_000_50, approximate: false });
    for (const bad of ["", "abc", "-5", "0", "R$", "12,345", "mil"]) assert.equal(parseGmvInput(bad), null, bad);
  });
  test("preço e duração", () => {
    assert.equal(parsePriceInput("R$ 13,80"), 1380);
    assert.equal(parsePriceInput("99.99"), 9999);
    assert.equal(parsePriceInput("grátis"), null);
    assert.equal(formatDuration(45.634), "0:46");
    assert.equal(formatDuration(68.2), "1:08");
    assert.equal(durationLabel(68.2), "1 minuto e 8 segundos");
  });
});

/* ------------------------------------ catálogo ------------------------------------ */

describe("catálogo: validação dos metadados", () => {
  test("registro válido passa; publicado exige autorização, miniatura e origem/data do GMV", () => {
    assert.deepEqual(parseViral(video({ id: "viral-100" })).errors, []);
    const noRights = parseViral({ ...video({ id: "viral-101" }), rights: { authorized: false, credit: null, note: null } });
    assert.ok(noRights.errors.some((e) => /autorização de uso/.test(e)));
    const noThumb = parseViral({ ...video({ id: "viral-102" }), thumbnail: null });
    assert.ok(noThumb.errors.some((e) => /miniatura/.test(e)));
    const noSource = parseViral({ ...video({ id: "viral-103" }), gmv: { amountCents: 100, currency: "BRL", approximate: true, referenceDate: null, source: null } });
    assert.ok(noSource.errors.some((e) => /origem/.test(e)));
    // Rascunho pode ficar incompleto.
    assert.deepEqual(parseViral({ ...video({ id: "viral-104" }), status: "rascunho", thumbnail: null, rights: { authorized: false, credit: null, note: null } }).errors, []);
  });

  test("GMV inválido, preço sem data e campos obrigatórios", () => {
    const e = (o: object) => parseViral({ ...video({ id: "viral-110" }), ...o }).errors.join(" | ");
    assert.match(e({ gmv: { amountCents: 12.5, currency: "BRL", approximate: false, referenceDate: "2026-01-01", source: "x" } }), /centavos/);
    assert.match(e({ gmv: { amountCents: -1, currency: "BRL", approximate: false, referenceDate: "2026-01-01", source: "x" } }), /centavos/);
    assert.match(e({ gmv: { amountCents: 100, currency: "USD", approximate: false, referenceDate: "2026-01-01", source: "x" } }), /BRL/);
    assert.match(e({ product: { name: "Produto X", image: null, priceCents: 1000, priceVerifiedAt: null, marketplaceId: null } }), /data de conferência/);
    assert.match(e({ title: "" }), /título/);
    assert.match(e({ status: "ao-vivo" }), /status/);
    assert.match(e({ addedAt: "2026-02-30" }), /addedAt/);
  });

  test("sem dados do criador: nome, arroba, perfil e links são recusados", () => {
    const e = (o: object) => parseViral({ ...video({ id: "viral-120" }), ...o }).errors.join(" | ");
    assert.match(e({ creatorName: "Fulana" }), /criador/);
    assert.match(e({ arroba: "@fulana" }), /criador/);
    assert.match(e({ profileUrl: "x" }), /criador/);
    assert.match(e({ caption: "Comprei com a @fulana" }), /arroba/);
    assert.match(e({ caption: "veja em https://www.tiktok.com/@x" }), /link/);
  });

  test("chaves de arquivo: só caminhos relativos seguros, MP4 até 50 MB, sem URL", () => {
    for (const ok of ["videos/viral-001.mp4", "thumbnails/viral-001.webp"]) assert.ok(isSafeKey(ok), ok);
    for (const bad of ["../segredo.mp4", "/videos/x.mp4", "https://x.supabase.co/x.mp4", "videos//x.mp4", "Videos/X.MP4", "videos/a b.mp4"]) assert.ok(!isSafeKey(bad), bad);
    const e = (v: object) => parseViral({ ...video({ id: "viral-130" }), video: { ...video({ id: "viral-130" }).video, ...v } }).errors.join(" | ");
    assert.match(e({ key: "videos/x.mov" }), /\.mp4/);
    assert.match(e({ key: "../x.mp4" }), /chave/);
    assert.match(e({ bytes: MAX_VIDEO_BYTES + 1 }), /50 MB/);
    assert.match(e({ bucket: null }), /bucket/);
    assert.match(e({ signedUrl: "https://..." }), /desconhecido/);
  });

  test("arquivo: IDs, arquivos e conteúdos duplicados; produto do Marketplace só se for oficial", () => {
    const a = video({ id: "viral-140" });
    const b = { ...video({ id: "viral-140" }), order: 2 };
    assert.ok(parseViralsFile({ schemaVersion: 1, updatedAt: "2026-01-01", videos: [a, b] }).errors.some((x) => /id repetido/.test(x)));
    const c = { ...video({ id: "viral-141" }), video: { ...a.video } };
    const errs = parseViralsFile({ schemaVersion: 1, updatedAt: "2026-01-01", videos: [a, c] }).errors.join(" | ");
    assert.match(errs, /arquivo de vídeo repetido/);
    assert.match(errs, /mesmo arquivo com dois IDs/);
    const linked = { ...video({ id: "viral-142" }), product: { name: "X", image: null, priceCents: null, priceVerifiedAt: null, marketplaceId: "p-inexistente" } };
    assert.ok(parseViralsFile({ schemaVersion: 1, updatedAt: "2026-01-01", videos: [linked] }, { isOfficialProduct: () => false }).errors.some((x) => /OFICIAL/.test(x)));
  });

  test("pendências listadas para a equipe", () => {
    assert.deepEqual(viralGaps({ ...video({ id: "viral-150" }), caption: null, category: null, product: null }), ["legenda", "categoria", "produto"]);
  });
});

describe("catálogo oficial (src/content/virais-oficiais.json)", () => {
  test("válido, só dados informados, sem URL e sem criador", () => {
    const raw = readFileSync("src/content/virais-oficiais.json", "utf8");
    assert.ok(viralsFile.videos.length >= 1);
    assert.doesNotMatch(raw, /https?:\/\//, "catálogo nunca guarda URL (nem assinada)");
    assert.doesNotMatch(raw, /"(creator|criador|handle|arroba|username|profile)/i);
    assert.doesNotMatch(raw, /token=|X-Amz|signature/i);
    for (const v of viralsFile.videos) {
      if (v.thumbnail?.provider === "local") assert.ok(existsSync(join("public", v.thumbnail.key)), `miniatura ausente: ${v.thumbnail.key}`);
      // Nada de visualização, ranking ou comissão inventados: o contrato nem tem esses campos.
      assert.ok(!("views" in v) && !("ranking" in v) && !("commission" in v));
    }
  });

  test("os 9 vídeos iniciais: GMV dos últimos 30 dias informado pela equipe, publicados com autorização", () => {
    const expected: Record<string, number> = { "viral-001": 228, "viral-002": 534, "viral-003": 222, "viral-004": 176, "viral-005": 163, "viral-006": 197, "viral-007": 161, "viral-008": 145, "viral-009": 147 };
    for (const [id, mil] of Object.entries(expected)) {
      const v = viralCatalog.get(id);
      assert.ok(v, id);
      assert.equal(v.gmv?.amountCents, mil * 1000 * 100, id);
      assert.equal(v.gmv?.approximate, true);
      assert.match(v.gmv?.source ?? "", /últimos 30 dias/);
      assert.equal(v.gmv?.referenceDate, "2026-12-04");
      assert.equal(v.status, "publicado");
      assert.equal(v.rights.authorized, true);
      assert.ok(v.video.bytes <= MAX_VIDEO_BYTES);
    }
    assert.equal(viralCatalog.get("viral-002")?.product?.priceCents, 2498);
    assert.equal(viralCatalog.get("viral-002")?.product?.marketplaceId, null, "produto externo não vira cadastro do Marketplace");
  });

  test("miniaturas: WebP real, abaixo de 100 KB, uma por vídeo", () => {
    const files = readdirSync("public/virais/thumbs");
    for (const v of viralsFile.videos) {
      const key = v.thumbnail?.key ?? "";
      const bytes = readFileSync(join("public", key));
      assert.equal(bytes.subarray(0, 4).toString(), "RIFF");
      assert.equal(bytes.subarray(8, 12).toString(), "WEBP");
      assert.ok(bytes.length < 100 * 1024, `${key}: ${bytes.length} B`);
      assert.ok(["fornecida", "quadro-do-video"].includes(v.thumbnail?.origin ?? ""));
    }
    assert.equal(files.filter((f) => f.endsWith(".webp")).length, viralsFile.videos.length);
  });
});

/* -------------------------------- filtros e ordem -------------------------------- */

describe("filtros, ordenação e salvos", () => {
  const cards = [
    card(video({ id: "viral-201", order: 1, addedAt: "2026-01-01", gmv: { amountCents: 500, currency: "BRL", approximate: false, referenceDate: "2026-01-01", source: "x" }, category: "Beleza" })),
    card(video({ id: "viral-202", order: 2, addedAt: "2026-02-01", gmv: null, category: "Casa" })),
    card(video({ id: "viral-203", order: 3, addedAt: "2026-02-01", gmv: { amountCents: 900, currency: "BRL", approximate: false, referenceDate: "2026-01-01", source: "x" }, category: "Beleza", product: { name: "Pote", image: null, priceCents: null, priceVerifiedAt: null, marketplaceId: null } })),
  ];

  test("mais recentes: data de entrada; empate pela ordem", () => {
    assert.deepEqual(filterViralCards([...cards], DEFAULT_VIRAL_QUERY, []).map((c) => c.id), ["viral-202", "viral-203", "viral-201"]);
  });
  test("GMV: maior e menor; sem GMV sempre no fim (nunca vira zero)", () => {
    assert.deepEqual(filterViralCards([...cards], { ...DEFAULT_VIRAL_QUERY, sort: "gmv_desc" }, []).map((c) => c.id), ["viral-203", "viral-201", "viral-202"]);
    assert.deepEqual(filterViralCards([...cards], { ...DEFAULT_VIRAL_QUERY, sort: "gmv_asc" }, []).map((c) => c.id), ["viral-201", "viral-203", "viral-202"]);
  });
  test("categoria, produto e salvos (sem duplicar)", () => {
    assert.deepEqual(filterViralCards([...cards], { ...DEFAULT_VIRAL_QUERY, category: "Beleza" }, []).map((c) => c.id).sort(), ["viral-201", "viral-203"]);
    assert.deepEqual(filterViralCards([...cards], { ...DEFAULT_VIRAL_QUERY, product: "Pote" }, []).map((c) => c.id), ["viral-203"]);
    assert.deepEqual(filterViralCards([...cards], { ...DEFAULT_VIRAL_QUERY, onlySaved: true }, ["viral-201", "viral-201"]).map((c) => c.id), ["viral-201"]);
  });
  test("filtro só aparece quando há dado real que o torne útil", () => {
    const o = viralFilterOptions(cards);
    assert.deepEqual(o.categories, ["Beleza", "Casa"]);
    assert.deepEqual(o.products, [], "um único produto: filtro inútil não aparece");
    assert.deepEqual(viralFilterOptions([cards[1]]).sorts, ["recentes"], "sem GMV suficiente: sem ordenação por GMV");
    const official = viralFilterOptions(viralCatalog.all().map(card));
    assert.deepEqual(official.categories, [], "categorias ainda não informadas: sem filtro de nicho");
    assert.equal(official.products.length, 15);
  });
  test("favoritos da demo: alternar não duplica", async () => {
    const { demoReducer, initialDemoState } = await import("../demo/store.ts");
    let s = initialDemoState();
    s = demoReducer(s, { type: "favorite/toggle", kind: "virals", id: "viral-001" });
    s = demoReducer(s, { type: "favorite/toggle", kind: "virals", id: "viral-002" });
    s = demoReducer(s, { type: "favorite/toggle", kind: "virals", id: "viral-001" });
    assert.deepEqual(s.favorites.virals, ["viral-002"]);
  });
});

/* ------------------------------ permissões e URL ------------------------------ */

describe("reprodução: permissões e URL temporária", () => {
  const pub = video({ id: "viral-301" });
  const draft = { ...video({ id: "viral-302" }), status: "rascunho" as const };
  const archived = { ...video({ id: "viral-303" }), status: "arquivado" as const };
  const catalog = createViralCatalog([pub, draft, archived]);
  const decide = (viewer: Parameters<typeof decidePlayback>[0]["viewer"], id: unknown, storageReady = true) => decidePlayback({ viewer, id, find: catalog.get, storageReady });

  test("aluna com acesso: URL assinada do caminho DO CATÁLOGO, com prazo curto", () => {
    const d = decide("member", "viral-301");
    assert.equal(d.kind, "sign");
    if (d.kind === "sign") {
      assert.deepEqual([d.bucket, d.key], ["videos-virais", "videos/viral-301.mp4"]);
      assert.ok(d.ttlSec >= 900 && d.ttlSec <= 3600);
    }
  });
  test("sem sessão, sem matrícula ativa, rascunho e arquivado: negado (falha fechado)", () => {
    assert.deepEqual(decide("anonymous", "viral-301"), { kind: "deny", code: "unauthenticated" });
    assert.deepEqual(decide("unconfigured", "viral-301"), { kind: "deny", code: "unauthenticated" });
    assert.deepEqual(decide("denied", "viral-301"), { kind: "deny", code: "forbidden" });
    assert.deepEqual(decide("member", "viral-302"), { kind: "deny", code: "not_found" });
    assert.deepEqual(decide("member", "viral-303"), { kind: "deny", code: "not_found" });
    assert.deepEqual(decide("member", "viral-999"), { kind: "deny", code: "not_found" });
  });
  test("caminho arbitrário vindo do navegador nunca é aceito", () => {
    for (const evil of ["videos/viral-301.mp4", "../../etc/passwd", { key: "x" }, null, 42, "VIRAL-301"]) assert.deepEqual(decide("member", evil), { kind: "deny", code: "invalid" });
  });
  test("Storage sem chave de servidor ou provedor ainda não implementado (R2): indisponível, nunca finge", () => {
    assert.deepEqual(decide("member", "viral-301", false), { kind: "deny", code: "unavailable" });
    const r2 = createViralCatalog([{ ...pub, video: { ...pub.video, provider: "r2" } }]);
    assert.deepEqual(decidePlayback({ viewer: "member", id: "viral-301", find: r2.get, storageReady: true }), { kind: "deny", code: "unavailable" });
  });
  test("demo local: nunca chama o Storage; usa a cópia local (fora do Git)", () => {
    assert.deepEqual(decide("demo", "viral-302"), { kind: "local", url: `/${localMirrorKey(draft.video)}` });
    assert.equal(decide("demo", "viral-303").kind, "deny");
    assert.match(readFileSync(".gitignore", "utf8"), /\/public\/media-local\//);
  });
  test("prazo da URL acompanha a duração (15 min a 1 h)", () => {
    assert.equal(signedUrlTtlSec(12), 900);
    assert.equal(signedUrlTtlSec(200), 2000);
    assert.equal(signedUrlTtlSec(5000), 3600);
  });
  test("visibilidade: alunas só publicados", () => {
    assert.ok(isVisibleTo(pub, "member") && !isVisibleTo(draft, "member") && isVisibleTo(draft, "demo") && !isVisibleTo(pub, "anonymous"));
    assert.equal(viralCatalog.visibleTo("member").every((v) => v.status === "publicado"), true);
  });
});

/* --------------------------------- importação --------------------------------- */

describe("importação em lote (prévia)", () => {
  const facts = (over: Partial<ImportFacts> = {}): ImportFacts => ({
    videos: {
      "a.mp4": { bytes: 2000, sha256: SHA(1), width: 576, height: 1024, durationSec: 20, compatible: true, issues: [] },
      "b.mp4": { bytes: 2000, sha256: SHA(1), width: 576, height: 1024, durationSec: 20, compatible: true, issues: [] },
      "grande.mp4": { bytes: MAX_VIDEO_BYTES + 1, sha256: SHA(3), width: 576, height: 1024, durationSec: 20, compatible: false, issues: ["passa de 50 MB"] },
      "mov.mp4": { bytes: 2000, sha256: SHA(4), width: 576, height: 1024, durationSec: 20, compatible: false, issues: ["vídeo hvc1 (esperado H.264/avc1)"] },
    },
    thumbnails: { "viral-401": "virais/thumbs/viral-401.webp" },
    productImages: {},
    today: "2026-12-04",
    ...over,
  });

  test("CSV associa cada informação ao vídeo certo e gera rascunho", () => {
    const { rows, errors } = rowsFromCsv("id,arquivo,gmv,produto,produto_preco,legenda,categoria\nviral-401,a.mp4,R$ 12 mil,Pote fictício,\"R$ 9,90\",Legenda de teste,Casa\n");
    assert.deepEqual(errors, []);
    const p = previewViralImport(rows, [], facts());
    assert.deepEqual(p.errors, []);
    const v = p.videos[0];
    assert.deepEqual([v.id, v.status, v.video.key, v.gmv?.amountCents, v.product?.name, v.product?.priceCents, v.caption, v.category, v.thumbnail?.key], ["viral-401", "rascunho", "videos/viral-401.mp4", 12_000_00, "Pote fictício", 990, "Legenda de teste", "Casa", "virais/thumbs/viral-401.webp"]);
    assert.equal(p.changes[0].action, "novo");
  });

  test("valida duplicados, arquivos ausentes, GMV, formato, tamanho, status e obrigatórios", () => {
    const rows = rowsFromJson([
      { id: "viral-410", arquivo: "a.mp4" },
      { id: "viral-411", arquivo: "b.mp4" }, // mesmo conteúdo de a.mp4
      { id: "viral-410", arquivo: "a.mp4" }, // id repetido
      { id: "viral-412", arquivo: "sumiu.mp4" },
      { id: "viral-413", arquivo: "grande.mp4" },
      { id: "viral-414", arquivo: "mov.mp4" },
      { id: "viral-415", arquivo: "a.mp4", gmv: "muito" },
      { id: "viral-416", arquivo: "a.mp4", status: "no-ar" },
      { id: "viral-417" },
    ]).rows;
    const errs = previewViralImport(rows, [], facts()).errors.join(" | ");
    for (const re of [/mesmo arquivo/, /repetido/, /não encontrado: sumiu/, /50 MB/, /incompatível/, /GMV inválido/, /status/, /precisa da coluna arquivo/]) assert.match(errs, re);
  });

  test("publicar pela planilha exige autorização e origem/data do GMV", () => {
    const rows = rowsFromJson([{ id: "viral-420", arquivo: "a.mp4", gmv: "R$ 10 mil", status: "publicado" }]).rows;
    assert.match(previewViralImport(rows, [], facts()).errors.join(" | "), /autorização de uso/);
    const ok = rowsFromJson([{ id: "viral-420", arquivo: "a.mp4", gmv: "R$ 10 mil", gmv_origem: "Painel fictício", gmv_data: "2026-12-01", status: "publicado", autorizado: "sim" }]).rows;
    assert.deepEqual(previewViralImport(ok, [], facts({ thumbnails: { "viral-420": "virais/thumbs/viral-420.webp" } })).errors, []);
  });

  test("atualiza só o que veio preenchido; “-” apaga; colunas de criador recusadas", () => {
    const existing = [video({ id: "viral-430", caption: "Antiga", category: "Casa" })];
    const p = previewViralImport(rowsFromJson([{ id: "viral-430", legenda: "Nova", categoria: "-" }]).rows, existing, facts());
    assert.deepEqual([p.videos[0].caption, p.videos[0].category, p.videos[0].video.key], ["Nova", null, "videos/viral-430.mp4"]);
    assert.match(rowsFromCsv("id,arroba_criador\nviral-1,@x\n").errors.join(), /criador/);
  });
});

/* --------------------------------- Estúdio --------------------------------- */

describe("Modelar vídeo → Estúdio IA", () => {
  test("leva só o que está cadastrado; produto externo só pelo nome; nunca o preço", () => {
    const c = card(video({ id: "viral-501", caption: "Legenda", script: { kind: "roteiro", text: "Fala validada.", authorized: true }, product: { name: "Pote fictício", image: null, priceCents: 990, priceVerifiedAt: "2026-12-01", marketplaceId: null } }));
    const seed = viralStudioSeed(c);
    assert.equal(seed.target, "roteiros");
    assert.equal(studioPathFor(seed.target), "/estudio-ia/roteiros");
    assert.equal(seed.productName, "Pote fictício");
    assert.deepEqual(seed.viral, { id: "viral-501", title: c.title, caption: "Legenda", script: { kind: "roteiro", text: "Fala validada." }, productName: "Pote fictício", externalProduct: true });
    assert.doesNotMatch(JSON.stringify(seed), /9,90|990|R\$/);
  });
  test("formato avatar abre o Animador; a semente é aceita pelo redutor do Estúdio", async () => {
    const { demoReducer, initialDemoState } = await import("../demo/store.ts");
    const seed = viralStudioSeed(card(video({ id: "viral-502", format: "avatar_ia" })));
    assert.equal(seed.target, "animar");
    assert.equal(demoReducer(initialDemoState(), { type: "studio/seed", seed }).studioSeed?.viral?.id, "viral-502");
  });
});

/* ------------------------------- regras da interface ------------------------------- */

describe("interface (estático)", () => {
  const read = (p: string) => readFileSync(p, "utf8");
  const card = read("src/components/virais/viral-card.tsx");
  const player = read("src/components/virais/viral-player.tsx");
  const library = read("src/components/virais/viral-library.tsx");
  const ui = card + player + library;

  test("o catálogo não baixa vídeo: só miniatura preguiçosa; vídeo só no player, sem autoplay na página", () => {
    assert.doesNotMatch(card + library, /<video/);
    assert.match(card, /loading="lazy"/);
    assert.match(player, /preload="metadata"/);
    assert.match(player, /playsInline/);
    assert.doesNotMatch(ui, /autoPlay/);
    assert.match(player, /requestViralPlayback\(card\.id\)/, "pede a URL só ao abrir, pelo ID");
  });
  test("fechar pausa e libera; erro e URL vencida têm recuperação", () => {
    assert.match(player, /video\.pause\(\);\s*video\.removeAttribute\("src"\);\s*video\.load\(\);/);
    assert.match(player, /retried\.current/);
    assert.match(player, /Tentar de novo/);
    assert.match(player, /expired\(\)/);
    assert.match(library, /useLayoutEffect\(\s*\(\) => \(\) => \{\s*setOpenId\(null\);\s*setOffer\(null\);/, "tela escondida por <Activity> fecha o player");
  });
  test("cliente nunca recebe chave de arquivo, service role ou o catálogo bruto", () => {
    for (const f of ["viral-card.tsx", "viral-player.tsx", "viral-library.tsx"]) {
      const s = read(`src/components/virais/${f}`);
      assert.doesNotMatch(s, /@\/lib\/virais(\/index|\/server)?"|virais-oficiais\.json|supabase|service_role|SERVICE_ROLE|NEXT_PUBLIC_/, f);
    }
    assert.match(read("src/lib/virais/server.ts"), /^import "server-only";/);
    const types = read("src/lib/virais/types.ts");
    const cardType = types.slice(types.indexOf("export interface ViralCard"));
    assert.doesNotMatch(cardType, /\bkey\b|sha256|bucket|note/);
  });
  test("sem criador, sem métricas fictícias, sem verde e com os textos pedidos", () => {
    assert.doesNotMatch(ui, /criador|arroba|@\{|views|visualiza|ranking|green|emerald/i);
    assert.match(library, /Encontre referências e inspire-se em conteúdos de alta performance\./);
    assert.match(card, /GMV não informado/);
    assert.match(card, /Modelar vídeo/);
    assert.match(player, /Não é lucro nem comissão/);
  });
  test("Modelar vídeo e Ver mais vídeos abrem o pop-up da PostIQ (D198), nunca o Estúdio", () => {
    assert.match(library, /setOffer\("modelar"\)/);
    assert.match(library, /setOffer\("mais-videos"\)/);
    assert.match(library, /<PostIqOfferDialog trigger=\{offer\}/);
    assert.doesNotMatch(library, /studioPathFor|router\.push|studio\/seed/, "Modelar vídeo não leva ao Estúdio");
    assert.doesNotMatch(card + player, /disabled=\{!studioAvailable\}|em breve/i, "botão sempre com destino real");
    assert.match(library, /setOffer\(null\)/, "tela escondida por <Activity> fecha o pop-up");
  });
  test("página decide no servidor: alunas só publicados; sem publicados, “Em breve”", () => {
    const page = read("src/app/(app)/videos-virais/page.tsx");
    assert.match(page, /getViewer\(\)/);
    assert.match(page, /viewer\.kind === "member" && cards\.length === 0\) return <FeaturePlaceholder/);
    const action = read("src/app/(app)/videos-virais/actions.ts");
    assert.match(action, /^"use server";/);
    assert.match(action, /resolvePlayback\(await getViewer\(\), id\)/);
  });
  test("nenhum proxy de vídeo pela Vercel: não há rota que transmita os bytes", () => {
    const routes = readdirSync("src/app", { recursive: true }).map(String).filter((f) => /route\.ts$/.test(f));
    for (const r of routes) assert.doesNotMatch(read(join("src/app", r)), /videos-virais|\.mp4/, r);
  });
});

test("nome do produto aceita o título completo do TikTok Shop (até PRODUCT_NAME_MAX) e recusa acima disso", async () => {
  const { PRODUCT_NAME_MAX } = await import("./schema.ts");
  const base = parseViral(video({ id: "viral-099" }));
  assert.equal(base.errors.length, 0);
  const withName = (name: string) => parseViral({ ...video({ id: "viral-099" }), product: { name, image: null, priceCents: null, priceVerifiedAt: null, marketplaceId: null } }).errors;
  assert.deepEqual(withName("x".repeat(145)), []);
  assert.ok(withName("x".repeat(PRODUCT_NAME_MAX + 1)).some((e) => /nome obrigatório/.test(e)));
});
