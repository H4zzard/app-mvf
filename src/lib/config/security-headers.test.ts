/** Regressão P2-2: cabeçalhos de segurança em todas as rotas. */
import { test } from "node:test";
import assert from "node:assert/strict";
import makeConfig from "../../../next.config.ts";

const nextConfig = makeConfig("phase-production-build");

test("todas as rotas recebem os cabeçalhos de segurança", async () => {
  assert.equal(typeof nextConfig.headers, "function", "next.config define headers()");
  const rules = await nextConfig.headers!();
  const all = rules.find((r) => r.source === "/:path*");
  assert.ok(all, "regra para todas as rotas");
  const h = Object.fromEntries(all.headers.map((x) => [x.key.toLowerCase(), x.value]));
  assert.equal(h["x-frame-options"], "DENY");
  assert.match(h["content-security-policy"] ?? "", /frame-ancestors 'none'/);
  assert.equal(h["x-content-type-options"], "nosniff");
  assert.equal(h["referrer-policy"], "strict-origin-when-cross-origin");
  assert.match(h["permissions-policy"] ?? "", /camera=\(\)/);
});

test("D179: service worker e verificação de versão nunca em cache; id do build fora do desenvolvimento", async () => {
  const rules = await nextConfig.headers!();
  for (const source of ["/sw.js", "/api/versao"]) {
    const r = rules.find((x) => x.source === source);
    assert.ok(r, source);
    const h = Object.fromEntries(r.headers.map((x) => [x.key.toLowerCase(), x.value]));
    assert.match(h["cache-control"] ?? "", /no-store/, source);
    assert.equal(h["cdn-cache-control"], "no-store", source);
  }
  assert.equal(typeof nextConfig.deploymentId, "string");
  assert.equal(makeConfig("phase-development-server").deploymentId, undefined);
  assert.equal(makeConfig("phase-production-server").deploymentId, nextConfig.deploymentId, "build e start com o MESMO id");
});

test("D181: na Vercel com Skew Protection o config não define deploymentId (evita build abortado) e a versão do app segue o id do Next", async () => {
  const { execFileSync } = await import("node:child_process");
  const { fileURLToPath } = await import("node:url");
  const cfg = fileURLToPath(new URL("../../../next.config.ts", import.meta.url));
  const run = (env: Record<string, string>) =>
    JSON.parse(
      execFileSync(process.execPath, ["--disable-warning=MODULE_TYPELESS_PACKAGE_JSON", "--input-type=module", "-e", `const m = await import(${JSON.stringify(cfg)}); const c = m.default("phase-production-build"); console.log(JSON.stringify({ d: c.deploymentId ?? null, id: c.env.NEXT_PUBLIC_MVF_BUILD_ID }));`], {
        env: { PATH: process.env.PATH ?? "", HOME: process.env.HOME ?? "", ...env } as unknown as NodeJS.ProcessEnv,
      }).toString(),
    ) as { d: string | null; id: string };
  const vercel = run({ VERCEL: "1", VERCEL_DEPLOYMENT_ID: "dpl_exemplo1", NEXT_DEPLOYMENT_ID: "dpl_exemplo1" });
  assert.equal(vercel.d, null);
  assert.equal(vercel.id, "dpl_exemplo1");
  const semSkew = run({ VERCEL: "1", VERCEL_DEPLOYMENT_ID: "dpl_exemplo2" });
  assert.equal(semSkew.d, null);
  assert.equal(semSkew.id, "dpl_exemplo2");
  const local = run({ MVF_BUILD_ID: "qa-local" });
  assert.equal(local.d, "qa-local");
});
