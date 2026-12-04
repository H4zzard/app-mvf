/**
 * Leitura mínima de MP4 (ISO BMFF) sem FFmpeg. Puro: recebe bytes, devolve fatos medidos.
 *
 * Mede duração, resolução, codecs e se o arquivo tem “fast start” (o índice `moov` antes dos dados
 * `mdat`, o que permite começar a tocar e avançar sem baixar o arquivo inteiro).
 * `faststart()` reordena as caixas SEM recomprimir (mesmos quadros e áudio, offsets corrigidos).
 */

export interface Box {
  type: string;
  start: number;
  /** Tamanho total da caixa (cabeçalho + conteúdo). */
  size: number;
  headerSize: number;
}

export interface Mp4Info {
  brand: string;
  durationSec: number;
  width: number;
  height: number;
  videoCodec: string | null;
  /** Perfil H.264 (66 Baseline, 77 Main, 100 High…), quando houver avcC. */
  h264Profile: number | null;
  audioCodec: string | null;
  fastStart: boolean;
  topLevel: string[];
}

const CONTAINERS = new Set(["moov", "trak", "mdia", "minf", "stbl", "edts", "dinf", "udta"]);

const ascii = (b: Uint8Array, at: number) => String.fromCharCode(b[at], b[at + 1], b[at + 2], b[at + 3]);

export function readBoxes(bytes: Uint8Array, from = 0, to = bytes.length): Box[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const out: Box[] = [];
  let at = from;
  while (at + 8 <= to) {
    let size = view.getUint32(at);
    const type = ascii(bytes, at + 4);
    let headerSize = 8;
    if (size === 1) {
      if (at + 16 > to) throw new Error("mp4: caixa de 64 bits truncada");
      size = Number(view.getBigUint64(at + 8));
      headerSize = 16;
    } else if (size === 0) size = to - at;
    if (size < headerSize || at + size > to) throw new Error(`mp4: caixa “${type}” com tamanho inválido`);
    out.push({ type, start: at, size, headerSize });
    at += size;
  }
  return out;
}

function find(bytes: Uint8Array, parent: Box | null, path: string[]): Box[] {
  const from = parent ? parent.start + parent.headerSize : 0;
  const to = parent ? parent.start + parent.size : bytes.length;
  const level = readBoxes(bytes, from, to).filter((b) => b.type === path[0]);
  if (path.length === 1) return level;
  return level.flatMap((b) => (CONTAINERS.has(b.type) ? find(bytes, b, path.slice(1)) : []));
}

/** Mede um MP4. Lança erro se não for MP4 válido (sem `moov`). */
export function probeMp4(bytes: Uint8Array): Mp4Info {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const top = readBoxes(bytes);
  const ftyp = top.find((b) => b.type === "ftyp");
  const moovIndex = top.findIndex((b) => b.type === "moov");
  const mdatIndex = top.findIndex((b) => b.type === "mdat");
  if (!ftyp || moovIndex < 0) throw new Error("mp4: arquivo sem ftyp/moov (não é um MP4 reproduzível)");
  const moov = top[moovIndex];

  const mvhd = find(bytes, moov, ["mvhd"])[0];
  let durationSec = 0;
  if (mvhd) {
    const c = mvhd.start + mvhd.headerSize;
    const v1 = bytes[c] === 1;
    const timescale = view.getUint32(c + (v1 ? 20 : 12));
    const duration = v1 ? Number(view.getBigUint64(c + 24)) : view.getUint32(c + 16);
    durationSec = timescale ? Math.round((duration / timescale) * 1000) / 1000 : 0;
  }

  let width = 0;
  let height = 0;
  let videoCodec: string | null = null;
  let h264Profile: number | null = null;
  let audioCodec: string | null = null;
  for (const trak of find(bytes, moov, ["trak"])) {
    const hdlr = find(bytes, trak, ["mdia", "hdlr"])[0];
    const handler = hdlr ? ascii(bytes, hdlr.start + hdlr.headerSize + 8) : "";
    const stsd = find(bytes, trak, ["mdia", "minf", "stbl", "stsd"])[0];
    const entryType = stsd && stsd.size >= stsd.headerSize + 16 ? ascii(bytes, stsd.start + stsd.headerSize + 12) : null;
    if (handler === "vide" && !videoCodec) {
      videoCodec = entryType;
      const tkhd = find(bytes, trak, ["tkhd"])[0];
      if (tkhd) {
        const end = tkhd.start + tkhd.size;
        width = Math.round(view.getUint32(end - 8) / 65536);
        height = Math.round(view.getUint32(end - 4) / 65536);
      }
      if (stsd && (entryType === "avc1" || entryType === "avc3")) {
        // VisualSampleEntry: 8 (cabeçalho) + 78 bytes fixos; depois vêm as caixas filhas (avcC…).
        const entryStart = stsd.start + stsd.headerSize + 8;
        const entrySize = view.getUint32(entryStart);
        const avcC = readBoxes(bytes, entryStart + 86, entryStart + entrySize).find((b) => b.type === "avcC");
        if (avcC) h264Profile = bytes[avcC.start + avcC.headerSize + 1];
      }
    } else if (handler === "soun" && !audioCodec) audioCodec = entryType;
  }

  return {
    brand: ascii(bytes, ftyp.start + 8),
    durationSec,
    width,
    height,
    videoCodec,
    h264Profile,
    audioCodec,
    fastStart: mdatIndex < 0 || moovIndex < mdatIndex,
    topLevel: top.map((b) => b.type),
  };
}

/** O arquivo toca em navegadores de celular sem conversão? (H.264 + AAC em MP4). */
export function playbackCompatibility(info: Mp4Info): { ok: boolean; issues: string[] } {
  const issues: string[] = [];
  if (info.videoCodec !== "avc1" && info.videoCodec !== "avc3") issues.push(`vídeo ${info.videoCodec ?? "ausente"} (esperado H.264/avc1)`);
  if (info.h264Profile !== null && ![66, 77, 100].includes(info.h264Profile)) issues.push(`perfil H.264 ${info.h264Profile} (use Baseline, Main ou High)`);
  if (info.audioCodec && info.audioCodec !== "mp4a") issues.push(`áudio ${info.audioCodec} (esperado AAC/mp4a)`);
  if (!info.fastStart) issues.push("sem fast start (rode a preparação para mover o índice para o início)");
  if (!info.width || !info.height) issues.push("resolução não encontrada");
  return { ok: issues.length === 0, issues };
}

/**
 * Move o `moov` para antes do `mdat` (fast start) SEM recomprimir. Corrige os offsets de
 * `stco`/`co64`. Se já estiver em fast start, devolve os mesmos bytes.
 */
export function faststart(bytes: Uint8Array): Uint8Array {
  const top = readBoxes(bytes);
  const moovIndex = top.findIndex((b) => b.type === "moov");
  const mdatIndex = top.findIndex((b) => b.type === "mdat");
  if (moovIndex < 0) throw new Error("mp4: arquivo sem moov");
  if (mdatIndex < 0 || moovIndex < mdatIndex) return bytes;

  const moovBox = top[moovIndex];
  const moov = bytes.slice(moovBox.start, moovBox.start + moovBox.size);
  const delta = moovBox.size;
  const view = new DataView(moov.buffer, moov.byteOffset, moov.byteLength);
  const patch = (parent: Box | null) => {
    const from = parent ? parent.start + parent.headerSize : 0;
    const to = parent ? parent.start + parent.size : moov.length;
    for (const b of readBoxes(moov, from, to)) {
      if (b.type === "moov" || CONTAINERS.has(b.type)) patch(b);
      else if (b.type === "stco" || b.type === "co64") {
        const c = b.start + b.headerSize;
        const count = view.getUint32(c + 4);
        for (let i = 0; i < count; i++) {
          if (b.type === "stco") {
            const next = view.getUint32(c + 8 + i * 4) + delta;
            if (next > 0xffffffff) throw new Error("mp4: offset passa de 4 GB; use FFmpeg (-movflags +faststart)");
            view.setUint32(c + 8 + i * 4, next);
          } else view.setBigUint64(c + 8 + i * 8, view.getBigUint64(c + 8 + i * 8) + BigInt(delta));
        }
      }
    }
  };
  patch(null);

  const parts: Uint8Array[] = [];
  top.forEach((b, i) => {
    if (i === mdatIndex) parts.push(moov);
    if (i !== moovIndex) parts.push(bytes.subarray(b.start, b.start + b.size));
  });
  const out = new Uint8Array(bytes.length);
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

export const H264_PROFILE_LABEL: Record<number, string> = { 66: "Baseline", 77: "Main", 88: "Extended", 100: "High" };
