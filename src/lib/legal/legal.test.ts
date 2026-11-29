/**
 * Páginas legais (lançamento): existem, são públicas, aparecem no login e no Perfil e
 * descrevem o que o app REALMENTE faz. Nada inventado: dado da empresa vazio = “A confirmar”.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { COMPANY, COOKIES, DATA_INVENTORY, LEGAL_PAGES, POLICIES, VENDORS, orConfirm } from "../../config/legal.ts";
import { isPrivatePath } from "../auth/return-to.ts";
import { RETURN_TO_COOKIE } from "../auth/confirm-params.ts";

const read = (f: string) => readFileSync(f, "utf8");
const page = (href: string) => `src/app/(public)${href}/page.tsx`;

test("as quatro páginas existem e são públicas (sem login)", () => {
  assert.deepEqual(LEGAL_PAGES.map((p) => p.href), ["/privacidade", "/termos", "/reembolso", "/cookies"]);
  for (const p of LEGAL_PAGES) {
    assert.ok(existsSync(page(p.href)), p.href);
    assert.equal(isPrivatePath(p.href), false, `${p.href} não pode exigir login`);
    assert.match(read(page(p.href)), /<LegalPage/, p.href);
  }
});

test("links legais em todas as telas públicas (PublicShell) e no Perfil", () => {
  assert.match(read("src/components/auth/public-shell.tsx"), /<LegalLinks \/>/);
  const profile = read("src/components/extras/profile-view.tsx");
  assert.match(profile, /LEGAL_PAGES\.map/);
  assert.match(profile, /id="perfil-legal"/);
});

test("nenhum dado da empresa ou de política é inventado: vazio aparece como “A confirmar”", () => {
  for (const [k, v] of Object.entries({ ...COMPANY, ...POLICIES })) {
    if (v === null) assert.equal(orConfirm(v), "A confirmar", k);
  }
  const all = LEGAL_PAGES.map((p) => read(page(p.href))).join("\n");
  assert.doesNotMatch(all, /\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}/, "CNPJ não pode estar fixo nas páginas");
  assert.doesNotMatch(all, /\b\d+\s*dias\b/, "prazo não pode estar fixo nas páginas (vem de POLICIES)");
  assert.doesNotMatch(all, /(?<!não )garantimos (vendas|ganhos|resultado)|renda garantida/i, "promessa de resultado");
});

test("inventário bate com o código: fornecedores, dados e cookies", () => {
  const deps = Object.keys(JSON.parse(read("package.json")).dependencies);
  assert.ok(deps.some((d) => d.startsWith("@supabase/")));
  const names = VENDORS.map((v) => v.name).join(" ");
  for (const n of ["Supabase", "Vercel", "Kiwify", "DeepSeek", "YouTube", "Vimeo"]) assert.match(names, new RegExp(n), n);
  // A DeepSeek recebe só identificador anônimo (o texto da política precisa dizer isso).
  assert.match(read("src/lib/support-ai/deepseek.ts"), /user_id: anonymousUserId\(/);
  assert.match(VENDORS.find((v) => v.name === "DeepSeek")!.receives, /identificador anônimo/);
  // Vídeos em modo de privacidade (como a política diz).
  const media = read("src/lib/catalog/media.ts");
  assert.match(media, /youtube-nocookie\.com/);
  assert.match(media, /dnt=1/);
  // Cookies: o nome do app é o mesmo do código; só essenciais.
  assert.ok(COOKIES.some((c) => c.name === RETURN_TO_COOKIE));
  assert.ok(COOKIES.every((c) => c.kind === "essencial"));
  assert.match(read("src/app/(public)/login/actions.ts"), /maxAge: 60 \* 60/, "duração de 1 h do mvf_return_to");
  // Sem rastreadores: se algum entrar, a política de cookies e o banner precisam mudar.
  const pkg = read("package.json");
  assert.doesNotMatch(pkg, /@vercel\/analytics|gtag|posthog|mixpanel|hotjar|facebook-pixel|@segment/);
  // Dados: o onboarding e o chat estão descritos.
  const inv = DATA_INVENTORY.map((d) => d.data).join(" ");
  assert.match(inv, /questionário/);
  assert.match(inv, /Conversas com a Nina/);
  // D66: no primeiro acesso o nome é exigido; a política não pode dizer “opcional”.
  assert.match(read("src/components/onboarding/onboarding-flow.tsx"), /!\(firstStep && question\.id === "nome"\)/);
  assert.doesNotMatch(DATA_INVENTORY.find((d) => /chamada/.test(d.data))!.data, /opcional/i);
});

test("Preferências opcionais nunca vêm pré-marcadas", () => {
  assert.match(read("src/components/extras/profile-view.tsx"), /useState\(\{ lives: false, weekly: false \}\)/);
});
