/**
 * MVF SCALE — Etapa 06 (persistência e ativação): portão do servidor, ida e volta do rascunho e
 * proteções estáticas. Os testes contra Postgres real ficam em supabase/tests/scale*.test.ts.
 * Dados fictícios.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { decideScaleGate, scaleEnvMode, type ScaleGateFacts } from "./activation.ts";
import { draftPayload, parseDraft, restoreFirstAccess } from "./commands.ts";
import { isStaleDevice } from "./db-store.ts";
import { initialFirstAccessState, reduceFirstAccess, type FirstAccessState } from "../triagem/flow.ts";
import { SCENARIOS } from "../triagem/scenarios.ts";
import { PRIVACY_NOTICE } from "../../config/primeiro-acesso.ts";
import { SCALE_APPROVALS, SCALE_LEGACY_DECISION } from "../../config/scale-lancamento.ts";

const APPROVED = { methodology: "aprovado", firstAccessVideos: "aprovado", legacyTransition: "aprovado", privacyNotice: "aprovado" } as const;

const facts = (over: Partial<ScaleGateFacts> = {}): ScaleGateFacts => ({
  env: { NODE_ENV: "production", MVF_SCALE_MODE: "homologacao" },
  viewer: "member",
  serverStore: true,
  schemaVersion: 1,
  expectedSchemaVersion: 1,
  cohort: { enabled: true },
  hasLegacyPlan: false,
  hasScaleData: false,
  approvals: { ...SCALE_APPROVALS, privacyNotice: PRIVACY_NOTICE.status },
  legacyDecision: SCALE_LEGACY_DECISION,
  ...over,
});

/* ------------------------------- Portão -------------------------------- */

test("portão: sem MVF_SCALE_MODE em produção = desligado, mesmo com flags de demo", () => {
  const g = decideScaleGate(facts({ env: { NODE_ENV: "production", MVF_DEMO_MODE: "true", MVF_TRIAGEM_OFICIAL: "true" } }));
  assert.equal(g.mode, "desligado");
  assert.equal(scaleEnvMode({ MVF_SCALE_MODE: "ligado" }), "desligado", "valor desconhecido = desligado");
  assert.equal(scaleEnvMode({ MVF_SCALE_MODE: " lancamento " }), "lancamento");
});

test("portão: desenvolvimento local continua em memória (Etapas 01–05)", () => {
  const g = decideScaleGate(facts({ env: { NODE_ENV: "development", MVF_DEMO_MODE: "true" }, viewer: "demo" }));
  assert.deepEqual(g, { mode: "memoria", allowVideoSimulation: true });
  assert.equal(decideScaleGate(facts({ env: { NODE_ENV: "development" }, viewer: "member" })).mode, "desligado");
});

test("portão: cada requisito do modo persistido falha fechado", () => {
  assert.equal(decideScaleGate(facts({ viewer: "outro" })).mode, "desligado", "sem sessão/matrícula");
  assert.equal(decideScaleGate(facts({ viewer: "demo" })).mode, "desligado", "demo nunca grava no banco");
  assert.equal(decideScaleGate(facts({ serverStore: false })).mode, "desligado", "sem chave de servidor");
  assert.equal(decideScaleGate(facts({ schemaVersion: null })).mode, "desligado", "migration ausente");
  assert.equal(decideScaleGate(facts({ schemaVersion: 2 })).mode, "desligado", "migration em outra versão");
  assert.equal(decideScaleGate(facts({ cohort: null })).mode, "desligado", "fora do grupo de homologação");
  assert.equal(decideScaleGate(facts({ cohort: { enabled: false } })).mode, "desligado", "grupo desativado");
});

test("portão: homologação liga só para o grupo e lista as pendências para a equipe", () => {
  const g = decideScaleGate(facts());
  assert.equal(g.mode, "persistido");
  if (g.mode !== "persistido") return;
  assert.equal(g.allowVideoSimulation, false, "simulação de vídeo nunca no banco real");
  assert.ok(g.pending.length > 0, "aprovações pendentes aparecem");
});

test("portão: lançamento exige TODAS as aprovações e grupo (ou abertura explícita)", () => {
  const env = { NODE_ENV: "production", MVF_SCALE_MODE: "lancamento" };
  assert.equal(decideScaleGate(facts({ env })).mode, "desligado", "aprovações pendentes bloqueiam");
  assert.equal(decideScaleGate(facts({ env, approvals: APPROVED, cohort: null })).mode, "desligado", "fora do grupo");
  const ok = decideScaleGate(facts({ env, approvals: APPROVED }));
  assert.equal(ok.mode, "persistido");
  assert.equal(ok.mode === "persistido" && ok.pending.length, 0);
  assert.equal(decideScaleGate(facts({ env: { ...env, MVF_SCALE_ROLLOUT: "todas" }, approvals: APPROVED, cohort: null })).mode, "persistido");
});

test("portão: hoje (aprovações pendentes no Git) o lançamento não liga para ninguém", () => {
  const g = decideScaleGate(facts({ env: { NODE_ENV: "production", MVF_SCALE_MODE: "lancamento", MVF_SCALE_ROLLOUT: "todas" } }));
  assert.equal(g.mode, "desligado");
});

test("portão: alunas antigas — manter (decisão A7, D175); convite só com decisão E variável", () => {
  assert.equal(SCALE_LEGACY_DECISION, "manter", "decisão aprovada");
  assert.equal(SCALE_APPROVALS.legacyTransition, "aprovado");
  assert.equal(decideScaleGate(facts({ hasLegacyPlan: true })).mode, "desligado", "padrão: fluxo antigo");
  const conviteEnv = { NODE_ENV: "production", MVF_SCALE_MODE: "homologacao", MVF_SCALE_LEGACY: "convite" };
  assert.equal(decideScaleGate(facts({ hasLegacyPlan: true, env: conviteEnv })).mode, "desligado", "a variável sozinha não liga o convite");
  assert.equal(decideScaleGate(facts({ hasLegacyPlan: true, legacyDecision: "convite" })).mode, "desligado", "a decisão sozinha também não");
  const invite = decideScaleGate(facts({ hasLegacyPlan: true, env: conviteEnv, legacyDecision: "convite" }));
  assert.equal(invite.mode === "persistido" && invite.invite, true, "convite segue implementado para uma decisão futura");
  const started = decideScaleGate(facts({ hasLegacyPlan: true, hasScaleData: true }));
  assert.equal(started.mode === "persistido" && started.invite, false, "quem aceitou segue no plano novo");
});

/* --------------------------- Rascunho: ida e volta --------------------------- */

const AT = "2026-12-08T10:00:00.000Z";

function filled(answers: Record<string, string | string[]>): FirstAccessState {
  let s = initialFirstAccessState();
  s = reduceFirstAccess(s, { type: "consent", accepted: true, at: AT });
  for (const [field, value] of Object.entries(answers)) s = reduceFirstAccess(s, { type: "answer", field: field as never, value });
  return { ...s, cursor: "revisao" };
}

test("rascunho: o que vai e volta do servidor reconstrói a mesma tela", () => {
  const s = filled(SCENARIOS.D_ja_vende as Record<string, string | string[]>);
  const d = parseDraft(draftPayload(s));
  assert.ok(d);
  const back = restoreFirstAccess({
    status: "draft",
    answers: d.answers,
    team: d.team,
    setup: d.setup,
    videos: d.videos,
    cursor: d.cursor,
    privacyVersion: PRIVACY_NOTICE.version,
    privacyAckAt: AT,
    updatedAt: AT,
  });
  assert.deepEqual(back.answers, s.answers);
  assert.equal(back.cursor, "revisao");
  assert.deepEqual(back.consent, { noticeVersion: PRIVACY_NOTICE.version, acceptedAt: AT });
});

test("rascunho: triagem entregue volta concluída; aviso de outra versão precisa ser aceito de novo", () => {
  const s = filled(SCENARIOS.D_ja_vende as Record<string, string | string[]>);
  const d = parseDraft(draftPayload(s))!;
  const stored = { status: "completed" as const, answers: d.answers, team: d.team, setup: d.setup, videos: d.videos, cursor: d.cursor, privacyVersion: PRIVACY_NOTICE.version, privacyAckAt: AT, updatedAt: AT };
  const done = restoreFirstAccess(stored);
  assert.equal(done.cursor, "concluida");
  assert.ok(done.submission);
  const old = restoreFirstAccess({ ...stored, privacyVersion: "versao-antiga" });
  assert.equal(old.consent, null);
  assert.notEqual(old.cursor, "concluida", "sem aceite válido não entrega");
});

test("rascunho: tela que não existe mais no fluxo volta para a revisão; simulação de vídeo não é aceita como ‘pulado’", () => {
  const back = restoreFirstAccess({ status: "draft", answers: {}, team: null, setup: null, videos: {}, cursor: "pergunta:inexistente" as never, privacyVersion: null, privacyAckAt: null, updatedAt: AT });
  assert.equal(back.cursor, "revisao");
  assert.equal(back.videos.boas_vindas, "pendente");
});

test("rascunho guardado com pergunta removida ou opção que deixou de existir: descarta só essas e não trava (D178/§7)", () => {
  const s = filled(SCENARIOS.D_ja_vende as Record<string, string | string[]>);
  const d = parseDraft(draftPayload(s))!;
  const first = "publica";
  const answers = { ...d.answers, pergunta_removida: "sim", [first]: "opcao-que-nao-existe-mais" } as never;
  const back = restoreFirstAccess({ status: "draft", answers, team: d.team, setup: d.setup, videos: d.videos, cursor: d.cursor, privacyVersion: PRIVACY_NOTICE.version, privacyAckAt: AT, updatedAt: AT });
  assert.equal("pergunta_removida" in back.answers, false, "pergunta removida não volta");
  const expected = { ...s.answers } as Record<string, unknown>;
  const kept = back.answers as Record<string, unknown>;
  assert.equal(kept[first], undefined, "opção inexistente vira pergunta a responder de novo");
  for (const k of Object.keys(expected)) if (k !== first) assert.deepEqual(kept[k], expected[k], `${k} preservada`);
  assert.ok(parseDraft(draftPayload({ ...s, answers: back.answers })), "o rascunho restaurado volta a ser aceito pelo servidor");
});

test("aparelho antigo depois de um reinício (D178): conta nunca reiniciada não muda nada", () => {
  assert.equal(isStaleDevice({ recordBase: 0 }, undefined), false);
  assert.equal(isStaleDevice({ recordBase: 0 }, 3), false);
  assert.equal(isStaleDevice({ recordBase: 5 }, undefined), true, "código antigo sem revisão é recusado");
  assert.equal(isStaleDevice({ recordBase: 5 }, 5), true, "revisão do plano arquivado é recusada");
  assert.equal(isStaleDevice({ recordBase: 5 }, 4), true);
  assert.equal(isStaleDevice({ recordBase: 5 }, 6), false, "plano novo segue normal");
});

/* ------------------------------ Proteções ------------------------------ */

const root = fileURLToPath(new URL("../../", import.meta.url));
const read = (rel: string) => readFileSync(join(root, rel), "utf8");
const code = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

function allSourceFiles(): string[] {
  const out: string[] = [];
  const walk = (dir: string) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, e.name);
      if (e.isDirectory()) walk(full);
      else if (/\.(ts|tsx)$/.test(e.name)) out.push(full.slice(root.length).split(sep).join("/"));
    }
  };
  walk(root);
  return out;
}

test("nenhum componente de cliente importa servidor, service role ou o adaptador do banco", () => {
  for (const rel of allSourceFiles()) {
    const src = read(rel);
    if (!/^\s*["']use client["']/.test(src)) continue;
    assert.ok(!/plano-scale\/(server|db-store)|supabase\/admin|SUPABASE_SERVICE_ROLE/.test(src), `${rel} importa código de servidor`);
  }
});

test("módulos novos: sem localStorage, sem NEXT_PUBLIC_, sem relógio no núcleo puro", () => {
  for (const rel of ["lib/plano-scale/commands.ts", "lib/plano-scale/db-store.ts", "lib/plano-scale/activation.ts", "lib/plano-scale/boot.ts", "components/plano-scale/scale-session.ts", "components/plano-scale/sync-status.tsx", "app/(app)/meu-plano/scale/actions.ts", "lib/plano-scale/server.ts"]) {
    assert.ok(!/localStorage|sessionStorage|NEXT_PUBLIC_/.test(code(read(rel))), rel);
  }
  for (const rel of ["lib/plano-scale/commands.ts", "lib/plano-scale/db-store.ts", "lib/plano-scale/activation.ts", "lib/plano-scale/boot.ts"]) {
    assert.ok(!/new Date|Date\.now|fetch\(|Math\.random/.test(code(read(rel))), `${rel} deve ser puro`);
  }
});

test("Server Actions: reautorizam sempre e nunca recebem usuária, plano ou data do navegador", () => {
  const src = code(read("app/(app)/meu-plano/scale/actions.ts"));
  const fns = [...src.matchAll(/export async function (\w+)\(([^)]*)\)/g)];
  assert.ok(fns.length >= 3);
  for (const [, name, params] of fns) {
    assert.ok(!/\b(userId|user_id|plan\w*|input|at|now)\b/i.test(params), `${name}(${params})`);
    const body = src.slice(src.indexOf(`export async function ${name}`));
    const firstLines = body.slice(0, body.indexOf("\n}"));
    assert.match(firstLines, /await authorizeScaleAction\(\)/, `${name} reautoriza`);
    assert.match(firstLines, /new Date\(\)\.toISOString\(\)/, `${name} usa a hora do servidor`);
  }
});

test("sessão: sem troca silenciosa para memória quando o servidor falha", () => {
  const src = code(read("components/plano-scale/scale-session.ts"));
  // No modo servidor, falhas devolvem mensagem e nunca chamam o armazenamento em memória.
  const serverBranch = src.slice(src.indexOf('if (snapshot.backend === "servidor") {\n    if (!local.changed)'), src.indexOf("if (local.changed) {"));
  assert.ok(serverBranch.length > 0);
  assert.ok(!/store\.saveRecord/.test(serverBranch));
  assert.match(src, /status: "erro"/);
});

test("migration SCALE: sem política permissiva e sem privilégio para a aluna (verificação textual)", () => {
  const sql = readFileSync(fileURLToPath(new URL("../../../supabase/migrations/20261208120000_scale_persistencia.sql", import.meta.url)), "utf8");
  assert.ok(!/create policy/i.test(sql));
  assert.ok(!/grant[^;]*to[^;]*\banon\b/i.test(sql));
  // Para authenticated, só as funções da gestão (que conferem o papel no banco e auditam).
  for (const g of sql.match(/grant[^;]*to[^;]*\bauthenticated\b[^;]*;/gi) ?? []) {
    assert.match(g, /scale_admin_(list|detail)|private\.has_staff_role/, g);
  }
  assert.ok(!/drop table|truncate|delete from/i.test(sql), "nada destrutivo");
});

test("sessão: variáveis usadas na leitura inicial são declaradas antes dela (sem erro de inicialização)", () => {
  const src = read("components/plano-scale/scale-session.ts");
  const init = src.indexOf('if (typeof window !== "undefined")');
  assert.ok(init > 0);
  for (const v of ["let pendingDraft", "let saving", "let timer", "let triageRevision", "let owner", "let ingestedSeq"]) {
    const at = src.indexOf(v);
    assert.ok(at > 0 && at < init, `${v} depois da leitura inicial`);
  }
});

test("mídia e materiais privados: fora do Git, fora da Vercel e sem vídeo versionado em public/", () => {
  const repo = fileURLToPath(new URL("../../../", import.meta.url));
  const gitignore = readFileSync(join(repo, ".gitignore"), "utf8");
  const vercelignore = readFileSync(join(repo, ".vercelignore"), "utf8");
  for (const p of ["/modulos/", "/Modulos/", "/produtos/", "/public/media-local/"]) {
    assert.ok(gitignore.includes(p), `.gitignore sem ${p}`);
    assert.ok(vercelignore.includes(p), `.vercelignore sem ${p}`);
  }
  assert.match(vercelignore, /^\.env\*$/m);
  const media: string[] = [];
  const walk = (dir: string) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, e.name);
      if (e.isDirectory()) {
        if (full.endsWith(join("public", "media-local"))) continue; // ignorado (só demo local)
        walk(full);
      } else if (/\.(mp4|mov|webm|m4v|mp3|m4a)$/i.test(e.name)) media.push(full.slice(repo.length));
    }
  };
  walk(join(repo, "public"));
  assert.deepEqual(media, [], "vídeo/áudio pago não pode ficar em public/");
});

test("telas da aluna: nota interna (desenvolvimento, “a validar”, prévia) só atrás de condição de prévia", () => {
  const root = fileURLToPath(new URL("../../", import.meta.url));
  const walk = (d: string): string[] =>
    readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : e.name.endsWith(".tsx") ? [join(d, e.name)] : []));
  const INTERNAL = /Ambiente de desenvolvimento|\(desenvolvimento\)|só no desenvolvimento|a validar|antes da produção|Prévia para a equipe|Desenvolvimento:/;
  const GUARD = /preview|memoria|memory|allowSimulation|simulado/;
  const leaks: string[] = [];
  for (const dir of ["components/plano-scale", "components/dashboard", "components/primeiro-acesso"]) {
    for (const f of walk(join(root, dir))) {
      const lines = readFileSync(f, "utf8").split("\n");
      lines.forEach((l, i) => {
        if (!INTERNAL.test(l) || /^\s*(\/\/|\*|\/\*)/.test(l)) return;
        if (!lines.slice(Math.max(0, i - 3), i + 1).some((x) => GUARD.test(x))) leaks.push(`${f.slice(root.length)}:${i + 1}`);
      });
    }
  }
  assert.deepEqual(leaks, []);
});

test("configuração final de produção (Vercel): lancamento + todas + manter (D175)", () => {
  const env = { NODE_ENV: "production", MVF_SCALE_MODE: "lancamento", MVF_SCALE_ROLLOUT: "todas", MVF_SCALE_LEGACY: "manter", MVF_GESTAO_MODE: "real" };
  const prod = (over: Partial<ScaleGateFacts> = {}) => decideScaleGate(facts({ env, cohort: null, ...over }));
  // Hoje (aprovações reais do repositório): enquanto houver pendência, ninguém entra (falha fechada).
  const pendingNow = Object.values({ ...SCALE_APPROVALS, privacyNotice: PRIVACY_NOTICE.status }).some((s) => s !== "aprovado");
  if (pendingNow) assert.deepEqual(prod(), { mode: "desligado", reason: "aprovações pendentes para o lançamento" });
  // Com tudo aprovado:
  const ok = (over: Partial<ScaleGateFacts> = {}) => prod({ approvals: APPROVED, ...over });
  assert.deepEqual(ok(), { mode: "persistido", envMode: "lancamento", allowVideoSimulation: false, invite: false, pending: [] }, "aluna nova, sem cadastro individual");
  assert.deepEqual(ok({ hasLegacyPlan: true }), { mode: "desligado", reason: "aluna do fluxo antigo (transição: manter)" }, "aluna antiga: plano anterior, sem convite");
  assert.equal((ok({ hasLegacyPlan: true, hasScaleData: true }) as { invite?: boolean }).invite, false, "SCALE já existente: preservado, sem convite");
  assert.equal(ok({ hasLegacyPlan: true, env: { ...env, MVF_SCALE_LEGACY: "convite" } }).mode, "desligado", "variável trocada sem nova decisão: continua manter");
  assert.equal(ok({ cohort: { enabled: false } }).mode, "persistido", "todas: grupo desligado não barra no lançamento aberto");
  for (const [over, why] of [
    [{ viewer: "outro" }, "sem matrícula/sessão"],
    [{ serverStore: false }, "sem chave de servidor"],
    [{ schemaVersion: null }, "migration ausente"],
    [{ schemaVersion: 2 }, "migration em outra versão"],
  ] as const) assert.equal(ok(over as Partial<ScaleGateFacts>).mode, "desligado", why);
  // Sem `todas`, só o grupo controlado.
  assert.equal(decideScaleGate(facts({ env: { ...env, MVF_SCALE_ROLLOUT: "" }, cohort: null, approvals: APPROVED })).mode, "desligado");
  assert.equal(decideScaleGate(facts({ env: { ...env, MVF_SCALE_LEGACY: "" }, approvals: APPROVED, hasLegacyPlan: true })).mode, "desligado", "manter: antiga fica no fluxo atual");
});
