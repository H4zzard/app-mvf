/**
 * Aulas no Cloudflare R2 — consultas SOMENTE LEITURA (credencial R2_READ_*).
 *
 *   node --env-file=.env.r2 scripts/aulas-r2.ts check
 *   node --env-file=.env.r2 scripts/aulas-r2.ts inventario [--sondar] [--saida caminho.json]
 *   node --env-file=.env.r2 scripts/aulas-r2.ts piloto [l-id-da-aula] [--html arquivo.html]
 *
 * - check: confirma acesso ao bucket (HeadBucket + primeira página da listagem). Nada é gravado.
 * - inventario: lista TODOS os objetos (com paginação), lê o tipo de cada um (HeadObject) e, com
 *   --sondar, mede duração/resolução/codec de cada vídeo lendo só o índice (moov) por HTTP Range.
 *   Não baixa vídeos, não altera, renomeia, move nem apaga objetos.
 * - piloto: assina a URL de UMA aula oficial com o MESMO código do app (sign.ts) e confere, sem
 *   imprimir a URL: Range → 206 com video/mp4; pedido sem assinatura → recusado (bucket privado);
 *   assinatura adulterada → recusada; CORS atual do bucket (só leitura, se a credencial permitir).
 *   Lê 1 kB do vídeo. `--html` grava uma página local de teste do player (arquivo temporário: apague depois).
 * Nunca imprime chaves nem URLs assinadas; a conta aparece mascarada.
 */
import { writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { GetBucketCorsCommand, GetObjectCommand, HeadBucketCommand, HeadObjectCommand, ListObjectsV2Command, S3Client } from "@aws-sdk/client-s3";
import { readFileSync } from "node:fs";
import { presignLessonUrl } from "../src/lib/aulas-r2/sign.ts";
import { lessonUrlTtlSec, parseMediaManifest } from "../src/lib/aulas-r2/media.ts";
import { maskAccount, readR2Config } from "../src/lib/aulas-r2/config.ts";
import { buildInventory, formatBytes, formatDuration, OPERATIONAL_LIMIT_BYTES, R2_FREE_STORAGE_BYTES, type ListedObject } from "../src/lib/aulas-r2/inventory.ts";
import { probeRemoteMp4, type RemoteProbeResult } from "../src/lib/aulas-r2/remote-probe.ts";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { sondar: { type: "boolean", default: false }, saida: { type: "string" }, html: { type: "string" } },
});

function die(msg: string): never {
  console.error(`✖ ${msg}`);
  process.exit(1);
}

const r = readR2Config(process.env);
if (!r.ok) {
  die(
    `Configuração do R2 incompleta (valores não exibidos).` +
      (r.missing.length ? ` Faltando: ${r.missing.join(", ")}.` : "") +
      (r.invalid.length ? ` Formato inválido: ${r.invalid.join(", ")}.` : "") +
      ` Preencha o .env.r2 e rode com --env-file=.env.r2.`,
  );
}
const cfg = r.config;
const s3 = new S3Client({ region: "auto", endpoint: cfg.endpoint, credentials: { accessKeyId: cfg.accessKeyId, secretAccessKey: cfg.secretAccessKey } });
const where = `conta ${maskAccount(cfg.accountId)} · bucket ${cfg.bucket}`;

const errMsg = (e: unknown) => {
  const x = e as { name?: string; $metadata?: { httpStatusCode?: number } };
  return `${x.name ?? "erro"}${x.$metadata?.httpStatusCode ? ` (HTTP ${x.$metadata.httpStatusCode})` : ""}`;
};

async function listAll(): Promise<ListedObject[]> {
  const out: ListedObject[] = [];
  let token: string | undefined;
  let pages = 0;
  do {
    const page = await s3.send(new ListObjectsV2Command({ Bucket: cfg.bucket, ContinuationToken: token, MaxKeys: 1000 }));
    pages++;
    for (const o of page.Contents ?? []) {
      if (!o.Key) continue;
      out.push({ key: o.Key, size: Number(o.Size ?? 0), contentType: null, lastModified: o.LastModified ? o.LastModified.toISOString() : null });
    }
    token = page.IsTruncated ? page.NextContinuationToken : undefined;
  } while (token && pages < 1000);
  return out;
}

async function readRange(key: string, start: number, end: number): Promise<Uint8Array> {
  const res = await s3.send(new GetObjectCommand({ Bucket: cfg.bucket, Key: key, Range: `bytes=${start}-${end}` }));
  const bytes = await res.Body?.transformToByteArray();
  if (!bytes) throw new Error("resposta vazia");
  if (bytes.byteLength > end - start + 1) throw new Error("o servidor ignorou o Range (leitura interrompida por segurança)");
  return bytes;
}

const command = positionals[0];

if (command === "check") {
  try {
    await s3.send(new HeadBucketCommand({ Bucket: cfg.bucket }));
    const page = await s3.send(new ListObjectsV2Command({ Bucket: cfg.bucket, MaxKeys: 5 }));
    console.log(`✔ Acesso de leitura OK · ${where} · primeira página: ${page.KeyCount ?? 0} objeto(s)${page.IsTruncated ? " (há mais)" : ""}.`);
  } catch (e) {
    die(`Sem acesso ao bucket (${where}): ${errMsg(e)}.`);
  }
} else if (command === "inventario") {
  let objects: ListedObject[];
  try {
    objects = await listAll();
  } catch (e) {
    die(`Falha ao listar (${where}): ${errMsg(e)}.`);
  }
  for (const o of objects) {
    if (o.key.endsWith("/") && o.size === 0) continue;
    try {
      const h = await s3.send(new HeadObjectCommand({ Bucket: cfg.bucket, Key: o.key }));
      o.contentType = h.ContentType ?? null;
    } catch {
      o.contentType = null;
    }
  }
  const inv = buildInventory(objects);
  const probes: Record<string, RemoteProbeResult> = {};
  if (values.sondar) {
    for (const f of inv.folders.flatMap((x) => x.files).filter((x) => x.isVideo)) {
      try {
        probes[f.key] = await probeRemoteMp4((s, e) => readRange(f.key, s, e), f.size);
      } catch (e) {
        probes[f.key] = { ok: false, reason: errMsg(e), bytesRead: 0 };
      }
    }
  }
  console.log(`Inventário · ${where}`);
  for (const f of inv.folders) {
    console.log(`\n▸ ${f.folder || "(raiz)"} · ${f.videos} vídeo(s) · ${formatBytes(f.bytes)}${f.orderNeedsReview ? " · ordem a revisar" : ""}`);
    for (const x of f.files) {
      const p = probes[x.key];
      const meta = p ? (p.ok ? ` · ${formatDuration(p.info.durationSec)} · ${p.info.width}x${p.info.height} · ${p.info.videoCodec}/${p.info.audioCodec} · moov no ${p.moovAt}` : ` · não medido: ${p.reason}`) : "";
      console.log(`  ${x.isVideo ? "🎬" : "📄"} ${x.name} · ${formatBytes(x.size)} · ${x.contentType ?? "tipo ?"}${meta}`);
    }
  }
  const read = Object.values(probes).reduce((s, p) => s + p.bytesRead, 0);
  console.log(
    `\nTotal: ${inv.folders.length} pasta(s) · ${inv.totalVideos} vídeo(s) · ${inv.totalObjects} objeto(s) · ${formatBytes(inv.totalBytes)}` +
      ` · ${((inv.totalBytes / R2_FREE_STORAGE_BYTES) * 100).toFixed(1)}% da franquia de 10 GB (meta 9 GB: ${inv.totalBytes <= OPERATIONAL_LIMIT_BYTES ? "dentro" : "ACIMA"})` +
      (values.sondar ? ` · bytes lidos na sondagem: ${formatBytes(read)}` : ""),
  );
  if (values.saida) {
    writeFileSync(values.saida, JSON.stringify({ geradoEm: new Date().toISOString(), bucket: cfg.bucket, ...inv, probes }, null, 2));
    console.log(`Inventário completo salvo em ${values.saida}.`);
  }
} else if (command === "piloto") {
  const manifest = parseMediaManifest(JSON.parse(readFileSync(new URL("../src/content/aulas-midia.json", import.meta.url), "utf8")));
  const catalogRaw = JSON.parse(readFileSync(new URL("../src/content/catalogo-oficial.json", import.meta.url), "utf8")) as { lessons: { id: string; title: string; media: { kind: string; assetId?: string } }[] };
  if (!manifest.ok) die(`Manifesto inválido: ${manifest.errors.join("; ")}`);
  const lessonId = positionals[1] ?? catalogRaw.lessons.find((l) => l.media.kind === "proprio")?.id;
  const lesson = catalogRaw.lessons.find((l) => l.id === lessonId);
  const asset = lesson?.media.assetId ? manifest.manifest.assets[lesson.media.assetId] : undefined;
  if (!lesson || !asset) die(`Aula oficial com vídeo não encontrada: ${lessonId}`);
  const ttl = lessonUrlTtlSec(asset.durationSec);
  const url = await presignLessonUrl(cfg, asset.key, ttl);
  const results: [string, boolean, string][] = [];
  const ranged = await fetch(url, { headers: { Range: "bytes=0-1023" } });
  const body = new Uint8Array(await ranged.arrayBuffer());
  results.push(["URL assinada + Range → 206 Partial Content", ranged.status === 206, `HTTP ${ranged.status}`]);
  results.push(["Content-Type video/mp4", ranged.headers.get("content-type") === "video/mp4", ranged.headers.get("content-type") ?? "?"]);
  results.push(["Content-Range com o tamanho do arquivo", (ranged.headers.get("content-range") ?? "").endsWith(`/${asset.bytes}`), ranged.headers.get("content-range") ?? "?"]);
  results.push(["Só o trecho pedido (1 kB)", body.byteLength === 1024, `${body.byteLength} bytes`]);
  results.push(["Começa com caixa MP4 (ftyp)", String.fromCharCode(...body.slice(4, 8)) === "ftyp", String.fromCharCode(...body.slice(4, 8))]);
  results.push(["Sem cache compartilhado (Cache-Control private)", (ranged.headers.get("cache-control") ?? "").includes("private"), ranged.headers.get("cache-control") ?? "?"]);
  const u = new URL(url);
  const unsigned = await fetch(`${u.origin}${u.pathname}`, { headers: { Range: "bytes=0-15" } });
  await unsigned.arrayBuffer();
  results.push(["Sem assinatura → recusado (bucket privado)", unsigned.status === 400 || unsigned.status === 401 || unsigned.status === 403, `HTTP ${unsigned.status}`]);
  const tampered = new URL(url);
  const sig = tampered.searchParams.get("X-Amz-Signature") ?? "";
  tampered.searchParams.set("X-Amz-Signature", (sig[0] === "a" ? "b" : "a") + sig.slice(1));
  const bad = await fetch(tampered, { headers: { Range: "bytes=0-15" } });
  await bad.arrayBuffer();
  results.push(["Assinatura adulterada → recusada", bad.status === 403, `HTTP ${bad.status}`]);
  const otherKey = new URL(url);
  otherKey.pathname = otherKey.pathname.replace(/[^/]+$/, "outro-arquivo.mp4");
  const swapped = await fetch(otherKey, { headers: { Range: "bytes=0-15" } });
  await swapped.arrayBuffer();
  results.push(["Mesma assinatura em outro arquivo → recusada", swapped.status === 403, `HTTP ${swapped.status}`]);
  results.push(["Prazo da URL (s)", ttl >= 900 && ttl <= 7200, String(ttl)]);
  let cors = "não lido";
  try {
    const c = await s3.send(new GetBucketCorsCommand({ Bucket: cfg.bucket }));
    cors = JSON.stringify(c.CORSRules ?? []);
  } catch (e) {
    cors = `não foi possível ler com a credencial de leitura (${errMsg(e)})`;
  }
  console.log(`Piloto · ${where} · aula ${lesson.id} (“${lesson.title}”) · ${formatBytes(asset.bytes)}${asset.durationSec ? ` · ${formatDuration(asset.durationSec)}` : ""}`);
  for (const [label, ok, detail] of results) console.log(`  ${ok ? "✔" : "✖"} ${label} · ${detail}`);
  console.log(`  · CORS atual do bucket: ${cors}`);
  if (values.html) {
    writeFileSync(values.html, `<!doctype html><meta charset="utf-8"><title>piloto</title><video id="v" controls playsinline preload="metadata" src="${url.replace(/"/g, "&quot;")}" style="width:640px"></video>`);
    console.log(`  · Página de teste gravada (contém URL temporária; apague depois): ${values.html}`);
  }
  if (results.some(([, ok]) => !ok)) process.exit(1);
} else {
  die("Comando: check | inventario [--sondar] [--saida caminho.json] | piloto [l-id] [--html arquivo]");
}
