/**
 * Service worker do app (D179), gerado por build. Regras:
 * - Só arquivos ESTÁTICOS versionados (`/_next/static/…`, imutáveis) vão para o cache
 *   `mvf-static-<build>`. Nada de página, RSC, API, triagem, plano, Gestão, Nina ou dado pessoal.
 * - Navegação vai SEMPRE à rede (nunca bloqueia atualização); sem rede, uma página curta avisa e
 *   recarrega quando a conexão volta. Não promete sincronização offline.
 * - A versão nova espera (`waiting`) até a página pedir (`SKIP_WAITING`) — quem decide é a política
 *   do app, depois de conferir que não há nada sendo salvo.
 * - Ao ativar, apaga só caches `mvf-*` de outros builds. Nunca cookies nem armazenamento do site.
 * Puro: devolve o texto do script.
 */
export const SW_CACHE_PREFIX = "mvf-static-";

const OFFLINE_HTML = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>Sem conexão</title><style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#150a0e;color:#f7ecef;color-scheme:dark;font-family:system-ui,-apple-system,'Segoe UI',sans-serif;padding:24px;box-sizing:border-box;text-align:center}main{max-width:340px}h1{font-size:20px;margin:0 0 8px}p{font-size:15px;line-height:1.5;margin:0 0 20px;opacity:.85}button{min-height:52px;padding:0 20px;border-radius:16px;border:0;background:#b3173b;color:#ffffff;font-size:16px;font-weight:700}</style></head><body><main><h1>Você está sem internet</h1><p>O app abre assim que a conexão voltar. O que você já salvou continua guardado.</p><button type="button" onclick="location.reload()">Tentar de novo</button></main><script>addEventListener("online",function(){location.reload()})</script></body></html>`;

export function serviceWorkerScript(buildId: string, enabled: boolean): string {
  const build = JSON.stringify(buildId);
  if (!enabled) {
    // Interruptor: remove o service worker e os caches do app; a página volta a funcionar sem ele.
    return `/* MVF service worker desligado (${buildId.replace(/\*\//g, "")}) */
self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (event) {
  event.waitUntil((async function () {
    const keys = await caches.keys();
    await Promise.all(keys.filter(function (k) { return k.indexOf("mvf-") === 0; }).map(function (k) { return caches.delete(k); }));
    await self.registration.unregister();
  })());
});
`;
  }
  return `/* MVF service worker — build ${buildId.replace(/\*\//g, "")} */
const BUILD = ${build};
const STATIC_CACHE = ${JSON.stringify(SW_CACHE_PREFIX)} + BUILD;
const OFFLINE_HTML = ${JSON.stringify(OFFLINE_HTML)};

self.addEventListener("install", function () {
  // Não ativa sozinho: espera a página confirmar que não há nada sendo salvo.
});

self.addEventListener("activate", function (event) {
  event.waitUntil((async function () {
    const keys = await caches.keys();
    await Promise.all(keys.filter(function (k) { return k.indexOf("mvf-") === 0 && k !== STATIC_CACHE; }).map(function (k) { return caches.delete(k); }));
    if (self.registration.navigationPreload) { try { await self.registration.navigationPreload.enable(); } catch (e) {} }
    await self.clients.claim();
  })());
});

self.addEventListener("message", function (event) {
  const data = event.data || {};
  if (data.type === "SKIP_WAITING") self.skipWaiting();
  if (data.type === "VERSAO" && event.source) event.source.postMessage({ type: "VERSAO", build: BUILD });
});

function isStaticAsset(url) {
  return url.origin === self.location.origin && url.pathname.indexOf("/_next/static/") === 0;
}

async function staticFirst(request) {
  const cache = await caches.open(STATIC_CACHE);
  const hit = await cache.match(request);
  if (hit) return hit;
  const response = await fetch(request);
  if (response.ok && response.type === "basic") {
    try { await cache.put(request, response.clone()); } catch (e) {}
  }
  return response;
}

async function networkNavigation(event) {
  try {
    const preloaded = await event.preloadResponse;
    if (preloaded) return preloaded;
    return await fetch(event.request);
  } catch (e) {
    return new Response(OFFLINE_HTML, { status: 503, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
  }
}

self.addEventListener("fetch", function (event) {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.mode === "navigate") { event.respondWith(networkNavigation(event)); return; }
  if (isStaticAsset(url)) { event.respondWith(staticFirst(request)); return; }
  // Todo o resto (API, RSC, Server Actions, imagens, versão): direto à rede, sem cache do SW.
});
`;
}
