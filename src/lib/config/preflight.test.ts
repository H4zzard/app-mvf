import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { checkEnv, classifySupabaseKey, evaluateAnonRead, evaluateAuthSettings, summarize } from "./preflight.ts";
import { parseConfirmParams } from "../auth/confirm-params.ts";

// JWTs FICTÍCIOS (assinatura inválida), só para classificar o papel declarado.
const fakeJwt = (role: string) =>
  `eyJhbGciOiJIUzI1NiJ9.${Buffer.from(JSON.stringify({ role })).toString("base64url")}.assinatura-ficticia`;

const GOOD_HOMOLOG = {
  NEXT_PUBLIC_SUPABASE_URL: "https://projeto-ficticio.supabase.co",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_ficticia",
  SUPABASE_SERVICE_ROLE_KEY: "sb_secret_ficticia",
  APP_BASE_URL: "https://homolog.exemplo.com.br",
  MVF_SUPPORT_CONTACT_URL: "https://wa.me/5548998138056", // canal oficial da empresa (D175), igual a legal.ts
  KIWIFY_ACCOUNT_ID: "conta-ficticia",
  KIWIFY_CLIENT_ID: "cliente-ficticio",
  KIWIFY_CLIENT_SECRET: "segredo-ficticio",
  KIWIFY_WEBHOOK_TOKEN: "token-ficticio-bem-longo-123",
  KIWIFY_ALLOWED_PRODUCT_IDS: "prod-ficticio-1",
};

describe("preflight de configuração", () => {
  test("ambiente de homologação coerente não tem erros nem avisos", () => {
    const f = checkEnv(GOOD_HOMOLOG, "homologacao");
    assert.deepEqual(summarize(f), { errors: 0, warnings: 0 }, JSON.stringify(f.filter((x) => x.level !== "ok")));
  });

  test("nunca devolve valores das variáveis", () => {
    const text = JSON.stringify(checkEnv(GOOD_HOMOLOG, "homologacao"));
    for (const v of ["sb_secret_ficticia", "segredo-ficticio", "token-ficticio-bem-longo-123", "sb_publishable_ficticia", "conta-ficticia"]) {
      assert.ok(!text.includes(v), `vazou ${v}`);
    }
  });

  test("chave elevada em variável pública é erro", () => {
    const f = checkEnv({ ...GOOD_HOMOLOG, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: fakeJwt("service_role") }, "homologacao");
    assert.ok(f.some((x) => x.level === "error" && x.key === "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"));
    const g = checkEnv({ ...GOOD_HOMOLOG, NEXT_PUBLIC_KIWIFY_TOKEN: "x" }, "homologacao");
    assert.ok(g.some((x) => x.level === "error" && x.key === "NEXT_PUBLIC_KIWIFY_TOKEN"));
  });

  test("homologação exige https público, sem demo, credenciais completas", () => {
    const f = checkEnv(
      { ...GOOD_HOMOLOG, APP_BASE_URL: "http://localhost:3000", MVF_DEMO_MODE: "true", KIWIFY_CLIENT_SECRET: "" },
      "homologacao",
    );
    const errs = f.filter((x) => x.level === "error").map((x) => x.key);
    assert.ok(errs.includes("APP_BASE_URL") && errs.includes("MVF_DEMO_MODE") && errs.includes("KIWIFY_*"));
  });

  test("development sem nada só avisa (área privada fica fechada)", () => {
    assert.equal(summarize(checkEnv({}, "development")).errors, 0);
    assert.ok(summarize(checkEnv({}, "homologacao")).errors >= 3);
  });

  test("classifica chaves do Supabase", () => {
    assert.equal(classifySupabaseKey("sb_publishable_x"), "publishable");
    assert.equal(classifySupabaseKey("sb_secret_x"), "secret");
    assert.equal(classifySupabaseKey(fakeJwt("anon")), "legacy_anon");
    assert.equal(classifySupabaseKey(fakeJwt("service_role")), "legacy_service_role");
    assert.equal(classifySupabaseKey("qualquer"), "unknown");
  });

  test("avaliadores remotos: cadastro aberto e leitura anônima com linhas são erro", () => {
    assert.deepEqual(evaluateAuthSettings({ disable_signup: true, external: { email: true } }).map((f) => f.level), ["ok", "ok"]);
    assert.equal(evaluateAuthSettings({ disable_signup: false, external: { email: true } })[0].level, "error");
    assert.equal(evaluateAnonRead("profiles", 200, []).level, "ok");
    assert.equal(evaluateAnonRead("profiles", 401, { code: "42501" }).level, "ok");
    assert.equal(evaluateAnonRead("profiles", 200, [{ x: 1 }]).level, "error");
    assert.equal(evaluateAnonRead("profiles", 404, { code: "PGRST205" }).level, "error");
  });
});

describe("parâmetros do link mágico", () => {
  test("aceita token_hash com type email/magiclink e code PKCE", () => {
    assert.deepEqual(parseConfirmParams({ token_hash: "abcDEF123_-xyz", type: "email" }), { kind: "token_hash", tokenHash: "abcDEF123_-xyz", type: "email" });
    assert.deepEqual(parseConfirmParams({ code: "codigo-ficticio-123" }), { kind: "code", code: "codigo-ficticio-123" });
  });

  test("recusa type não permitido, token malformado e vazio", () => {
    assert.equal(parseConfirmParams({ token_hash: "abcDEF123", type: "signup" }), null);
    assert.equal(parseConfirmParams({ token_hash: "abc", type: "email" }), null);
    assert.equal(parseConfirmParams({ token_hash: "<script>alert(1)</script>", type: "email" }), null);
    assert.equal(parseConfirmParams({}), null);
  });
});

describe("preflight: MVF SCALE e Gestão real (Etapa 06)", () => {
  const ALL_OK = { methodology: "aprovado", firstAccessVideos: "aprovado", legacyTransition: "aprovado", privacyNotice: "aprovado" } as const;
  const errs = (env: Record<string, string>, target: "homologacao" | "producao" = "homologacao", approvals?: typeof ALL_OK) =>
    checkEnv({ ...GOOD_HOMOLOG, ...env }, target, approvals).filter((f) => f.level === "error").map((f) => f.key);

  test("desligado por padrão, sem erro", () => {
    assert.deepEqual(errs({}), []);
  });
  test("valores desconhecidos são erro (o app trataria como desligado/manter)", () => {
    assert.ok(errs({ MVF_SCALE_MODE: "ligado" }).includes("MVF_SCALE_MODE"));
    assert.ok(errs({ MVF_SCALE_LEGACY: "convidar" }).includes("MVF_SCALE_LEGACY"));
    assert.ok(errs({ MVF_SCALE_ROLLOUT: "sim" }).includes("MVF_SCALE_ROLLOUT"));
    assert.ok(errs({ MVF_GESTAO_MODE: "sim" }).includes("MVF_GESTAO_MODE"));
  });
  test("lancamento com aprovações pendentes é erro; aprovado não", () => {
    assert.ok(errs({ MVF_SCALE_MODE: "lancamento" }, "producao").includes("MVF_SCALE_MODE"));
    assert.deepEqual(errs({ MVF_SCALE_MODE: "lancamento" }, "producao", ALL_OK), []);
    // Igual ao portão: só o aviso de dados pendente já impede o lançamento.
    assert.ok(errs({ MVF_SCALE_MODE: "lancamento" }, "producao", { ...ALL_OK, privacyNotice: "aguardando_aprovacao" } as never).includes("MVF_SCALE_MODE"));
  });
  test("modo persistido sem chave de serviço é erro", () => {
    const { SUPABASE_SERVICE_ROLE_KEY: _omit, ...rest } = GOOD_HOMOLOG;
    void _omit;
    const f = checkEnv({ ...rest, MVF_SCALE_MODE: "homologacao" }, "homologacao");
    assert.ok(f.some((x) => x.level === "error" && x.key === "SUPABASE_SERVICE_ROLE_KEY"));
  });
  test("gestão real junto com painel demonstrativo é erro; nunca imprime valores", () => {
    assert.ok(errs({ MVF_GESTAO_MODE: "real", MVF_ADMIN_DEMO: "true" }).includes("MVF_GESTAO_MODE"));
    const text = JSON.stringify(checkEnv({ ...GOOD_HOMOLOG, MVF_SCALE_MODE: "homologacao", MVF_GESTAO_MODE: "real" }, "homologacao"));
    for (const v of ["sb_secret_ficticia", "segredo-ficticio", "token-ficticio-bem-longo-123", "sb_publishable_ficticia"]) assert.ok(!text.includes(v), `vazou ${v}`);
  });
});

test("produção: prévia de módulos não tem mais efeito (D194, aviso); canal oficial vem de legal.ts (D172)", () => {
  const prod = { NODE_ENV: "production", NEXT_PUBLIC_SUPABASE_URL: "https://exemplo.supabase.co", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_x", SUPABASE_SERVICE_ROLE_KEY: "x", APP_BASE_URL: "https://app.exemplo.com" };
  const r = checkEnv({ ...prod, MVF_PREVIEW_MODULES: "all" }, "producao");
  assert.ok(r.some((c) => c.key === "MVF_PREVIEW_MODULES" && c.level === "warn"));
  assert.equal(checkEnv(prod, "producao").find((c) => c.key === "legal.ts › supportChannel"), undefined, "canal oficial definido (D175)");
  const same = checkEnv({ ...prod, MVF_SUPPORT_CONTACT_URL: "https://wa.me/5548998138056" }, "producao").filter((c) => c.key === "MVF_SUPPORT_CONTACT_URL");
  assert.deepEqual(same, [], "URL de produção igual ao canal oficial: sem aviso");
  const other = checkEnv({ ...prod, MVF_SUPPORT_CONTACT_URL: "https://exemplo.com.br/suporte" }, "producao");
  assert.ok(other.some((c) => c.key === "MVF_SUPPORT_CONTACT_URL" && c.level === "warn"), "URL diferente do canal oficial");
});

test("preflight com a configuração final de produção (A7 = manter, D175)", () => {
  const ALL_OK = { methodology: "aprovado", firstAccessVideos: "aprovado", legacyTransition: "aprovado", privacyNotice: "aprovado" } as const;
  const FINAL = { ...GOOD_HOMOLOG, MVF_SUPPORT_CONTACT_URL: "https://wa.me/5548998138056", MVF_SCALE_MODE: "lancamento", MVF_SCALE_ROLLOUT: "todas", MVF_SCALE_LEGACY: "manter", MVF_GESTAO_MODE: "real" };
  const scaleKeys = (f: ReturnType<typeof checkEnv>) => f.filter((c) => c.key.startsWith("MVF_SCALE_LEGACY"));
  // Aceita manter: só “ok”.
  assert.deepEqual(scaleKeys(checkEnv(FINAL, "producao", ALL_OK)).map((c) => c.level), ["ok"]);
  // Hoje (aviso de dados pendente no Git): o lançamento continua bloqueado pelo preflight.
  assert.ok(checkEnv(FINAL, "producao").some((c) => c.key === "MVF_SCALE_MODE" && c.level === "error"), "privacyNotice pendente");
  // Convite sem nova decisão: erro em produção.
  assert.equal(scaleKeys(checkEnv({ ...FINAL, MVF_SCALE_LEGACY: "convite" }, "producao", ALL_OK))[0].level, "error");
  // Vazio: o app usa manter, mas a produção deve declarar.
  const { MVF_SCALE_LEGACY: _x, ...noLegacy } = FINAL;
  void _x;
  assert.equal(scaleKeys(checkEnv(noLegacy, "producao", ALL_OK))[0].level, "warn");
  // Convite seria aceito só com uma decisão futura registrada.
  assert.deepEqual(scaleKeys(checkEnv({ ...FINAL, MVF_SCALE_LEGACY: "convite" }, "producao", ALL_OK, "convite")).map((c) => c.level), ["ok"]);
});

test("aulas no R2 (D183): modo, credencial de leitura e escrita fora da hospedagem — sem exibir valores", () => {
  const base = { NEXT_PUBLIC_SUPABASE_URL: "https://exemplo.supabase.co", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_x" };
  const r2 = { R2_ACCOUNT_ID: "0123456789abcdef0123456789abcdef", R2_BUCKET_NAME: "mvf-aulas", R2_READ_ACCESS_KEY_ID: "id-leitura", R2_READ_SECRET_ACCESS_KEY: "segredo-leitura" };
  assert.ok(checkEnv(base, "producao").some((f) => f.level === "warn" && f.key === "R2_READ_ACCESS_KEY_ID"), "padrão liberado sem R2: aviso");
  const on = checkEnv({ ...base, MVF_AULAS: "liberado" }, "producao");
  assert.ok(on.some((f) => f.level === "error" && f.key === "R2_READ_ACCESS_KEY_ID"));
  const ok = checkEnv({ ...base, ...r2, MVF_AULAS: "equipe" }, "producao");
  assert.ok(ok.some((f) => f.level === "ok" && f.key === "R2_READ_ACCESS_KEY_ID"));
  assert.ok(!JSON.stringify(ok).includes("segredo-leitura") && !JSON.stringify(ok).includes("id-leitura"));
  const write = checkEnv({ ...base, ...r2, R2_UPLOAD_SECRET_ACCESS_KEY: "escrita" }, "producao");
  assert.ok(write.some((f) => f.level === "error" && f.key === "R2_UPLOAD_SECRET_ACCESS_KEY"));
  assert.ok(checkEnv({ ...base, MVF_AULAS: "todas" }, "producao").some((f) => f.level === "error" && f.key === "MVF_AULAS"));
  assert.ok(checkEnv({ ...base, ...r2, MVF_AULAS_MODE: "desligado" }, "producao").some((f) => f.level === "warn" && f.key === "MVF_AULAS_MODE"), "variável antiga: sem efeito");
});
