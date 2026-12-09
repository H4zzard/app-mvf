/**
 * Grupo controlado do MVF SCALE (`scale_rollout`) — único caminho para colocar/tirar uma conta da
 * homologação ou do lançamento gradual. Sem endpoint. Dry-run por padrão; auditado em admin_audit_log.
 * NÃO roda contra um banco sem autorização expressa do operador (docs/SCALE_HOMOLOGACAO.md).
 *
 *   npm run scale:rollout -- add    --email conta@dominio --cohort homologacao --actor "Nome"
 *   npm run scale:rollout -- add    … --execute
 *   npm run scale:rollout -- remove --email conta@dominio --actor "Nome" --execute
 *   npm run scale:rollout -- list                               # contas no grupo (só contagem por grupo)
 *
 * Não cria conta, não concede compra nem papel: a conta precisa existir e ter acesso ativo.
 */
import { parseArgs } from "node:util";
import { createClient } from "@supabase/supabase-js";
import { readConfig } from "../src/lib/config/env.ts";
import { normalizeEmail } from "../src/lib/kiwify/rules.ts";

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: { email: { type: "string" }, cohort: { type: "string" }, actor: { type: "string" }, execute: { type: "boolean", default: false } },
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
  const { data, error } = await db.from("scale_rollout").select("cohort, enabled");
  if (error) die(`Falha ao ler: ${error.message}`);
  const counts = new Map<string, number>();
  for (const r of data ?? []) if (r.enabled) counts.set(r.cohort, (counts.get(r.cohort) ?? 0) + 1);
  console.log(`banco ${host}`);
  for (const [c, n] of counts) console.log(`  ${c}: ${n} conta(s)`);
  process.exit(0);
}

const email = normalizeEmail(values.email);
if (!email) die("Informe --email válido.");
if (!values.actor || values.actor.trim().length < 3) die("Informe --actor (quem está executando, para auditoria).");
if (command === "add" && !/^[a-z0-9-]{1,40}$/.test(values.cohort ?? "")) die("Informe --cohort (letras minúsculas, números e hífen).");

const { data: found, error: findError } = await db.rpc("admin_find_user_id_by_email", { p_email: email });
if (findError) die(`Falha ao buscar a conta: ${findError.message}`);
const userId = (found as string | null) ?? null;
console.log(`${values.execute ? "EXECUÇÃO REAL" : "DRY-RUN"} · ${command} · banco ${host} · conta ${userId ? "encontrada" : "inexistente"}`);
if (!userId) die("Conta não encontrada (o grupo não cria contas).");
if (!values.execute) {
  console.log("Nada foi gravado. Para aplicar, repita com --execute.");
  process.exit(0);
}

const op =
  command === "add"
    ? db.from("scale_rollout").upsert({ user_id: userId, cohort: values.cohort, enabled: true, granted_by: values.actor, updated_at: new Date().toISOString() }, { onConflict: "user_id" })
    : db.from("scale_rollout").update({ enabled: false, updated_at: new Date().toISOString() }).eq("user_id", userId);
const { error: opError } = await op;
if (opError) die(`Falha: ${opError.message}`);
const { error: auditError } = await db.from("admin_audit_log").insert({
  actor: values.actor,
  action: `scale_rollout_${command}`,
  target_user_id: userId,
  details: { cohort: values.cohort ?? null, via: "scale-rollout-cli" },
});
if (auditError) die(`Aplicado, mas a auditoria falhou: ${auditError.message}`);
console.log("✔ feito e auditado.");
