import { connection } from "next/server";
import { versionInfo } from "@/lib/app-update/server";

/**
 * Versão publicada (D179): build do app + versões de dados. Sem sessão, sem dado pessoal.
 * Nunca em cache (cabeçalhos aqui e em next.config.ts; fora do Proxy).
 */
export async function GET() {
  await connection();
  return Response.json(versionInfo(), {
    headers: { "Cache-Control": "no-cache, no-store, must-revalidate, max-age=0", "CDN-Cache-Control": "no-store", "Vercel-CDN-Cache-Control": "no-store" },
  });
}
