/**
 * Gestão real de conteúdo (D192) — migration `20261218120000_gestao_conteudo.sql`, contra Postgres com TODAS as
 * migrations (PGlite). Rascunho → salvar → recarregar → publicar → aluna vê → despublicar → histórico/auditoria,
 * restauração como rascunho, erro de publicação, base inicial idempotente, permissões por papel, acesso indevido
 * (aluna, anônimo, tabela direta) e concorrência (revisão otimista). Registros de TESTE, dados fictícios.
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import type { PGlite } from "@electric-sql/pglite";
import { asAnon, asUser, createAuthUser, createTestDb, expectError, grantEntitlement } from "./pg-harness.ts";
import { seedItems } from "../../src/lib/gestao-conteudo/seed.ts";
import { toOverlay } from "../../src/lib/gestao-conteudo/kinds.ts";
import { effectiveCatalogFile } from "../../src/lib/gestao-conteudo/effective.ts";
import { officialCatalogFile } from "../../src/lib/catalog/index.ts";

let db: PGlite;
const ids: Record<string, string> = {};

type Row = { kind: string; id: string; state: string; published: Record<string, unknown> | null; draft: Record<string, unknown> | null; revision: number; published_version: number; last_error: string | null };

const call = <T>(actor: string, sql: string, params: unknown[] = []) =>
  asUser(db, actor, async (tx) => (await tx.query<{ r: T }>(`select ${sql} as r`, params)).rows[0]?.r as T);

const save = (actor: string, kind: string, id: string, data: unknown, rev: number) =>
  call<Row>(actor, "public.gestao_content_save_draft($1, $2, $3::jsonb, $4)", [kind, id, JSON.stringify(data), rev]);
const publish = (actor: string, kind: string, id: string, rev: number, note = "") => call<Row>(actor, "public.gestao_content_publish($1, $2, $3, $4)", [kind, id, rev, note]);
const unpublish = (actor: string, kind: string, id: string, rev: number) => call<Row>(actor, "public.gestao_content_unpublish($1, $2, $3, 'teste')", [kind, id, rev]);
const list = (actor: string, kind: string) => call<Row[]>(actor, "public.gestao_content_list($1)", [kind]);
const published = (actor: string, kind: string) => call<{ items: { id: string; data: Record<string, unknown>; version: number }[]; hidden: string[] }>(actor, "public.content_published($1)", [kind]);
const history = (actor: string, kind: string, id: string) => call<{ id: number; action: string; version: number; data: unknown; previous: unknown }[]>(actor, "public.gestao_content_history($1, $2)", [kind, id]);

before(async () => {
  db = await createTestDb();
  ids.admin = await createAuthUser(db, "admin.d192@example.com");
  ids.expert = await createAuthUser(db, "expert.d192@example.com");
  ids.suporte = await createAuthUser(db, "suporte.d192@example.com");
  ids.moderadora = await createAuthUser(db, "mod.d192@example.com");
  ids.aluna = await createAuthUser(db, "aluna.d192@example.com");
  ids.semacesso = await createAuthUser(db, "semacesso.d192@example.com");
  await grantEntitlement(db, ids.aluna, "pedido-d192", "aluna.d192@example.com");
  await db.query(
    "insert into public.user_roles (user_id, role, granted_by) values ($1, 'admin', 'teste'), ($2, 'expert', 'teste'), ($3, 'support', 'teste'), ($4, 'moderator', 'teste')",
    [ids.admin, ids.expert, ids.suporte, ids.moderadora],
  );
});

describe("conteúdo da Gestão (D192)", () => {
  test("rascunho não aparece para a aluna; publicar aparece; despublicar some; histórico guarda tudo", async () => {
    const a = await save(ids.expert, "live", "teste-live-1", { title: "Live de teste" }, 0);
    assert.equal(a.state, "rascunho");
    assert.equal(a.revision, 1);
    // Recarregar (nova leitura) mantém o rascunho.
    const listed = (await list(ids.admin, "live")).find((r) => r.id === "teste-live-1");
    assert.deepEqual(listed?.draft, { title: "Live de teste" });
    assert.equal((await published(ids.aluna, "live")).items.length, 0, "rascunho nunca chega à aluna");

    const b = await save(ids.expert, "live", "teste-live-1", { title: "Live de teste (editada)" }, 1);
    assert.equal(b.revision, 2);
    // Expert não publica.
    assert.match(await expectError(publish(ids.expert, "live", "teste-live-1", 2)), /forbidden/);
    const c = await publish(ids.admin, "live", "teste-live-1", 2, "primeira publicação");
    assert.equal(c.state, "publicado");
    assert.equal(c.published_version, 1);
    assert.equal(c.draft, null);
    const seen = await published(ids.aluna, "live");
    assert.deepEqual(seen.items.map((i) => [i.id, i.data.title, i.version]), [["teste-live-1", "Live de teste (editada)", 1]]);

    // Alteração pendente: aluna continua vendo a versão publicada.
    await save(ids.admin, "live", "teste-live-1", { title: "Mudança pendente" }, c.revision);
    assert.equal((await published(ids.aluna, "live")).items[0].data.title, "Live de teste (editada)");

    const rows = await list(ids.admin, "live");
    const d = await unpublish(ids.admin, "live", "teste-live-1", rows[0].revision);
    assert.equal(d.state, "despublicado");
    assert.equal((await published(ids.aluna, "live")).items.length, 0);

    const h = await history(ids.expert, "live", "teste-live-1");
    assert.deepEqual(h.map((x) => x.action), ["despublicar", "rascunho", "publicar", "rascunho", "rascunho"]);
    const pub = h.find((x) => x.action === "publicar");
    assert.equal(pub?.version, 1);
    const audit = await db.query<{ action: string }>("select action from public.admin_audit_log where details ->> 'id' = 'teste-live-1' order by id");
    assert.deepEqual(audit.rows.map((r) => r.action), ["conteudo.rascunho", "conteudo.rascunho", "conteudo.publicar", "conteudo.rascunho", "conteudo.despublicar"]);
  });

  test("restaurar versão vira RASCUNHO (não publica sozinho); republicar volta a aparecer", async () => {
    const h = await history(ids.admin, "live", "teste-live-1");
    const first = h.find((x) => x.action === "publicar")!;
    const rev = (await list(ids.admin, "live"))[0].revision;
    const r = await call<Row>(ids.expert, "public.gestao_content_restore($1, $2, $3, $4)", ["live", "teste-live-1", first.id, rev]);
    assert.equal(r.state, "despublicado");
    assert.deepEqual(r.draft, { title: "Live de teste (editada)" });
    assert.equal((await published(ids.aluna, "live")).items.length, 0, "restaurar não publica");
    const p = await publish(ids.admin, "live", "teste-live-1", r.revision);
    assert.equal(p.published_version, 2);
    assert.equal((await published(ids.aluna, "live")).items[0].data.title, "Live de teste (editada)");
  });

  test("concorrência: revisão velha é recusada (aba velha / clique duplo)", async () => {
    const rev = (await list(ids.admin, "live"))[0].revision;
    await save(ids.expert, "live", "teste-live-1", { title: "Aba A" }, rev);
    assert.match(await expectError(save(ids.admin, "live", "teste-live-1", { title: "Aba B" }, rev)), /revision_conflict/);
    assert.match(await expectError(publish(ids.admin, "live", "teste-live-1", rev)), /revision_conflict/);
    assert.match(await expectError(save(ids.expert, "live", "teste-live-1", { title: "Criar de novo" }, 0)), /revision_conflict/);
    const row = (await list(ids.admin, "live"))[0];
    assert.deepEqual(row.draft, { title: "Aba A" });
  });

  test("descartar: item nunca publicado deixa de existir; publicado mantém a versão", async () => {
    const a = await save(ids.expert, "preset", "teste-preset-novo", { title: "Novo" }, 0);
    await call(ids.expert, "public.gestao_content_discard_draft($1, $2, $3)", ["preset", "teste-preset-novo", a.revision]);
    assert.equal((await list(ids.admin, "preset")).some((r) => r.id === "teste-preset-novo"), false);
    const row = (await list(ids.admin, "live"))[0];
    const d = await call<Row>(ids.expert, "public.gestao_content_discard_draft($1, $2, $3)", ["live", "teste-live-1", row.revision]);
    assert.equal(d.draft, null);
    assert.equal(d.state, "publicado");
  });

  test("erro de publicação fica registrado até corrigir; publicar limpa", async () => {
    const a = await save(ids.expert, "produto", "teste-produto-x", { name: "Produto teste" }, 0);
    await call(ids.expert, "public.gestao_content_publish_error($1, $2, $3)", ["produto", "teste-produto-x", "Preço sem data de conferência."]);
    const q = await call<{ id: string; last_error: string | null }[]>(ids.admin, "public.gestao_content_queue()");
    assert.equal(q.find((x) => x.id === "teste-produto-x")?.last_error, "Preço sem data de conferência.");
    const p = await publish(ids.admin, "produto", "teste-produto-x", a.revision);
    assert.equal(p.last_error, null);
  });

  test("base inicial: idempotente, preserva IDs e NUNCA sobrescreve edição da equipe", async () => {
    const items = [
      { id: "teste-aula-a", data: { title: "A" }, published: true },
      { id: "teste-aula-b", data: { title: "B" }, published: false },
    ];
    const r1 = await call<{ inserted: number; kept: number }>(ids.admin, "public.gestao_content_seed($1, $2::jsonb)", ["aula", JSON.stringify(items)]);
    assert.deepEqual(r1, { inserted: 2, kept: 0 });
    const rows = await list(ids.admin, "aula");
    const a = rows.find((r) => r.id === "teste-aula-a")!;
    await save(ids.expert, "aula", "teste-aula-a", { title: "A editada" }, a.revision);
    await publish(ids.admin, "aula", "teste-aula-a", a.revision + 1);
    const r2 = await call<{ inserted: number; kept: number }>(ids.admin, "public.gestao_content_seed($1, $2::jsonb)", ["aula", JSON.stringify(items)]);
    assert.deepEqual(r2, { inserted: 0, kept: 2 });
    const seen = await published(ids.aluna, "aula");
    assert.deepEqual(seen.items.map((i) => [i.id, i.data.title]), [["teste-aula-a", "A editada"]]);
    assert.deepEqual(seen.hidden, ["teste-aula-b"], "item da base não publicado fica oculto (não volta pelo arquivo)");
    assert.match(await expectError(call(ids.expert, "public.gestao_content_seed($1, $2::jsonb)", ["aula", "[]"])), /forbidden/);
  });

  test("permissões: suporte/moderação não leem nem editam conteúdo; aluna e anônimo nunca", async () => {
    for (const who of [ids.suporte, ids.moderadora, ids.aluna]) {
      assert.match(await expectError(list(who, "live")), /forbidden/);
      assert.match(await expectError(save(who, "live", "teste-x", { title: "x" }, 0)), /forbidden/);
      assert.match(await expectError(call(who, "public.gestao_audit_list('', 10, null)")), /forbidden/);
    }
    assert.match(await expectError(published(ids.semacesso, "live")), /forbidden/, "sem acesso ativo não lê nem o publicado");
    assert.match(await expectError(published(ids.aluna, "dani")), /invalid_payload/, "propostas da jornada nunca vão às alunas");
    assert.match(await expectError(asAnon(db, (tx) => tx.query("select public.content_published('live')"))), /permission denied/);
    assert.match(await expectError(asUser(db, ids.admin, (tx) => tx.query("select * from public.content_items"))), /permission denied/);
    assert.match(await expectError(asUser(db, ids.aluna, (tx) => tx.query("select * from public.content_versions"))), /permission denied/);
    assert.match(await expectError(save(ids.admin, "outro", "x", {}, 0)), /invalid_payload/);
    assert.match(await expectError(save(ids.admin, "live", "Inválido!", {}, 0)), /invalid_payload/);
  });

  test("visão geral (equipe) e auditoria (só admin) com números do banco", async () => {
    const o = await call<{ students: Record<string, number>; content: Record<string, Record<string, number>>; recent: unknown[] }>(ids.suporte, "public.gestao_overview()");
    assert.equal(o.students.authorized, 1, "equipe não conta como aluna");
    assert.equal(o.students.kiwify, 1);
    assert.equal(o.students.active, 1);
    assert.equal(o.content.live.publicado, 1);
    assert.ok(o.recent.length > 0);
    const audit = await call<{ action: string }[]>(ids.admin, "public.gestao_audit_list('conteudo.', 5, null)");
    assert.ok(audit.length > 0 && audit.every((a) => a.action.startsWith("conteudo.")));
    assert.match(await expectError(call(ids.expert, "public.gestao_audit_list('', 5, null)")), /forbidden/);
  });

  test("ponta a ponta com a base REAL das aulas: importar → editar → publicar → área da aluna reflete → despublicar some; progresso intacto", async () => {
    const studentCatalog = async () => {
      const [m, l] = await Promise.all([published(ids.aluna, "modulo"), published(ids.aluna, "aula")]);
      return effectiveCatalogFile(officialCatalogFile, toOverlay(m), toOverlay(l)).file;
    };
    const seed = (kind: "modulo" | "aula") => call<{ inserted: number }>(ids.admin, "public.gestao_content_seed($1, $2::jsonb)", [kind, JSON.stringify(seedItems(kind))]);
    assert.equal((await seed("modulo")).inserted, officialCatalogFile.modules.length);
    // A base já tinha 2 itens de teste em "aula"; os 78 reais entram sem sobrescrever nada.
    assert.equal((await seed("aula")).inserted, 78);
    const before = await studentCatalog();
    assert.equal(before.lessons.length, 78, "importar a base não muda o que a aluna vê");
    assert.deepEqual(before.lessons.map((l) => l.id), officialCatalogFile.lessons.map((l) => l.id));

    const lesson = officialCatalogFile.lessons[1];
    await asUser(db, ids.aluna, (tx) => tx.query("select public.lesson_progress_save($1, 120, 600)", [lesson.id]));
    const row = (await list(ids.admin, "aula")).find((r) => r.id === lesson.id)!;
    const d = await save(ids.expert, "aula", lesson.id, { ...lesson, title: "Título revisado pela equipe" }, row.revision);
    assert.equal((await studentCatalog()).lessons.find((l) => l.id === lesson.id)?.title, lesson.title, "rascunho não aparece");
    const p = await publish(ids.admin, "aula", lesson.id, d.revision);
    assert.equal((await studentCatalog()).lessons.find((l) => l.id === lesson.id)?.title, "Título revisado pela equipe", "publicado aparece sem editar código");
    await unpublish(ids.admin, "aula", lesson.id, p.revision);
    const after = await studentCatalog();
    assert.equal(after.lessons.some((l) => l.id === lesson.id), false, "despublicada some da área");
    assert.equal(after.lessons.length, 77);
    const progress = await db.query<{ position_sec: number }>("select position_sec from public.lesson_progress where user_id = $1 and lesson_id = $2", [ids.aluna, lesson.id]);
    assert.equal(progress.rows[0]?.position_sec, 120, "progresso da aluna nunca é apagado");
  });
});

describe("Gestão de conteúdo: associações dos cards da Dani (D193)", () => {
  test("tipo card: rascunho → publicar → a aluna lê; propostas da Dani continuam fora da leitura das alunas", async () => {
    const d = await save(ids.expert, "card", "b22", { aulas: ["l-postiq-cadastro-plano-e-configuracoes"], prints: [] }, 0);
    assert.deepEqual((await published(ids.aluna, "card")).items, [], "rascunho não aparece");
    await publish(ids.admin, "card", "b22", d.revision);
    const p = await published(ids.aluna, "card");
    assert.deepEqual(p.items.map((i) => [i.id, i.data.aulas]), [["b22", ["l-postiq-cadastro-plano-e-configuracoes"]]]);
    assert.match(await expectError(published(ids.aluna, "dani")), /invalid_payload/);
  });

  test("banco sem a migration do tipo card: recusa com 22023 (o app trata como “migration pendente” e usa a base)", async () => {
    const old = await createTestDb((f) => f < "20261219130000");
    const admin = await createAuthUser(old, "adm-old@exemplo.test");
    await old.query("insert into public.user_roles (user_id, role, granted_by) values ($1, 'admin', 'teste')", [admin]);
    const err = await expectError(asUser(old, admin, (tx) => tx.query("select public.gestao_content_list('card')")));
    assert.match(err, /invalid_payload/);
  });
});

describe("Gestão de conteúdo: verificação somente leitura (supabase/checks)", () => {
  test("roda antes e depois da migration, sem devolver conteúdo nem dado de aluna", async () => {
    const { readFileSync } = await import("node:fs");
    const sql = readFileSync(new URL("../checks/gestao_conteudo_estado_somente_leitura.sql", import.meta.url), "utf8");
    assert.doesNotMatch(sql, /\b(insert|update|delete|drop|alter|create|grant|revoke|truncate)\b/i);
    const after = Object.fromEntries((await db.query<{ item: string; valor: string }>(sql)).rows.map((r) => [r.item, r.valor]));
    assert.match(after["tabela content_items"], /presente · RLS ligada/);
    assert.match(after["tabela content_versions"], /presente · RLS ligada/);
    assert.equal(after["políticas nas tabelas de conteúdo (esperado: 0)"], "0");
    assert.equal(after["funções presentes (esperado: 13 de 13)"], "13 de 13");
    assert.equal(after["funções com SECURITY DEFINER e search_path fixo (esperado: 13)"], "13");
    assert.equal(after["anon executa alguma função de conteúdo? (esperado: não)"], "não");
    assert.equal(after["authenticated lê as tabelas direto? (esperado: não)"], "não");
    assert.match(after["itens por tipo e estado"], /aula\/publicado=/);
    assert.match(after["versões registradas"], /^\d+$/);
    const old = await createTestDb((f) => f < "20261218120000");
    const b = Object.fromEntries((await old.query<{ item: string; valor: string }>(sql)).rows.map((r) => [r.item, r.valor]));
    assert.match(b["tabela content_items"], /ausente/);
    assert.equal(b["funções presentes (esperado: 13 de 13)"], "0 de 13");
    assert.equal(b["itens por tipo e estado"], "—");
  });
});
