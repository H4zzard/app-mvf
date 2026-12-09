/**
 * Lista de CONTAS DE TESTE do MVF SCALE (`scale_test_accounts`, D178): só estas contas podem ter a
 * triagem reiniciada pela Gestão (“Reiniciar triagem”). Sem endpoint. Dry-run por padrão; auditado.
 * NÃO roda contra um banco sem autorização expressa do operador. Nunca marque conta de aluna real.
 *
 *   npm run scale:test-account -- add    --email teste@dominio --label expert --actor "Nome"
 *   npm run scale:test-account -- add    … --execute
 *   npm run scale:test-account -- remove --email teste@dominio --actor "Nome" --execute
 *   npm run scale:test-account -- list                          # só a contagem por rótulo
 *
 * Não cria conta, não concede compra, papel nem grupo (use `access` e `scale:rollout`).
 */
import { parseArgs } from "node:util";
import { createClient } from "@supabase/supabase-js";
import { readConfig } from "../src/lib/config/env.ts";
import { normalizeEmail } from "../src/lib/kiwify/rules.ts";

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: { email: { type: "string" }, label: { type: "string" }, actor: { type: "string" }, execute: { type: "boolean", default: false } },
});

function die(msg: string): never {
  console.error(`✖ ${msg}`);
  process.exit(1);
}

const command = positionals[0];
if (command !== "add" && command !== "remove" && command !== "list") die("Comando: add | remove | list");
const config = readConfig({ ...process.env, NODE_ENV: "production" });
if (!config.supabase || !config.serviceRoleKey) die("Exige NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no ambiente (nunca imprimimos valores).");
const db = createClient(config.supabase.url, config.serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
const host = new URL(config.supabase.url).host;

if (command === "list") {
  const { data, error } = await db.from("scale_test_accounts").select("label");
  if (error) die(`Falha ao ler (migration 20261210120000 aplicada?): ${error.message}`);
  const counts = new Map<string, number>();
  for (const r of data ?? []) counts.set(r.label, (counts.get(r.label) ?? 0) + 1);
  console.log(`banco ${host}`);
  for (const [l, n] of counts) console.log(`  ${l}: ${n} conta(s)`);
  process.exit(0);
}

const email = normalizeEmail(values.email);
if (!email) die("Informe --email válido.");
if (!values.actor || values.actor.trim().length < 3) die("Informe --actor (quem está executando, para auditoria).");
if (command === "add" && !/^[a-z0-9-]{1,40}$/.test(values.label ?? "")) die("Informe --label (letras minúsculas, números e hífen).");

const { data: found, error: findError } = await db.rpc("admin_find_user_id_by_email", { p_email: email });
if (findError) die(`Falha ao buscar a conta: ${findError.message}`);
const userId = (found as string | null) ?? null;
const masked = email.replace(/^(.).*(@.*)$/, "$1***$2");
console.log(`${values.execute ? "EXECUÇÃO REAL" : "DRY-RUN"} · ${command} · ${masked} · banco ${host} · conta ${userId ? "encontrada" : "inexistente"}`);
if (!userId) die("Conta não encontrada (a lista não cria contas).");
if (!values.execute) {
  console.log("Nada foi gravado. Para aplicar, repita com --execute.");
  process.exit(0);
}

const op =
  command === "add"
    ? db.from("scale_test_accounts").upsert({ user_id: userId, label: values.label, granted_by: values.actor }, { onConflict: "user_id" })
    : db.from("scale_test_accounts").delete().eq("user_id", userId);
const { error: opError } = await op;
if (opError) die(`Falha: ${opError.message}`);
const { error: auditError } = await db.from("admin_audit_log").insert({
  actor: values.actor,
  action: `scale_test_account_${command}`,
  target_user_id: userId,
  details: { label: values.label ?? null, via: "scale-test-account-cli" },
});
if (auditError) die(`Aplicado, mas a auditoria falhou: ${auditError.message}`);
console.log("✔ feito e auditado.");
