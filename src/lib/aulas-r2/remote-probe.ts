/**
 * Inspeção REMOTA e LIMITADA de um MP4 (sem baixar o vídeo). Puro: recebe `readRange(início, fim)`
 * (bytes inclusivos, como o cabeçalho HTTP Range) e o tamanho do objeto.
 *
 * Lê só os cabeçalhos das caixas de primeiro nível (16 bytes cada), depois o `ftyp` e o `moov`
 * (o índice, normalmente < 1–2% do arquivo). Mede duração, resolução, codecs e “fast start” com o
 * mesmo leitor dos Vídeos Virais. Limites fixos: nunca lê mais que `maxIndexBytes` nem mais que
 * `maxBoxes` cabeçalhos. Se não der para medir, devolve o motivo (nada é inventado).
 */
import { probeMp4, type Mp4Info } from "../virais/mp4.ts";

export type ReadRange = (start: number, endInclusive: number) => Promise<Uint8Array>;

export interface RemoteProbe {
  ok: true;
  info: Mp4Info;
  /** Bytes efetivamente lidos (prova de que não houve download do vídeo). */
  bytesRead: number;
  moovAt: "inicio" | "fim";
}

export type RemoteProbeResult = RemoteProbe | { ok: false; reason: string; bytesRead: number };

const ascii = (b: Uint8Array, at: number) => String.fromCharCode(b[at], b[at + 1], b[at + 2], b[at + 3]);

export async function probeRemoteMp4(
  readRange: ReadRange,
  objectSize: number,
  opts: { maxIndexBytes?: number; maxBoxes?: number } = {},
): Promise<RemoteProbeResult> {
  const maxIndexBytes = opts.maxIndexBytes ?? 24 * 1024 * 1024;
  const maxBoxes = opts.maxBoxes ?? 64;
  let bytesRead = 0;
  const read = async (s: number, e: number) => {
    const b = await readRange(s, e);
    bytesRead += b.byteLength;
    return b;
  };

  const boxes: { type: string; start: number; size: number }[] = [];
  let at = 0;
  while (at + 8 <= objectSize && boxes.length < maxBoxes) {
    const h = await read(at, Math.min(at + 15, objectSize - 1));
    if (h.byteLength < 8) break;
    const view = new DataView(h.buffer, h.byteOffset, h.byteLength);
    let size = view.getUint32(0);
    const type = ascii(h, 4);
    if (!/^[\x20-\x7e]{4}$/.test(type)) return { ok: false, reason: "não parece MP4 (cabeçalho de caixa inválido)", bytesRead };
    if (size === 1) {
      if (h.byteLength < 16) return { ok: false, reason: "caixa de 64 bits truncada", bytesRead };
      size = Number(view.getBigUint64(8));
    } else if (size === 0) size = objectSize - at;
    if (size < 8 || at + size > objectSize) return { ok: false, reason: `caixa “${type}” com tamanho inválido`, bytesRead };
    boxes.push({ type, start: at, size });
    at += size;
  }

  const ftyp = boxes.find((b) => b.type === "ftyp");
  const moov = boxes.find((b) => b.type === "moov");
  if (!ftyp || !moov) return { ok: false, reason: "sem ftyp/moov no primeiro nível (não é MP4 reproduzível ou está fragmentado)", bytesRead };
  if (ftyp.size + moov.size > maxIndexBytes) return { ok: false, reason: `índice (moov) maior que o limite de leitura (${maxIndexBytes} bytes)`, bytesRead };

  const ftypBytes = await read(ftyp.start, ftyp.start + ftyp.size - 1);
  const moovBytes = await read(moov.start, moov.start + moov.size - 1);
  const joined = new Uint8Array(ftypBytes.byteLength + moovBytes.byteLength);
  joined.set(ftypBytes, 0);
  joined.set(moovBytes, ftypBytes.byteLength);
  try {
    const info = probeMp4(joined);
    const mdat = boxes.find((b) => b.type === "mdat");
    const fastStart = !mdat || moov.start < mdat.start;
    return { ok: true, info: { ...info, fastStart, topLevel: boxes.map((b) => b.type) }, bytesRead, moovAt: fastStart ? "inicio" : "fim" };
  } catch (e) {
    return { ok: false, reason: e instanceof Error ? e.message : "falha ao ler o índice", bytesRead };
  }
}
