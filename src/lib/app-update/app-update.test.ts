/**
 * Atualização do app (D179): política, guarda contra laço, falha de arquivo, versão, registro de
 * “em andamento” e o service worker executado num ambiente simulado.
 */
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { afterLoad, allowChunkReload, CHUNK_RELOAD_GAP_MS, decideUpdate, isChunkLoadError, markReloadFor, triedReloadFor, type TabStore, type UpdateFacts } from "./policy.ts";
import { parseVersionInfo, versionLabel } from "./version.ts";
import { busyReasons, registerBusySource, resetBusyForTests, setBusy, whileBusy } from "./busy.ts";
import { serviceWorkerScript, SW_CACHE_PREFIX } from "./sw-script.ts";

const read = (p: string) => readFileSync(fileURLToPath(new URL(`../../../${p}`, import.meta.url)), "utf8");
const tab = (): TabStore => {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
};
const facts = (f: Partial<UpdateFacts>): UpdateFacts => ({ available: true, busy: false, hidden: false, online: true, trigger: "periodica", alreadyTried: false, ...f });

describe("política de atualização", () => {
  test("aplica ao abrir, ao navegar, no botão e em segundo plano; avisa quando está em uso", () => {
    for (const trigger of ["abertura", "navegacao", "manual", "falha_arquivo"] as const) assert.equal(decideUpdate(facts({ trigger })), "aplicar", trigger);
    assert.equal(decideUpdate(facts({ trigger: "retorno", hidden: true })), "aplicar");
    assert.equal(decideUpdate(facts({ trigger: "periodica" })), "avisar", "não recarrega no meio da leitura ou do vídeo");
    assert.equal(decideUpdate(facts({ trigger: "conexao" })), "avisar");
    assert.equal(decideUpdate(facts({ trigger: "verificacao" })), "avisar", "“Verificar atualizações” só mostra; quem aplica é “Atualizar aplicativo”");
    assert.equal(decideUpdate(facts({ available: false })), "nada");
  });
  test("salvando, gerando plano ou vídeo tocando: adia (inclusive no botão)", () => {
    for (const trigger of ["abertura", "manual", "navegacao", "periodica"] as const) assert.equal(decideUpdate(facts({ trigger, busy: true })), "adiar", trigger);
    assert.equal(decideUpdate(facts({ busy: true, hidden: true })), "adiar");
  });
  test("sem conexão: não tenta", () => {
    assert.equal(decideUpdate(facts({ online: false, trigger: "manual" })), "sem_conexao");
  });
  test("sem laço: recarregou para a versão e ela não pegou → o automático para; o botão pode tentar", () => {
    const s = tab();
    markReloadFor(s, "B");
    assert.equal(afterLoad(s, "A"), "normal", "servidor ainda entregou A: marcador fica");
    assert.equal(triedReloadFor(s, "B"), true);
    for (const trigger of ["abertura", "navegacao", "periodica", "retorno"] as const) assert.equal(decideUpdate(facts({ trigger, alreadyTried: true, hidden: true })), "bloqueada", trigger);
    assert.equal(decideUpdate(facts({ trigger: "manual", alreadyTried: true })), "aplicar");
    assert.equal(afterLoad(s, "B"), "atualizado", "pegou: mostra “App atualizado” uma vez");
    assert.equal(afterLoad(s, "B"), "normal");
    assert.equal(triedReloadFor(s, "B"), false);
  });
  test("ChunkLoadError: reconhece e recarrega no máximo uma vez a cada 5 minutos", () => {
    assert.equal(isChunkLoadError({ name: "ChunkLoadError", message: "Loading chunk 123 failed." }), true);
    assert.equal(isChunkLoadError(new TypeError("Failed to fetch dynamically imported module: /_next/static/chunks/a.js")), true);
    assert.equal(isChunkLoadError("Importing a module script failed."), true);
    assert.equal(isChunkLoadError(new Error("Cannot read properties of undefined")), false);
    assert.equal(isChunkLoadError(null), false);
    const s = tab();
    assert.equal(allowChunkReload(s, 1_000_000), true);
    assert.equal(allowChunkReload(s, 1_000_000 + 1000), false, "segunda falha logo depois: não recarrega (sem laço)");
    assert.equal(allowChunkReload(s, 1_000_000 + CHUNK_RELOAD_GAP_MS + 1), true);
  });
});

describe("versão", () => {
  const ok = { build: { id: "dpl_B", commit: "abc1234", builtAt: "2026-12-10T12:00:00.000Z" }, data: { triagem: "t1", metodologia: "m1", motor: "e1", aviso: "a1" }, sw: "ligado" };
  test("resposta do servidor validada; lixo recusado", () => {
    assert.deepEqual(parseVersionInfo(ok), ok);
    assert.equal(parseVersionInfo({ ...ok, sw: "talvez" }), null);
    assert.equal(parseVersionInfo({ ...ok, build: { id: "" } }), null);
    assert.equal(parseVersionInfo("x"), null);
  });
  test("rótulo para a aluna: data + commit, sem id técnico", () => {
    assert.equal(versionLabel({ commit: "abc1234", builtAt: "2026-12-10T12:00:00.000Z" }), "10/12/2026 · abc1234");
    assert.equal(versionLabel({ commit: "sem-git", builtAt: "" }), "sem-git");
  });
  test("versão do app separada das versões de dados; endpoint e SW nunca em cache e fora do Proxy", () => {
    const cfg = read("next.config.ts");
    assert.match(cfg, /deploymentId: nextDeploymentId\(phase\)/);
    assert.match(cfg, /if \(ON_VERCEL \|\| process\.env\.NEXT_DEPLOYMENT_ID\) return undefined;/, "na Vercel o Next/Skew Protection define o id");
    // Sem laço: o id não pode depender do relógio (a configuração é avaliada mais de uma vez fora da Vercel).
    assert.equal((cfg.match(/new Date\(\)/g) ?? []).length, 1);
    assert.match(cfg, /const BUILT_AT = ON_VERCEL \? new Date\(\)\.toISOString\(\)/);
    assert.doesNotMatch(cfg.split("\n").find((l) => l.startsWith("const BUILD_ID"))!, /Date|BUILT_AT/);
    assert.match(cfg, /VERCEL_DEPLOYMENT_ID/);
    assert.match(cfg, /source: "\/sw\.js", headers: \[\.\.\.NO_STORE/);
    assert.match(cfg, /source: "\/api\/versao", headers: NO_STORE/);
    assert.match(read("src/proxy.ts"), /api\/versao\|sw\\\\\.js\$/);
    const server = read("src/lib/app-update/server.ts");
    for (const v of ["TRIAGEM_VERSION", "METHODOLOGY_VERSION", "ENGINE_VERSION", "PRIVACY_NOTICE.version"]) assert.match(server, new RegExp(v.replace(".", "\\.")));
    assert.match(read("src/app/api/versao/route.ts"), /no-store/);
    assert.doesNotMatch(read("src/app/api/versao/route.ts"), /getViewer|cookies\(|supabase/i, "sem sessão nem dado pessoal");
  });
});

describe("registro de “em andamento”", () => {
  test("operações, estados e fontes consultáveis", async () => {
    resetBusyForTests();
    let pending = true;
    const off = registerBusySource("triagem", () => pending);
    assert.deepEqual(busyReasons(), ["triagem"]);
    pending = false;
    assert.deepEqual(busyReasons(), []);
    let release!: () => void;
    const p = whileBusy("geracao", () => new Promise<void>((r) => (release = r)));
    assert.deepEqual(busyReasons(), ["geracao"]);
    release();
    await p;
    assert.deepEqual(busyReasons(), []);
    setBusy("video", true);
    assert.deepEqual(busyReasons(), ["video"]);
    setBusy("video", false);
    off();
    assert.deepEqual(busyReasons(), []);
  });
  test("ligado onde importa: triagem, geração, plano SCALE, plano anterior, Nina", () => {
    const scale = read("src/components/plano-scale/scale-session.ts");
    assert.match(scale, /registerBusySource\("triagem"/);
    assert.match(scale, /whileBusy\("geracao"/);
    assert.match(scale, /whileBusy\("plano_scale"/);
    assert.match(read("src/components/plan/plan-provider.tsx"), /whileBusy\("plano"/);
    assert.match(read("src/components/suporte/chat-view.tsx"), /setBusy\("nina"/);
  });
});

/* ---------- Service worker executado num ambiente simulado ---------- */

type Handler = (e: Record<string, unknown>) => void;
function runWorker(script: string) {
  const handlers: Record<string, Handler[]> = {};
  const stores = new Map<string, Map<string, Response>>();
  const fetched: string[] = [];
  let online = true;
  let skipped = false;
  let unregistered = false;
  const caches = {
    open: async (name: string) => {
      if (!stores.has(name)) stores.set(name, new Map());
      const m = stores.get(name)!;
      return { match: async (r: Request) => m.get(r.url)?.clone(), put: async (r: Request, res: Response) => void m.set(r.url, res) };
    },
    keys: async () => [...stores.keys()],
    delete: async (k: string) => stores.delete(k),
  };
  const self = {
    location: { origin: "https://app.exemplo" },
    addEventListener: (t: string, h: Handler) => (handlers[t] ??= []).push(h),
    skipWaiting: () => void (skipped = true),
    clients: { claim: async () => undefined },
    registration: { unregister: async () => void (unregistered = true), navigationPreload: undefined },
  };
  const fakeFetch = async (r: Request) => {
    if (!online) throw new TypeError("Failed to fetch");
    fetched.push(new URL(r.url).pathname);
    const res = new Response(`ok ${r.url}`, { status: 200 });
    Object.defineProperty(res, "type", { value: "basic" }); // mesma origem, como no navegador
    return res;
  };
  new Function("self", "caches", "fetch", "Response", "URL", script)(self, caches, fakeFetch, Response, URL);
  async function request(path: string, init: { mode?: string; method?: string } = {}) {
    const req = { url: `https://app.exemplo${path}`, method: init.method ?? "GET", mode: init.mode ?? "cors" } as unknown as Request;
    let responded: Promise<Response> | null = null;
    for (const h of handlers.fetch ?? []) h({ request: req, preloadResponse: Promise.resolve(undefined), respondWith: (p: Promise<Response>) => (responded = p) });
    return responded ? await (responded as Promise<Response>) : null;
  }
  async function lifecycle(type: string, data?: unknown) {
    const waits: Promise<unknown>[] = [];
    for (const h of handlers[type] ?? []) h({ data, source: null, waitUntil: (p: Promise<unknown>) => waits.push(p) });
    await Promise.all(waits);
  }
  return { request, lifecycle, stores, fetched, setOnline: (v: boolean) => (online = v), skipped: () => skipped, unregistered: () => unregistered };
}

describe("service worker", () => {
  test("só estáticos versionados no cache; páginas, RSC, API, Gestão, Nina e versão nunca", async () => {
    const w = runWorker(serviceWorkerScript("B", true));
    await w.request("/_next/static/chunks/app.js");
    await w.request("/_next/static/chunks/app.js");
    assert.deepEqual(w.fetched, ["/_next/static/chunks/app.js"], "segundo pedido sai do cache");
    for (const path of ["/api/versao", "/meu-plano?_rsc=abc", "/gestao/alunas/1", "/suporte/chat", "/api/admin/suporte/1/transcricao", "/sw.js"]) {
      assert.equal(await w.request(path), null, `${path} não passa pelo SW`);
    }
    assert.equal(await w.request("/primeiro-acesso", { method: "POST" }), null, "Server Actions nunca");
    assert.deepEqual([...w.stores.keys()], [`${SW_CACHE_PREFIX}B`]);
    assert.equal([...w.stores.get(`${SW_CACHE_PREFIX}B`)!.keys()].every((u) => u.includes("/_next/static/")), true);
  });
  test("navegação sempre na rede; sem rede, página curta que recarrega quando a conexão volta", async () => {
    const w = runWorker(serviceWorkerScript("B", true));
    const online = await w.request("/inicio", { mode: "navigate" });
    assert.match(await online!.text(), /ok https:\/\/app\.exemplo\/inicio/);
    assert.equal([...w.stores.values()].every((m) => ![...m.keys()].some((k) => k.endsWith("/inicio"))), true, "página nunca vai ao cache");
    w.setOnline(false);
    const off = await w.request("/inicio", { mode: "navigate" });
    assert.equal(off!.status, 503);
    const html = await off!.text();
    assert.match(html, /Você está sem internet/);
    assert.match(html, /addEventListener\("online"/);
    assert.doesNotMatch(html, /sincroniz/i, "não promete sincronização offline");
  });
  test("versão nova espera a página; ao ativar apaga só caches mvf de outros builds", async () => {
    const w = runWorker(serviceWorkerScript("B", true));
    await w.lifecycle("install");
    assert.equal(w.skipped(), false, "não ativa sozinho");
    await w.lifecycle("message", { type: "SKIP_WAITING" });
    assert.equal(w.skipped(), true);
    for (const k of [`${SW_CACHE_PREFIX}A`, `${SW_CACHE_PREFIX}B`, "outro-site-cache"]) w.stores.set(k, new Map());
    await w.lifecycle("activate");
    assert.deepEqual([...w.stores.keys()].sort(), [`${SW_CACHE_PREFIX}B`, "outro-site-cache"]);
  });
  test("interruptor MVF_SW=desligado: o SW se remove e apaga só os caches do app", async () => {
    const w = runWorker(serviceWorkerScript("B", false));
    w.stores.set(`${SW_CACHE_PREFIX}A`, new Map());
    w.stores.set("outro", new Map());
    await w.lifecycle("install");
    await w.lifecycle("activate");
    assert.equal(w.unregistered(), true);
    assert.deepEqual([...w.stores.keys()], ["outro"]);
    assert.equal(await w.request("/inicio", { mode: "navigate" }), null);
  });
  test("o cliente não apaga cookies nem armazenamento do site; só caches mvf-", () => {
    const client = read("src/lib/app-update/client.ts").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
    assert.doesNotMatch(client, /localStorage|indexedDB|document\.cookie|sessionStorage\.clear/);
    assert.match(client, /filter\(\(k\) => k\.startsWith\("mvf-"\)\)/);
    assert.match(client, /updateViaCache: "none"/);
  });
});
