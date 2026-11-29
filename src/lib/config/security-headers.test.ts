/** Regressão P2-2: cabeçalhos de segurança em todas as rotas. */
import { test } from "node:test";
import assert from "node:assert/strict";
import nextConfig from "../../../next.config.ts";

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
