/**
 * Vídeos Virais — inspeção, preparação, validação, importação e envio ao Storage.
 * Tudo é LOCAL e só-leitura/prévia por padrão. Nada remoto acontece sem --execute e confirmação do projeto.
 *
 *   npm run virais -- inspect ~/Downloads                      # mede os MP4 (formato, duração, resolução, tamanho, compatibilidade)
 *   npm run virais -- prepare ~/Downloads --out ~/MVF-Virais-prontos   # cópia pronta (fast start), originais intactos
 *   npm run virais -- prepare … --reencode                       # recomprime com FFmpeg (opcional, se instalado)
 *   npm run virais -- check                                     # valida src/content/virais-oficiais.json + pendências
 *   npm run virais -- import modelo.csv --dir ~/MVF-Virais-prontos     # PRÉVIA da importação (nada é gravado)
 *   npm run virais -- import modelo.csv --dir … --write          # grava o catálogo (só sem erros)
 *   npm run virais -- upload --env-file .env.producao --dir ~/MVF-Virais-prontos          # PRÉVIA do envio
 *   npm run virais -- upload --env-file … --dir … --execute --confirm-project <4 últimos do ref>  # envia (autorizado)
 */
import { parseArgs } from "node:util";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync, copyFileSync } from "node:fs";
import { basename, extname, join, resolve } from "node:path";
import { homedir } from "node:os";
import { H264_PROFILE_LABEL, faststart, playbackCompatibility, probeMp4 } from "../src/lib/virais/mp4.ts";
import { parseViralsFile, viralGaps } from "../src/lib/virais/schema.ts";
import { previewViralImport, rowsFromCsv, rowsFromJson, type VideoFacts } from "../src/lib/virais/import.ts";
import { DEFAULT_BUCKET, MAX_VIDEO_BYTES } from "../src/lib/virais/media.ts";
import { formatGmvCompact } from "../src/lib/virais/format.ts";
import { isOfficialProduct } from "../src/lib/virais/index.ts";
import { maskRef, parseEnvFile, projectRefFromUrl } from "../src/lib/config/supabase-project.ts";

const OFFICIAL = "src/content/virais-oficiais.json";
const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    out: { type: "string" },
    dir: { type: "string" },
    write: { type: "boolean", default: false },
    reencode: { type: "boolean", default: false },
    "env-file": { type: "string" },
    execute: { type: "boolean", default: false },
    "confirm-project": { type: "string" },
  },
});
const [command, arg] = positionals;
const expand = (p: string) => resolve(p.replace(/^~(?=$|\/)/, homedir()));
const mb = (b: number) => `${(b / 1048576).toFixed(1)} MB`;

function die(msg: string): never {
  console.error(`✖ ${msg}`);
  process.exit(1);
}

function mp4sIn(dir: string): string[] {
  if (!existsSync(dir) || !statSync(dir).isDirectory()) die(`Pasta não encontrada: ${dir}`);
  return readdirSync(dir)
    .filter((f) => extname(f).toLowerCase() === ".mp4" && !f.startsWith("."))
    .sort()
    .map((f) => join(dir, f));
}

function measure(file: string): VideoFacts & { name: string; codec: string } {
  const bytes = new Uint8Array(readFileSync(file));
  const info = probeMp4(bytes);
  const compat = playbackCompatibility(info);
  const profile = info.h264Profile !== null ? ` ${H264_PROFILE_LABEL[info.h264Profile] ?? info.h264Profile}` : "";
  return {
    name: basename(file),
    bytes: bytes.length,
    sha256: createHash("sha256").update(bytes).digest("hex"),
    width: info.width,
    height: info.height,
    durationSec: info.durationSec,
    compatible: compat.ok && bytes.length <= MAX_VIDEO_BYTES,
    issues: [...compat.issues, ...(bytes.length > MAX_VIDEO_BYTES ? ["passa de 50 MB"] : [])],
    codec: `${info.videoCodec === "avc1" ? "H.264" : info.videoCodec}${profile} + ${info.audioCodec === "mp4a" ? "AAC" : info.audioCodec ?? "sem áudio"}${info.fastStart ? " · fast start" : ""}`,
  };
}

const hasFfmpeg = () => {
  try {
    execFileSync("ffmpeg", ["-version"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
};

function inspect(dir: string) {
  const files = mp4sIn(dir);
  if (!files.length) die(`Nenhum .mp4 em ${dir}`);
  let total = 0;
  const seen = new Map<string, string>();
  console.log(`Pasta: ${dir}\n`);
  console.log("arquivo            duração   resolução   tamanho    formato                                compatível");
  for (const f of files) {
    try {
      const m = measure(f);
      total += m.bytes;
      const dup = seen.get(m.sha256);
      seen.set(m.sha256, m.name);
      console.log(
        `${m.name.padEnd(18)} ${`${m.durationSec.toFixed(1)} s`.padEnd(9)} ${`${m.width}×${m.height}`.padEnd(11)} ${mb(m.bytes).padEnd(10)} ${m.codec.padEnd(38)} ${m.compatible ? "sim" : `NÃO: ${m.issues.join("; ")}`}${dup ? `  ⚠ igual a ${dup}` : ""}`,
      );
    } catch (e) {
      console.log(`${basename(f).padEnd(18)} ✖ ${(e as Error).message}`);
    }
  }
  console.log(`\nTotal: ${files.length} arquivo(s), ${mb(total)}. Limite por arquivo no Supabase Free: 50 MB; armazenamento total: 1 GB.`);
  console.log(hasFfmpeg() ? "FFmpeg: instalado." : "FFmpeg: não instalado (só necessário para --reencode ou para extrair miniaturas).");
}

function prepare(dir: string) {
  if (!values.out) die("Informe a pasta de saída: --out <pasta> (os originais nunca são alterados).");
  const out = expand(values.out);
  if (resolve(out) === resolve(dir)) die("A pasta de saída precisa ser diferente da pasta dos originais.");
  mkdirSync(join(out, "videos"), { recursive: true });
  mkdirSync(join(out, "thumbnails"), { recursive: true });
  const ff = hasFfmpeg();
  if (values.reencode && !ff) die("--reencode precisa do FFmpeg. Instale (ver docs/VIDEOS_VIRAIS.md) ou rode sem --reencode.");
  for (const f of mp4sIn(dir)) {
    const name = basename(f).toLowerCase();
    const target = join(out, "videos", name);
    if (values.reencode) {
      // H.264 High + AAC, yuv420p, fast start; nunca aumenta a resolução (máx. 720 de largura), mantém a proporção.
      execFileSync("ffmpeg", ["-y", "-i", f, "-c:v", "libx264", "-preset", "slow", "-crf", "23", "-profile:v", "high", "-pix_fmt", "yuv420p", "-vf", "scale='min(720,iw)':-2", "-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart", target], { stdio: "ignore" });
    } else {
      const bytes = new Uint8Array(readFileSync(f));
      const info = probeMp4(bytes);
      if (info.fastStart) copyFileSync(f, target);
      else writeFileSync(target, faststart(bytes));
    }
    const before = statSync(f).size;
    const after = statSync(target).size;
    const thumb = join(out, "thumbnails", name.replace(/\.mp4$/, ".webp"));
    let thumbNote = existsSync(thumb) ? "miniatura já existe" : "sem miniatura";
    if (!existsSync(thumb) && ff) {
      // Quadro representativo (filtro “thumbnail”), ignorando o 1º segundo; WebP compacto.
      execFileSync("ffmpeg", ["-y", "-ss", "1", "-i", target, "-vf", "thumbnail=120,scale=576:-2", "-frames:v", "1", "-c:v", "libwebp", "-quality", "78", thumb], { stdio: "ignore" });
      thumbNote = `miniatura ${Math.round(statSync(thumb).size / 1024)} KB`;
    }
    console.log(`${name.padEnd(18)} ${mb(before)} → ${mb(after)}  ${thumbNote}`);
  }
  console.log(`\nPronto em ${out}. Confira as miniaturas antes de usar. Próximo passo: npm run virais -- check`);
}

function check(): boolean {
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(OFFICIAL, "utf8"));
  } catch (e) {
    return die(`JSON inválido em ${OFFICIAL}: ${(e as Error).message}`);
  }
  const r = parseViralsFile(raw, { isOfficialProduct });
  if (!r.ok) {
    console.log(`✖ ${OFFICIAL}:\n- ${r.errors.join("\n- ")}`);
    return false;
  }
  const errs: string[] = [];
  for (const v of r.file.videos) {
    for (const img of [v.thumbnail, v.product?.image ?? null]) if (img && img.provider === "local" && !existsSync(join("public", img.key))) errs.push(`${v.id}: imagem não encontrada em public/${img.key}`);
  }
  const by = (s: string) => r.file.videos.filter((v) => v.status === s).length;
  console.log(`Vídeos: ${r.file.videos.length} (publicados ${by("publicado")}, revisão ${by("revisao")}, rascunho ${by("rascunho")}, arquivados ${by("arquivado")})`);
  console.log(`Armazenamento dos vídeos: ${mb(r.file.videos.reduce((s, v) => s + v.video.bytes, 0))}`);
  for (const v of r.file.videos) {
    const gaps = viralGaps(v);
    console.log(`  ${v.id}  ${v.status.padEnd(9)} GMV ${v.gmv ? formatGmvCompact(v.gmv.amountCents) : "—"}  ${gaps.length ? `falta: ${gaps.join(", ")}` : "completo"}`);
  }
  if (errs.length) console.log(`\n✖ ${errs.join("\n✖ ")}`);
  else console.log("\n✔ Catálogo válido.");
  return errs.length === 0;
}

function importFile(file: string) {
  const path = expand(file);
  if (!existsSync(path)) die(`Arquivo não encontrado: ${path}`);
  const text = readFileSync(path, "utf8");
  const parsed = path.endsWith(".json") ? rowsFromJson(JSON.parse(text)) : rowsFromCsv(text);
  const dir = values.dir ? expand(values.dir) : null;
  const videos: Record<string, VideoFacts | undefined> = {};
  for (const row of parsed.rows) {
    if (!row.arquivo || row.arquivo === "-") continue;
    const p = dir ? join(dir, row.arquivo) : expand(row.arquivo);
    if (existsSync(p)) {
      try {
        videos[row.arquivo] = measure(p);
      } catch (e) {
        console.log(`✖ ${row.arquivo}: ${(e as Error).message}`);
      }
    }
  }
  const thumbnails: Record<string, string | undefined> = {};
  const productImages: Record<string, string | undefined> = {};
  for (const row of parsed.rows) {
    const id = row.id ?? "";
    const local = `virais/thumbs/${id}.webp`;
    if (existsSync(join("public", local))) thumbnails[id] = local;
    if (row.produto_imagem && row.produto_imagem !== "-") {
      const key = `virais/produtos/${row.produto_imagem}`;
      if (existsSync(join("public", key))) productImages[row.produto_imagem] = key;
    }
  }
  const current = parseViralsFile(JSON.parse(readFileSync(OFFICIAL, "utf8")), { isOfficialProduct });
  if (!current.ok) die(`O catálogo atual está inválido; rode “npm run virais -- check”.`);
  const preview = previewViralImport(parsed.rows, current.file.videos, { videos, thumbnails, productImages, today: new Date().toISOString().slice(0, 10) });
  const errors = [...parsed.errors, ...preview.errors];
  console.log(`Prévia de ${path} (${parsed.rows.length} linha(s)):\n`);
  for (const c of preview.changes) console.log(`  ${c.id.padEnd(12)} ${c.action.padEnd(12)} ${c.fields.join(", ")}`);
  for (const v of preview.videos.filter((x) => preview.changes.some((c) => c.id === x.id))) {
    console.log(`    → ${v.id}: ${v.status} · GMV ${v.gmv ? formatGmvCompact(v.gmv.amountCents) : "—"} · produto ${v.product?.name ?? "—"} · categoria ${v.category ?? "—"} · legenda ${v.caption ? "sim" : "—"}`);
  }
  if (errors.length) {
    console.log(`\n✖ ${errors.length} erro(s); nada foi gravado:\n- ${errors.join("\n- ")}`);
    process.exit(1);
  }
  if (!values.write) {
    console.log("\nPrévia OK. Nada foi gravado. Para gravar: repita com --write.");
    return;
  }
  const file2 = { schemaVersion: 1, updatedAt: new Date().toISOString().slice(0, 10), videos: preview.videos };
  writeFileSync(OFFICIAL, `${JSON.stringify(file2, null, 2)}\n`);
  console.log(`\n✔ Gravado em ${OFFICIAL}. Rode npm run virais -- check e npm test.`);
}

async function upload() {
  const envFile = values["env-file"];
  if (!envFile) die("Informe --env-file (ex.: .env.producao). O CLI não usa variáveis do terminal para evitar enviar ao projeto errado.");
  if (!values.dir) die("Informe --dir com a pasta preparada (contendo videos/).");
  const env = parseEnvFile(readFileSync(envFile, "utf8"), ["NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"]);
  const ref = projectRefFromUrl(env.NEXT_PUBLIC_SUPABASE_URL);
  if (!ref || !env.SUPABASE_SERVICE_ROLE_KEY) die(`${envFile} precisa de NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY.`);
  const current = parseViralsFile(JSON.parse(readFileSync(OFFICIAL, "utf8")), { isOfficialProduct });
  if (!current.ok) die("Catálogo inválido; rode npm run virais -- check.");
  const dir = expand(values.dir);
  const plan = current.file.videos
    .filter((v) => v.video.provider === "supabase")
    .map((v) => ({ v, path: join(dir, "videos", basename(v.video.key)) }));
  console.log(`Projeto Supabase: ${maskRef(ref)} (confira no painel)  ·  bucket: ${DEFAULT_BUCKET} (PRIVADO)\n`);
  let total = 0;
  const problems: string[] = [];
  for (const { v, path } of plan) {
    if (!existsSync(path)) {
      problems.push(`${v.id}: arquivo ausente (${path})`);
      continue;
    }
    const sha = createHash("sha256").update(readFileSync(path)).digest("hex");
    if (sha !== v.video.sha256) problems.push(`${v.id}: o arquivo local é diferente do cadastrado (hash não confere)`);
    total += v.video.bytes;
    console.log(`  ${basename(path).padEnd(18)} → ${v.video.bucket}/${v.video.key}  ${mb(v.video.bytes)}`);
  }
  console.log(`\nTotal: ${plan.length} arquivo(s), ${mb(total)}.`);
  if (problems.length) die(problems.join("\n✖ "));
  if (!values.execute) {
    console.log(`\nPRÉVIA: nada foi enviado. Para enviar (com autorização): --execute --confirm-project ${ref.slice(-4)}`);
    return;
  }
  if (values["confirm-project"] !== ref.slice(-4)) die("Confirmação do projeto não confere (--confirm-project com os 4 últimos caracteres do ref).");
  const { createClient } = await import("@supabase/supabase-js");
  const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL as string, env.SUPABASE_SERVICE_ROLE_KEY as string, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: bucket } = await admin.storage.getBucket(DEFAULT_BUCKET);
  if (!bucket) {
    const { error } = await admin.storage.createBucket(DEFAULT_BUCKET, { public: false, fileSizeLimit: MAX_VIDEO_BYTES, allowedMimeTypes: ["video/mp4", "image/webp", "image/jpeg", "image/png"] });
    if (error) die(`Não foi possível criar o bucket: ${error.message}`);
    console.log(`✔ Bucket ${DEFAULT_BUCKET} criado (privado, 50 MB por arquivo).`);
  } else if (bucket.public) die(`O bucket ${DEFAULT_BUCKET} existe e está PÚBLICO. Torne-o privado no painel antes de enviar.`);
  for (const { v, path } of plan) {
    const { error } = await admin.storage.from(DEFAULT_BUCKET).upload(v.video.key, readFileSync(path), { contentType: "video/mp4", cacheControl: "31536000", upsert: false });
    if (error && !/exists|duplicate/i.test(error.message)) die(`${v.id}: falha no envio (${error.message})`);
    console.log(`  ${error ? "= já existia" : "✔ enviado"}  ${v.video.key}`);
  }
  console.log("\nEnvio concluído. Teste a reprodução com uma conta de aluna antes de publicar.");
}

switch (command) {
  case "inspect":
    inspect(expand(arg ?? "."));
    break;
  case "prepare":
    prepare(expand(arg ?? "."));
    break;
  case "check":
    if (!check()) process.exit(1);
    break;
  case "import":
    if (!arg) die("Informe o arquivo CSV ou JSON.");
    importFile(arg);
    break;
  case "upload":
    await upload();
    break;
  default:
    console.log("Uso: npm run virais -- inspect <pasta> | prepare <pasta> --out <pasta> [--reencode] | check | import <arquivo> [--dir <pasta>] [--write] | upload --env-file <arquivo> --dir <pasta> [--execute --confirm-project XXXX]");
}
