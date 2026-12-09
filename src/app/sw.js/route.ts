import { connection } from "next/server";
import { serviceWorkerScript } from "@/lib/app-update/sw-script";
import { currentBuild } from "@/lib/app-update/version";
import { serviceWorkerEnabled } from "@/lib/app-update/server";

/** Service worker do build publicado (D179). Nunca em cache (cabeçalhos em next.config.ts). */
export async function GET() {
  await connection();
  return new Response(serviceWorkerScript(currentBuild().id, serviceWorkerEnabled()), {
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "no-cache, no-store, must-revalidate, max-age=0",
      "Service-Worker-Allowed": "/",
    },
  });
}
