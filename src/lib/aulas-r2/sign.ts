/**
 * Assinatura de URL temporária (S3 presign, GET) com a credencial de LEITURA do R2.
 * Sem `server-only` para que a CLI de teste use o MESMO código; quem chama no app é só `server.ts`.
 * O navegador baixa o vídeo direto do R2 (com HTTP Range): nenhum byte de vídeo passa pela Vercel.
 */
import { GetObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { R2ReadConfig } from "./config.ts";

let cached: { sig: string; client: S3Client } | null = null;

function clientFor(cfg: R2ReadConfig): S3Client {
  const sig = `${cfg.endpoint}|${cfg.accessKeyId}`;
  if (cached?.sig === sig) return cached.client;
  const client = new S3Client({
    region: "auto",
    endpoint: cfg.endpoint,
    credentials: { accessKeyId: cfg.accessKeyId, secretAccessKey: cfg.secretAccessKey },
  });
  cached = { sig, client };
  return client;
}

export async function presignLessonUrl(cfg: R2ReadConfig, key: string, ttlSec: number): Promise<string> {
  const cmd = new GetObjectCommand({
    Bucket: cfg.bucket,
    Key: key,
    // Nada de cache compartilhado (CDN/proxy) da resposta privada; o navegador pode reaproveitar o
    // que já baixou durante a sessão. O service worker do app nem vê esta origem (só a própria).
    ResponseCacheControl: "private, max-age=0, no-transform",
    ResponseContentType: "video/mp4",
  });
  return getSignedUrl(clientFor(cfg), cmd, { expiresIn: ttlSec });
}
