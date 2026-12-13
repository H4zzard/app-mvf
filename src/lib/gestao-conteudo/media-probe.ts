import "server-only";
/**
 * Confere um vídeo de aula que a equipe JÁ colocou no bucket privado (D192), com a credencial de LEITURA:
 * tamanho e tipo (1 byte) + duração/resolução lendo só o índice do MP4 (`probeRemoteMp4`, leitura limitada).
 * Nunca envia, baixa inteiro, renomeia, move ou apaga objetos. A chave nunca volta ao navegador além do que a
 * própria equipe digitou; a URL assinada nunca sai deste módulo.
 */
import { readR2Config } from "@/lib/aulas-r2/config";
import { isSafeObjectKey } from "@/lib/aulas-r2/media";
import { presignLessonUrl } from "@/lib/aulas-r2/sign";
import { probeRemoteMp4 } from "@/lib/aulas-r2/remote-probe";
import { RateLimiter } from "@/lib/auth/rate-limit";

const limiter = new RateLimiter(20, 10 * 60_000);

export type ProbeResult =
  | { ok: true; value: { bytes: number; contentType: string | null; durationSec: number | null; width: number | null; height: number | null; verifiedAt: string } }
  | { ok: false; message: string };

export async function probeLessonObject(key: string): Promise<ProbeResult> {
  if (!isSafeObjectKey(key) || !/\.mp4$/i.test(key)) return { ok: false, message: "Informe o caminho exato de um arquivo .mp4 do bucket." };
  const r2 = readR2Config(process.env);
  if (!r2.ok) return { ok: false, message: "O acesso de leitura ao bucket das aulas não está configurado neste ambiente." };
  if (!limiter.take("gestao")) return { ok: false, message: "Muitas conferências seguidas. Espere alguns minutos." };
  let url: string;
  try {
    url = await presignLessonUrl(r2.config, key, 120);
  } catch {
    return { ok: false, message: "Não foi possível conferir agora." };
  }
  const range = async (start: number, end: number) => {
    const res = await fetch(url, { headers: { Range: `bytes=${start}-${end}` }, cache: "no-store", signal: AbortSignal.timeout(15_000) });
    if (res.status !== 206 && res.status !== 200) throw new Error(`status ${res.status}`);
    return { res, bytes: new Uint8Array(await res.arrayBuffer()) };
  };
  try {
    const first = await range(0, 0);
    if (first.res.status === 404) return { ok: false, message: "Arquivo não encontrado no bucket." };
    const total = Number(/\/(\d+)$/.exec(first.res.headers.get("content-range") ?? "")?.[1]);
    if (!Number.isSafeInteger(total) || total <= 0) return { ok: false, message: "Não foi possível ler o tamanho do arquivo." };
    const contentType = first.res.headers.get("content-type");
    const probe = await probeRemoteMp4(async (s, e) => (await range(s, e)).bytes, total);
    return {
      ok: true,
      value: {
        bytes: total,
        contentType,
        durationSec: probe.ok ? Math.round(probe.info.durationSec * 100) / 100 : null,
        width: probe.ok ? probe.info.width : null,
        height: probe.ok ? probe.info.height : null,
        verifiedAt: new Date().toISOString(),
      },
    };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    if (/status 404|status 403/.test(msg)) return { ok: false, message: "Arquivo não encontrado no bucket (confira o caminho exato, com acentos e espaços)." };
    console.error("[gestao] falha ao conferir arquivo", { status: msg.slice(0, 40) });
    return { ok: false, message: "Não foi possível conferir o arquivo agora." };
  }
}
