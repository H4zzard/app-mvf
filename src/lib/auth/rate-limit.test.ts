import { test } from "node:test";
import assert from "node:assert/strict";
import { RateLimiter } from "./rate-limit.ts";

test("bloqueia depois do limite e libera quando a janela passa", () => {
  let now = 0;
  const rl = new RateLimiter(2, 1000, () => now);
  assert.equal(rl.take("a"), true);
  assert.equal(rl.take("a"), true);
  assert.equal(rl.take("a"), false);
  now = 1001;
  assert.equal(rl.take("a"), true);
});

test("encher o mapa com chaves novas NÃO desbloqueia quem já estava bloqueado (regressão P2-1)", () => {
  const now = 0;
  const rl = new RateLimiter(1, 60_000, () => now);
  assert.equal(rl.take("vitima"), true);
  assert.equal(rl.take("vitima"), false, "bloqueada");
  for (let i = 0; i < 10_001; i++) rl.take(`ip-${i}`);
  assert.equal(rl.take("vitima"), false, "continua bloqueada depois de 10.001 chaves novas");
});

test("o mapa continua limitado (chaves vencidas e antigas não bloqueadas saem primeiro)", () => {
  let now = 0;
  const rl = new RateLimiter(5, 1000, () => now, 100);
  for (let i = 0; i < 100; i++) rl.take(`velha-${i}`);
  now = 2000; // todas venceram
  for (let i = 0; i < 150; i++) rl.take(`nova-${i}`);
  assert.ok(rl.size <= 100, `tamanho ${rl.size}`);
});
