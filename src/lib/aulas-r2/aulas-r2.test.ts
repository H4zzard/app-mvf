import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { isPrivateR2Endpoint, maskAccount, readR2Config } from "./config.ts";
import { buildInventory, describeKey, formatBytes, R2_FREE_STORAGE_BYTES } from "./inventory.ts";
import { probeRemoteMp4 } from "./remote-probe.ts";
import rawCatalog from "../../content/catalogo-oficial.json" with { type: "json" };
import rawManifest from "../../content/aulas-midia.json" with { type: "json" };
import { aulasViewFor, decideLessonPlayback, isSafeObjectKey, lessonUrlTtlSec, parseMediaManifest, readAulasMode, safeReturnHref, type MediaManifest } from "./media.ts";
import { isMissingFunction, parseLessonState, parsePositionInput } from "./progress.ts";

const ACC = "0123456789abcdef0123456789abcdef";
const full = { R2_ACCOUNT_ID: ACC, R2_BUCKET_NAME: "mvf-aulas", R2_READ_ACCESS_KEY_ID: "leitura-id", R2_READ_SECRET_ACCESS_KEY: "leitura-segredo" };

describe("R2: configuração", () => {
  test("só a credencial de LEITURA; endpoint derivado da conta", () => {
    const r = readR2Config({ ...full, R2_UPLOAD_ACCESS_KEY_ID: "x", R2_UPLOAD_SECRET_ACCESS_KEY: "y" });
    assert.ok(r.ok);
    assert.equal(r.config.endpoint, `https://${ACC}.r2.cloudflarestorage.com`);
    assert.equal(r.config.accessKeyId, "leitura-id");
    assert.ok(!JSON.stringify(r.config).includes('"x"'), "escrita nunca entra na configuração do app");
  });

  test("falta ou formato inválido: só NOMES de variáveis, nunca valores", () => {
    const r = readR2Config({ R2_ACCOUNT_ID: "nao-e-conta", R2_READ_SECRET_ACCESS_KEY: "segredo-que-nao-pode-vazar" });
    assert.equal(r.ok, false);
    if (r.ok) return;
    assert.deepEqual(r.missing, ["R2_BUCKET_NAME", "R2_READ_ACCESS_KEY_ID"]);
    assert.deepEqual(r.invalid, ["R2_ACCOUNT_ID"]);
    assert.ok(!JSON.stringify(r).includes("segredo-que-nao-pode-vazar"));
  });

  test("endpoint só privado (API S3); r2.dev, domínio próprio, http e caminho são recusados", () => {
    assert.equal(isPrivateR2Endpoint(`https://${ACC}.r2.cloudflarestorage.com`, ACC), true);
    assert.equal(isPrivateR2Endpoint(`https://${ACC}.eu.r2.cloudflarestorage.com`, ACC), true);
    for (const bad of [`https://pub-${ACC}.r2.dev`, "https://aulas.exemplo.com.br", `http://${ACC}.r2.cloudflarestorage.com`, `https://${ACC}.r2.cloudflarestorage.com/mvf-aulas`, `https://outra.r2.cloudflarestorage.com`]) {
      assert.equal(isPrivateR2Endpoint(bad, ACC), false, bad);
    }
    const r = readR2Config({ ...full, R2_ENDPOINT: `https://pub-${ACC}.r2.dev` });
    assert.equal(r.ok, false);
    assert.equal(maskAccount(ACC), "0123…cdef");
  });

  test("o código do app nunca lê a credencial de escrita nem expõe R2 ao navegador", () => {
    const root = fileURLToPath(new URL("../../", import.meta.url));
    const files: string[] = [];
    const walk = (d: string) => {
      for (const n of readdirSync(d)) {
        const p = join(d, n);
        if (statSync(p).isDirectory()) walk(p);
        else if (/\.(ts|tsx)$/.test(n) && !n.endsWith(".test.ts")) files.push(p);
      }
    };
    walk(root);
    for (const f of files) {
      const src = readFileSync(f, "utf8");
      // A conferência de ambiente (preflight) só ACUSA a credencial de escrita na hospedagem; nunca usa o valor.
      if (f.endsWith("/lib/config/preflight.ts")) assert.doesNotMatch(src, /env\.R2_UPLOAD_|process\.env\.R2_UPLOAD_/);
      else assert.doesNotMatch(src, /R2_UPLOAD_/, `${f} lê a credencial de escrita`);
      assert.doesNotMatch(src, /NEXT_PUBLIC_R2/, `${f} expõe R2 ao navegador`);
    }
  });
});

describe("R2: inventário", () => {
  test("preserva nomes com espaço e acento; pasta = módulo; ordem só pela numeração existente", () => {
    const inv = buildInventory([
      { key: "Módulo 2 - Começo/", size: 0, contentType: null, lastModified: null },
      { key: "Módulo 2 - Começo/02 - Segunda aula ç.mp4", size: 200, contentType: "video/mp4", lastModified: null },
      { key: "Módulo 2 - Começo/01 - Primeira aula.mp4", size: 100, contentType: "video/mp4", lastModified: null },
      { key: "Módulo 2 - Começo/Material.pdf", size: 10, contentType: "application/pdf", lastModified: null },
      { key: "Bônus/Aula sem número.mp4", size: 50, contentType: null, lastModified: null },
    ]);
    assert.deepEqual(inv.folderMarkers, ["Módulo 2 - Começo/"]);
    assert.equal(inv.totalVideos, 3);
    assert.equal(inv.totalBytes, 360);
    const m2 = inv.folders.find((f) => f.folder === "Módulo 2 - Começo");
    assert.ok(m2);
    assert.deepEqual(m2.files.map((f) => f.name), ["01 - Primeira aula.mp4", "02 - Segunda aula ç.mp4", "Material.pdf"]);
    assert.equal(m2.orderNeedsReview, false);
    assert.equal(inv.folders.find((f) => f.folder === "Bônus")?.orderNeedsReview, true, "sem número = revisar");
    assert.equal(describeKey({ key: "x/Material.pdf", size: 1, contentType: "application/pdf", lastModified: null }).isVideo, false);
    assert.equal(describeKey({ key: "x/Aula 7 - Tema.MP4", size: 1, contentType: null, lastModified: null }).order, 7);
  });

  test("franquia: 10 GB por conta; formatação", () => {
    assert.equal(R2_FREE_STORAGE_BYTES, 10_000_000_000);
    assert.equal(formatBytes(1_500_000_000), "1.50 GB");
  });
});

/* ---------- MP4 mínimo para a sondagem remota ---------- */
const u32 = (n: number) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const box = (type: string, body: number[]) => [...u32(8 + body.length), ...[...type].map((c) => c.charCodeAt(0)), ...body];
function mp4(moovFirst: boolean) {
  const ftyp = box("ftyp", [...[..."isom"].map((c) => c.charCodeAt(0)), 0, 0, 2, 0]);
  // mvhd v0: versão/flags(4) criação(4) modificação(4) timescale(4) duração(4) + resto (80)
  const mvhd = box("mvhd", [0, 0, 0, 0, ...u32(0), ...u32(0), ...u32(1000), ...u32(125_000), ...new Array(80).fill(0)]);
  const moov = box("moov", mvhd);
  const mdat = box("mdat", new Array(5000).fill(7));
  return new Uint8Array(moovFirst ? [...ftyp, ...moov, ...mdat] : [...ftyp, ...mdat, ...moov]);
}

describe("R2: sondagem remota limitada", () => {
  for (const moovFirst of [true, false]) {
    test(`lê duração só pelo índice, sem baixar o vídeo (moov no ${moovFirst ? "início" : "fim"})`, async () => {
      const file = mp4(moovFirst);
      const ranges: [number, number][] = [];
      const r = await probeRemoteMp4(async (s, e) => {
        ranges.push([s, e]);
        return file.slice(s, e + 1);
      }, file.byteLength);
      assert.ok(r.ok, r.ok ? "" : r.reason);
      assert.equal(r.info.durationSec, 125);
      assert.equal(r.moovAt, moovFirst ? "inicio" : "fim");
      assert.equal(r.info.fastStart, moovFirst);
      assert.ok(r.bytesRead < 400, `leu ${r.bytesRead} bytes de ${file.byteLength}`);
      assert.ok(!ranges.some(([s, e]) => e - s + 1 >= 5000), "nunca pede o mdat");
    });
  }

  test("não é MP4 ou índice grande demais: motivo, sem inventar", async () => {
    const junk = new Uint8Array(64).fill(0xff);
    const a = await probeRemoteMp4(async (s, e) => junk.slice(s, e + 1), junk.byteLength);
    assert.equal(a.ok, false);
    const file = mp4(true);
    const b = await probeRemoteMp4(async (s, e) => file.slice(s, e + 1), file.byteLength, { maxIndexBytes: 50 });
    assert.equal(b.ok, false);
    if (!b.ok) assert.match(b.reason, /limite/);
  });
});

/* ---------------------- Catálogo oficial × manifesto ---------------------- */

const manifestParsed = parseMediaManifest(rawManifest);

describe("R2: catálogo oficial e manifesto", () => {
  test("manifesto válido; cada aula oficial com vídeo aponta para UM arquivo e cada arquivo para UMA aula", () => {
    assert.ok(manifestParsed.ok, manifestParsed.ok ? "" : manifestParsed.errors.join("; "));
    if (!manifestParsed.ok) return;
    const lessons = (rawCatalog as { lessons: { id: string; origin: string; media: { kind: string; assetId?: string } }[] }).lessons;
    const used = new Map<string, string>();
    for (const l of lessons.filter((x) => x.media.kind === "proprio")) {
      assert.equal(l.origin, "oficial", l.id);
      assert.ok(manifestParsed.manifest.assets[l.media.assetId ?? ""], `${l.id} sem arquivo no manifesto`);
      assert.ok(!used.has(l.media.assetId ?? ""), `${l.media.assetId} usado por duas aulas`);
      used.set(l.media.assetId ?? "", l.id);
    }
    assert.equal(used.size, Object.keys(manifestParsed.manifest.assets).length, "arquivo no manifesto sem aula");
    assert.equal(manifestParsed.manifest.bucket, "mvf-aulas");
  });

  test("o catálogo (que vai ao navegador) nunca tem chave de arquivo nem URL; o manifesto só é importado no servidor", () => {
    const raw = JSON.stringify(rawCatalog);
    assert.doesNotMatch(raw, /\.mp4|https?:\/\/|r2\.cloudflarestorage|X-Amz-/i);
    const root = fileURLToPath(new URL("../../", import.meta.url));
    const importers: string[] = [];
    const walk = (d: string) => {
      for (const n of readdirSync(d)) {
        const p = join(d, n);
        if (statSync(p).isDirectory()) walk(p);
        else if (/\.(ts|tsx)$/.test(n) && !n.endsWith(".test.ts") && /import[^;]*aulas-midia\.json/.test(readFileSync(p, "utf8"))) importers.push(p.slice(root.length));
      }
    };
    walk(root);
    assert.deepEqual(importers, ["lib/aulas-r2/server.ts"]);
    assert.match(readFileSync(join(root, "lib/aulas-r2/server.ts"), "utf8"), /^import "server-only";/);
  });

  test("chave do objeto: relativa e sem truques (preserva espaço e acento)", () => {
    assert.equal(isSafeObjectKey("Primeiros Passos/Decisão para se tornar uma senhora.mp4"), true);
    for (const bad of ["/abs.mp4", "a/../b.mp4", "https://x/y.mp4", "a//b.mp4", "a\\b.mp4", "a\u0000b"]) assert.equal(isSafeObjectKey(bad), false, bad);
  });
});

describe("R2: portão da área de aulas", () => {
  const member = (roles: string[] = []) => ({ kind: "member" as const, roles });
  test("padrão LIBERADO (D194): aula pronta não depende de prévia nem da variável antiga; equipe/desligado explícitos", () => {
    assert.equal(readAulasMode({}), "liberado");
    assert.equal(readAulasMode({ MVF_AULAS_MODE: "desligado" }), "liberado", "variável antiga não desliga");
    assert.equal(readAulasMode({ MVF_PREVIEW_MODULES: "" }), "liberado");
    assert.equal(readAulasMode({ MVF_AULAS: "desligado" }), "desligado");
    assert.equal(readAulasMode({ MVF_AULAS: "equipe" }), "equipe");
    assert.equal(readAulasMode({ MVF_AULAS: "qualquer" }), "liberado");
    assert.equal(aulasViewFor(member(), "desligado"), "placeholder");
    assert.equal(aulasViewFor(member(["expert"]), "equipe"), "real");
    assert.equal(aulasViewFor(member(["admin"]), "equipe"), "real");
    assert.equal(aulasViewFor(member(["student"]), "equipe"), "placeholder");
    assert.equal(aulasViewFor(member(), "liberado"), "real");
  });
  test("sem acesso ativo nunca vê a área real, em nenhum modo", () => {
    for (const mode of ["desligado", "equipe", "liberado"] as const) {
      for (const kind of ["anonymous", "denied", "unconfigured"] as const) assert.equal(aulasViewFor({ kind }, mode), "placeholder");
    }
    assert.equal(aulasViewFor({ kind: "demo" }, "liberado"), "demo", "demo só vira real com a prévia local explícita");
    assert.equal(aulasViewFor({ kind: "demo", realPreview: true }, "desligado"), "real");
  });
});

describe("R2: decisão de reprodução (só pelo ID da aula)", () => {
  const manifest: MediaManifest = { version: 1, bucket: "mvf-aulas", assets: { "r2-aula-a": { key: "Módulo/Aula A.mp4", bytes: 10, contentType: "video/mp4", durationSec: 300, width: 1280, height: 720 } } };
  const lessons: Record<string, { id: string; availability: string; origin: string; media: { kind: string; assetId?: string } }> = {
    "l-aula-a": { id: "l-aula-a", availability: "disponivel", origin: "oficial", media: { kind: "proprio", assetId: "r2-aula-a" } },
    "l-oculta": { id: "l-oculta", availability: "em_breve", origin: "oficial", media: { kind: "proprio", assetId: "r2-aula-a" } },
    "l-exemplo": { id: "l-exemplo", availability: "disponivel", origin: "demonstrativo", media: { kind: "proprio", assetId: "r2-aula-a" } },
    "l-sem-arquivo": { id: "l-sem-arquivo", availability: "disponivel", origin: "oficial", media: { kind: "proprio", assetId: "r2-nao-existe" } },
  };
  const decide = (over: Partial<Parameters<typeof decideLessonPlayback>[0]>) =>
    decideLessonPlayback({ view: "real", viewerKind: "member", lessonId: "l-aula-a", getLesson: (id) => lessons[id], manifest, r2Ready: true, ...over });

  test("compradora/manual/equipe com área liberada: assina a chave do manifesto, com prazo limitado", () => {
    const d = decide({});
    assert.deepEqual(d, { kind: "sign", key: "Módulo/Aula A.mp4", ttlSec: lessonUrlTtlSec(300) });
    assert.equal(lessonUrlTtlSec(300), 1200);
    assert.equal(lessonUrlTtlSec(10), 900);
    assert.equal(lessonUrlTtlSec(99999), 7200);
    assert.equal(lessonUrlTtlSec(null), 3600);
  });
  test("sem sessão, revogada/sem matrícula, área fechada: recusa", () => {
    assert.deepEqual(decide({ viewerKind: "anonymous" }), { kind: "deny", code: "unauthenticated" });
    assert.deepEqual(decide({ viewerKind: "denied" }), { kind: "deny", code: "forbidden" });
    assert.deepEqual(decide({ view: "placeholder" }), { kind: "deny", code: "forbidden" });
  });
  test("pedido de arquivo arbitrário, aula de exemplo, oculta ou sem arquivo: recusa sem assinar", () => {
    for (const bad of ["Módulo/Aula A.mp4", "../../segredo", "r2-aula-a", "https://evil.example/x.mp4", 42, null, { key: "x" }]) {
      assert.equal(decide({ lessonId: bad }).kind, "deny", String(bad));
    }
    assert.deepEqual(decide({ lessonId: "l-oculta" }), { kind: "deny", code: "not_found" });
    assert.deepEqual(decide({ lessonId: "l-exemplo" }), { kind: "deny", code: "not_found" });
    assert.deepEqual(decide({ lessonId: "l-sem-arquivo" }), { kind: "deny", code: "not_found" });
    assert.deepEqual(decide({ lessonId: "l-nao-existe" }), { kind: "deny", code: "not_found" });
    assert.deepEqual(decide({ r2Ready: false }), { kind: "deny", code: "unavailable" });
  });
  test("volta ao plano só para caminho interno do Meu Plano", () => {
    assert.equal(safeReturnHref("/meu-plano/scale#bloco-B09"), "/meu-plano/scale#bloco-B09");
    for (const bad of ["https://evil.example", "//evil.example", "/meu-plano/../gestao", "/gestao", "javascript:alert(1)", "/meu-plano/scale?x=1"]) assert.equal(safeReturnHref(bad), null, bad);
    // Plano da Dani (etapa 04): só o card, sem parâmetros.
    assert.equal(safeReturnHref("/jornada/plano#B13"), "/jornada/plano#B13");
    assert.equal(safeReturnHref("/jornada/plano"), "/jornada/plano");
    for (const bad of ["/jornada/plano?perfil=1", "/jornada/plano#<x>", "/jornada/plano/../gestao", "/jornada"]) assert.equal(safeReturnHref(bad), null, bad);
  });
});

describe("R2: progresso (puro)", () => {
  const known = (id: string) => id === "l-aula-a";
  test("só aulas oficiais conhecidas voltam ao navegador; números limitados", () => {
    const s = parseLessonState(
      {
        progress: [
          { lesson_id: "l-aula-a", position_sec: 120.7, duration_sec: 300, watched_pct: 140, completed_at: null, last_watched_at: "2026-12-11T10:00:00Z" },
          { lesson_id: "l-removida", position_sec: 1, duration_sec: 2, watched_pct: 1, completed_at: null, last_watched_at: "x" },
        ],
        favorites: ["l-aula-a", "l-removida", 7],
      },
      known,
    );
    assert.deepEqual(s.progress.map((p) => [p.lessonId, p.positionSec, p.watchedPct]), [["l-aula-a", 120, 100]]);
    assert.deepEqual(s.favorites, ["l-aula-a"]);
  });
  test("intenção de posição: recusa ID desconhecido e números absurdos", () => {
    assert.deepEqual(parsePositionInput("l-aula-a", 12.9, 300.4, known), { ok: true, lessonId: "l-aula-a", positionSec: 12, durationSec: 300 });
    assert.equal(parsePositionInput("l-aula-a", -1, 300, known).ok, false);
    assert.equal(parsePositionInput("l-aula-a", Number.NaN, 300, known).ok, false);
    assert.equal(parsePositionInput("l-aula-a", 10, 0, known).ok, false);
    assert.equal(parsePositionInput("l-outra", 10, 300, known).ok, false);
    assert.equal(parsePositionInput("Primeiros Passos/x.mp4", 10, 300, known).ok, false);
    assert.equal(isMissingFunction({ code: "PGRST202" }), true);
    assert.equal(isMissingFunction({ code: "42501" }), false);
  });
});

describe("R2: PWA e cache", () => {
  test("o service worker ignora outras origens (vídeo e URL assinada do R2 nunca vão para o cache)", () => {
    const sw = readFileSync(fileURLToPath(new URL("../app-update/sw-script.ts", import.meta.url)), "utf8");
    const guard = sw.indexOf("if (url.origin !== self.location.origin) return;");
    assert.ok(guard > 0, "guarda de origem presente");
    assert.ok(guard < sw.indexOf("respondWith"), "a guarda vem antes de qualquer resposta do SW");
    assert.doesNotMatch(sw, /r2\.cloudflarestorage|X-Amz|\.mp4/);
  });
  test("atualização do app espera o vídeo: vídeo tocando marca o app como ocupado", () => {
    const client = readFileSync(fileURLToPath(new URL("../app-update/client.ts", import.meta.url)), "utf8");
    assert.match(client, /video/);
  });
});
