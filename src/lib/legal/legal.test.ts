/**
 * Páginas legais (lançamento): existem, são públicas, aparecem no login e no Perfil e
 * descrevem o que o app REALMENTE faz. Nada inventado: dado da empresa vazio = “A confirmar”.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { COMPANY, COOKIES, DATA_INVENTORY, LEGAL_PAGES, LEGAL_STATUS, POLICIES, TEAM_ACCESS, VENDORS, orConfirm } from "../../config/legal.ts";
import { PRIVACY_NOTICE } from "../../config/primeiro-acesso.ts";
import { isPrivatePath } from "../auth/return-to.ts";
import { RETURN_TO_COOKIE } from "../auth/confirm-params.ts";

const read = (f: string) => readFileSync(f, "utf8");
const page = (href: string) => `src/app/(public)${href}/page.tsx`;
const page_ = page;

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

/* ------------------------------ MVF SCALE (D172) ------------------------------ */

test("privacidade descreve toda a jornada SCALE (inventário)", () => {
  const inv = DATA_INVENTORY.map((d) => `${d.data} ${d.purpose}`).join(" ");
  for (const re of [
    /nome/, /WhatsApp/, /ocupação/, /faixa de renda pessoal/, /objetivo/, /mora no Brasil ou no exterior/, /situação da conta do TikTok/,
    /seguidores/, /faixa de comissão mensal declarada/, /produtos que tem em casa/, /horas e dia de produção/, /meta de 30 dias/,
    /Nome, @ e bio/, /triagem/, /Histórico de planos/, /progresso/, /Espaço de trabalho/, /diagnóstico de métricas/, /anotações/,
    /Versão e data em que você aceitou o aviso/, /consultas da equipe/,
  ]) assert.match(inv, re, String(re));
});

test("a matriz da política é a mesma do código e do banco (renda pessoal × comissão)", () => {
  const matrix = read("src/lib/auth/permissions.ts");
  const roles = (perm: string) => JSON.parse(new RegExp(`"${perm}": (\\[[^\\]]*\\])`).exec(matrix)![1]) as string[];
  assert.deepEqual(roles("students:read"), [...TEAM_ACCESS.planReaders]);
  assert.deepEqual(roles("students:sensitive"), [...TEAM_ACCESS.sensitiveReaders]);
  const sql = read("supabase/migrations/20261208120000_scale_persistencia.sql");
  assert.match(sql, /has_staff_role\(v_actor, array\['admin', 'support', 'expert'\]\)/);
  assert.match(sql, /if v_team and not private\.has_staff_role\(v_actor, array\['admin'\]\)/);
  assert.match(sql, /insert into public\.admin_audit_log/);
  const page = read(page_("/privacidade"));
  assert.match(page, /TEAM_ACCESS\.planReaders/);
  assert.match(page, /A renda pessoal tem regra diferente da comissão/);
});

test("pendências legais centralizadas em legal.ts (nada de “A confirmar” fixo nas páginas)", () => {
  for (const p of LEGAL_PAGES) assert.doesNotMatch(read(page_(p.href)), /value=\{null\}/, p.href);
  assert.equal(POLICIES.rightsResponseTime === null || typeof POLICIES.rightsResponseTime === "string", true);
});

test("aviso de dados bate com a política e não inventa canal, prazo ou base legal", () => {
  const text = PRIVACY_NOTICE.paragraphs.join(" ");
  assert.match(text, /faixa de comissão/);
  assert.match(text, /renda pessoal e objetivo ficam restritos à administração/);
  assert.match(text, /Administração, suporte e especialistas veem as respostas do plano, inclusive a faixa de comissão/);
  assert.match(text, /O nome, o @ e a bio/);
  assert.match(text, /A Nina, assistente de suporte, não recebe as suas respostas/);
  assert.match(text, /contato informado na política de privacidade/);
  assert.doesNotMatch(text, /https?:|@\w+\.|\b\d+\s*(dias|meses|anos)\b|LGPD|base legal|apagad|exclu/i);
  assert.equal(PRIVACY_NOTICE.policyHref, "/privacidade");
  assert.match(VENDORS.find((v) => v.name === "DeepSeek")!.receives, /nunca as respostas da triagem/);
});

test("dados oficiais informados pelo operador (09/12/2026, D174/D175); o resto continua “A confirmar”", () => {
  assert.equal(COMPANY.legalName, "DG Empreendimentos Digitais LTDA");
  assert.equal(COMPANY.tradeName, "Inva Educação");
  assert.equal(COMPANY.cnpj, "57.691.641/0001-57");
  assert.match(COMPANY.address!, /Avenida Paulista, 1636.*Sala 1504.*Bela Vista, São Paulo\/SP, CEP 01310-200, Brasil/);
  assert.equal(POLICIES.accessDuration, "12 meses");
  assert.equal(POLICIES.refundWindow, "7 dias");
  assert.equal(POLICIES.refundChannel, "invaeducacao@gmail.com");
  assert.match(POLICIES.billingModel!, /Pagamento único.*parcelamento.*Sem renovação automática/);
  // Sem confirmação: encarregado, bases, prazos, transferência e condições não informadas.
  for (const v of [COMPANY.dpoName, COMPANY.dpoChannel, POLICIES.retentionAccountData, POLICIES.retentionSupportConversations, POLICIES.retentionAfterRefund, POLICIES.legalBases, POLICIES.internationalTransfer, POLICIES.jurisdiction, POLICIES.contentUse, POLICIES.prizesRules, POLICIES.rightsResponseTime]) {
    assert.equal(v, null);
  }
  assert.equal(LEGAL_STATUS.draft, true);
  assert.equal(PRIVACY_NOTICE.status, "aguardando_aprovacao");
});

test("canal oficial (D175): WhatsApp confirmado, o mesmo para atendimento e privacidade; reembolso por e-mail", () => {
  const WA = "https://wa.me/5548998138056";
  assert.equal(COMPANY.supportChannel, WA);
  assert.equal(COMPANY.privacyChannel, WA, "privacidade usa o mesmo canal do atendimento");
  assert.equal(COMPANY.supportChannelLabel, "WhatsApp +55 (48) 99813-8056");
  assert.equal(COMPANY.dpoChannel, null, "o canal não é apresentado como o do encarregado");
  // Nenhum outro número de WhatsApp (nem o informado antes, sem o nono dígito).
  const all = [read("src/config/legal.ts"), read("src/config/primeiro-acesso.ts"), ...LEGAL_PAGES.map((p) => read(page(p.href)))].join("\n");
  const numbers = new Set([...all.matchAll(/wa\.me\/(\d+)/g)].map((m) => m[1]));
  assert.deepEqual([...numbers], ["5548998138056"]);
  assert.doesNotMatch(all, /(?<![9])9813-8056|5548981388056/, "número antigo, sem o nono dígito");
  // Páginas mostram o canal como link (nada de valor fixo).
  for (const href of ["/privacidade", "/termos", "/reembolso"]) assert.match(read(page(href)), /href=\{COMPANY\.(supportChannel|privacyChannel)\}/, href);
  // Aviso de dados: o mesmo número, sem link nem prazo.
  assert.match(PRIVACY_NOTICE.paragraphs.join(" "), /WhatsApp \+55 \(48\) 99813-8056, o mesmo contato informado na política de privacidade/);
  assert.equal(PRIVACY_NOTICE.version, "proposta-2026-12-09-v3");
});
