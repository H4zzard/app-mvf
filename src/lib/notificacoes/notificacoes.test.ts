/** Notificações push (D206): validação do disparo, destino do clique, convite único e o service worker de verdade. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { serviceWorkerScript } from "../app-update/sw-script.ts";
import { DESTINATIONS } from "../navigation/destinations.ts";
import { can, rolesWith } from "../auth/permissions.ts";
import { GESTAO_NAV } from "../admin/gestao-nav.ts";
import { PUSH_APP_TARGETS, parsePushInput, platformFrom, pushPayload, pushSupport, safeExternalUrl, safeInternalPath, shouldPrompt } from "./rules.ts";

const read = (p: string) => readFileSync(p, "utf8");
const base = { title: "Live hoje", body: "Às 20h na Tribo", targetKind: "nenhum", target: "", audience: "todas" };

test("disparo: título e mensagem obrigatórios, com limite; espaços e quebras normalizados", () => {
  const ok = parsePushInput({ ...base, title: "  Live   hoje\n", body: "Às 20h\tna Tribo" });
  assert.ok(ok.ok);
  if (ok.ok) assert.deepEqual(ok.message, { title: "Live hoje", body: "Às 20h na Tribo", url: null, audience: "todas" });
  const bad = parsePushInput({ ...base, title: "x".repeat(66), body: "", audience: "todo mundo" });
  assert.ok(!bad.ok);
  if (!bad.ok) assert.match(bad.errors.join(" "), /65[\s\S]*mensagem[\s\S]*quem recebe/);
});

test("destino: aba da lista, caminho interno seguro ou https externo; nunca javascript, // ou /api", () => {
  const tab = parsePushInput({ ...base, targetKind: "aba", target: "lives" });
  assert.equal(tab.ok && tab.message.url, "/comunidade?canal=lives");
  assert.equal(parsePushInput({ ...base, targetKind: "aba", target: "inexistente" }).ok, false);
  assert.equal(safeInternalPath("/aulas/l-roteiro-que-vende"), "/aulas/l-roteiro-que-vende");
  for (const bad of ["//evil.com", "/\\evil.com", "aulas", "/api/versao", "/auth/confirm", "/com espaço", "javascript:alert(1)"]) assert.equal(safeInternalPath(bad), null, bad);
  assert.equal(safeExternalUrl("https://usenumi.com.br/aluna"), "https://usenumi.com.br/aluna");
  for (const bad of ["http://usenumi.com.br", "javascript:alert(1)", "https://user:senha@x.com", "https://localhost", "ftp://x.com"]) assert.equal(safeExternalUrl(bad), null, bad);
  const ext = parsePushInput({ ...base, targetKind: "externo", target: "https://usenumi.com.br/mentorada" });
  assert.equal(ext.ok && ext.message.url, "https://usenumi.com.br/mentorada");
  assert.equal(parsePushInput({ ...base, targetKind: "talvez" }).ok, false);
});

test("abas do seletor existem no app (destinos da navegação + rotas reais)", () => {
  for (const d of DESTINATIONS) assert.ok(PUSH_APP_TARGETS.some((t) => t.href === d.href), d.href);
  for (const t of PUSH_APP_TARGETS) {
    const path = t.href.split("?")[0];
    assert.ok(existsSync(`src/app/(app)${path}/page.tsx`), t.href);
  }
});

test("conteúdo da notificação: só título, mensagem, destino e marca do disparo (nada da aluna), bem abaixo de 4 KB", () => {
  const p = JSON.parse(pushPayload({ title: "T", body: "B", url: "/aulas" }, 7));
  assert.deepEqual(p, { title: "T", body: "B", url: "/aulas", tag: "mvf-7" });
  assert.ok(pushPayload({ title: "x".repeat(65), body: "y".repeat(240), url: `/${"z".repeat(499)}` }, 1).length < 3000);
});

test("convite: uma vez, só onde dá para aceitar, fora do primeiro acesso; iPhone só com o app instalado", () => {
  const ok = { prompted: false, permission: "default" as const, support: "ok" as const, pathname: "/inicio" };
  assert.equal(shouldPrompt(ok), true);
  assert.equal(shouldPrompt({ ...ok, prompted: true }), false);
  assert.equal(shouldPrompt({ ...ok, permission: "granted" }), false);
  assert.equal(shouldPrompt({ ...ok, permission: "denied" }), false);
  assert.equal(shouldPrompt({ ...ok, support: "ios_instalar" }), false);
  for (const p of ["/jornada", "/jornada/plano", "/onboarding", "/primeiro-acesso"]) assert.equal(shouldPrompt({ ...ok, pathname: p }), false, p);
  const env = { serviceWorker: true, pushManager: true, notification: true, standalone: false };
  assert.equal(pushSupport({ ...env, platform: "iphone" }), "ios_instalar");
  assert.equal(pushSupport({ ...env, standalone: true, platform: "iphone" }), "ok");
  assert.equal(pushSupport({ ...env, platform: "android" }), "ok");
  assert.equal(pushSupport({ ...env, pushManager: false, platform: "computador" }), "sem_suporte");
  assert.equal(platformFrom("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)"), "iphone");
  assert.equal(platformFrom("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 5), "ipad");
  assert.equal(platformFrom("Mozilla/5.0 (Linux; Android 14)"), "android");
  assert.equal(platformFrom("Mozilla/5.0 (Windows NT 10.0)"), "computador");
});

type Handler = (e: Record<string, unknown>) => void;
function worker() {
  const handlers: Record<string, Handler[]> = {};
  const shown: { title: string; options: Record<string, unknown> }[] = [];
  const opened: string[] = [];
  const navigated: string[] = [];
  let windows: { url: string; focus: () => Promise<unknown>; navigate?: (u: string) => Promise<unknown> }[] = [];
  const self = {
    location: { origin: "https://app.exemplo" },
    addEventListener: (t: string, h: Handler) => (handlers[t] ??= []).push(h),
    skipWaiting: () => undefined,
    clients: { claim: async () => undefined, matchAll: async () => windows, openWindow: async (u: string) => void opened.push(u) },
    registration: { showNotification: async (title: string, options: Record<string, unknown>) => void shown.push({ title, options }) },
  };
  new Function("self", "caches", "fetch", "Response", "URL", serviceWorkerScript("B", true))(self, {}, async () => new Response(""), Response, URL);
  async function fire(type: string, event: Record<string, unknown>) {
    const waits: Promise<unknown>[] = [];
    for (const h of handlers[type] ?? []) h({ ...event, waitUntil: (p: Promise<unknown>) => waits.push(p) });
    await Promise.all(waits);
  }
  const push = (data: unknown) => fire("push", { data: { json: () => (typeof data === "string" ? JSON.parse(data) : data), text: () => String(data) } });
  const click = (url: string) => fire("notificationclick", { notification: { close: () => undefined, data: { url } } });
  return { push, click, shown, opened, navigated, setWindows: (w: typeof windows) => (windows = w) };
}

test("service worker: mostra a notificação com o ícone do MVF; destino conferido de novo", async () => {
  const w = worker();
  await w.push({ title: "Live hoje", body: "Às 20h", url: "/comunidade?canal=lives", tag: "mvf-3" });
  assert.equal(w.shown[0].title, "Live hoje");
  assert.equal(w.shown[0].options.icon, "/pwa/mvf-icon-192.png");
  assert.equal(w.shown[0].options.badge, "/pwa/mvf-badge-96.png");
  assert.deepEqual(w.shown[0].options.data, { url: "https://app.exemplo/comunidade?canal=lives" });
  assert.equal(w.shown[0].options.tag, "mvf-3");
  for (const [url, expected] of [
    ["https://usenumi.com.br/aluna", "https://usenumi.com.br/aluna"],
    ["javascript:alert(1)", "https://app.exemplo/inicio"],
    ["//evil.com", "https://app.exemplo/inicio"],
    [null, "https://app.exemplo/inicio"],
  ] as const) {
    await w.push({ title: "x", body: "y", url });
    assert.deepEqual(w.shown.at(-1)!.options.data, { url: expected }, String(url));
  }
  await w.push({});
  assert.equal(w.shown.at(-1)!.title, "MVF");
});

test("service worker: tocar abre o app no destino (reaproveita a janela aberta) ou o link externo", async () => {
  const w = worker();
  await w.click("https://app.exemplo/aulas");
  assert.deepEqual(w.opened, ["https://app.exemplo/aulas"], "sem janela aberta → abre uma");
  const nav: string[] = [];
  const win = { url: "https://app.exemplo/inicio", focus: async () => win, navigate: async (u: string) => void nav.push(u) };
  w.setWindows([win]);
  await w.click("https://app.exemplo/perfil");
  assert.deepEqual(nav, ["https://app.exemplo/perfil"]);
  assert.equal(w.opened.length, 1, "não abre outra janela");
  await w.click("https://usenumi.com.br/aluna");
  assert.deepEqual(w.opened.at(-1), "https://usenumi.com.br/aluna");
});

test("fronteiras: só admin dispara; chave privada e endereços nunca no navegador; ícone de notificação existe", () => {
  assert.deepEqual([...rolesWith("notifications:send")], ["admin"]);
  assert.equal(can(["expert", "support", "moderator"], "notifications:send"), false);
  assert.ok(GESTAO_NAV.some((i) => i.href === "/gestao/notificacoes" && i.permission === "notifications:send"));
  const actions = read("src/app/(gestao)/gestao/notificacoes/actions.ts");
  assert.match(actions, /can\(mode\.roles, "notifications:send"\)/);
  for (const p of ["src/components/notificacoes/push-prompt.tsx", "src/components/notificacoes/push-settings.tsx", "src/components/notificacoes/notifications-admin.tsx", "src/components/notificacoes/push-browser.ts"]) {
    const src = read(p);
    assert.doesNotMatch(src, /notificacoes\/server|MVF_PUSH_PRIVATE_KEY|web-push|supabase|localStorage|NEXT_PUBLIC_/, p);
  }
  assert.doesNotMatch(read("src/lib/notificacoes/server.ts"), /NEXT_PUBLIC_/);
  assert.match(read("src/lib/notificacoes/server.ts"), /^import "server-only";/);
  for (const f of ["public/pwa/mvf-icon-192.png", "public/pwa/mvf-badge-96.png"]) assert.ok(existsSync(f), f);
});

test("privacidade (legal.ts): coleta e fornecedor das notificações declarados", async () => {
  const { DATA_INVENTORY, VENDORS } = await import("../../config/legal.ts");
  assert.ok(DATA_INVENTORY.some((d) => /endereço de notificação/.test(d.data) && /Perfil/.test(d.purpose)));
  assert.ok(VENDORS.some((v) => /notificações/.test(v.name) && /Nunca o seu e-mail/.test(v.receives)));
});
