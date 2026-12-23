/**
 * Preflight de configuração (Prompt 04). Módulo PURO e testável.
 *
 * Regras:
 * - Nunca devolve nem imprime VALORES de variáveis: só nomes, presença e formato.
 * - Não faz chamadas de rede (as checagens remotas ficam em scripts/preflight.ts
 *   e usam os avaliadores abaixo sobre as respostas).
 * - Severidade: "error" bloqueia o ambiente; "warn" precisa de atenção; "ok" informativo.
 */

export type PreflightTarget = "development" | "homologacao" | "producao";
export type Level = "ok" | "warn" | "error";

export interface Finding {
  level: Level;
  key: string;
  message: string;
}

import { SCALE_APPROVALS, SCALE_LEGACY_DECISION, type LegacyDecision, type ScaleApprovals } from "../../config/scale-lancamento.ts";
import { PRIVACY_NOTICE } from "../../config/primeiro-acesso.ts";
import { DANI_PRIVACY_NOTICE } from "../../config/jornada-dani.ts";
import { COMPANY } from "../../config/legal.ts";
import { readR2Config } from "../aulas-r2/config.ts";

/** As MESMAS aprovações que o portão (`decideScaleGate`) exige, incluindo o aviso de dados (A6). */
export type LaunchApprovals = ScaleApprovals & { privacyNotice: ScaleApprovals["methodology"] };
const CURRENT_APPROVALS: LaunchApprovals = { ...SCALE_APPROVALS, privacyNotice: PRIVACY_NOTICE.status };

type Env = Record<string, string | undefined>;

const val = (env: Env, k: string) => {
  const v = env[k];
  return v && v.trim() ? v.trim() : null;
};

/** Papel declarado num JWT legado do Supabase (anon/service_role), sem validar assinatura. */
export function jwtRole(token: string): string | null {
  const parts = token.split(".");
  if (parts.length !== 3 || !token.startsWith("eyJ")) return null;
  try {
    const json = JSON.parse(Buffer.from(parts[1].replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8"));
    return typeof json.role === "string" ? json.role : null;
  } catch {
    return null;
  }
}

type KeyKind = "publishable" | "secret" | "legacy_anon" | "legacy_service_role" | "unknown";

export function classifySupabaseKey(key: string): KeyKind {
  if (key.startsWith("sb_publishable_")) return "publishable";
  if (key.startsWith("sb_secret_")) return "secret";
  const role = jwtRole(key);
  if (role === "anon") return "legacy_anon";
  if (role === "service_role") return "legacy_service_role";
  return "unknown";
}

const isElevated = (k: KeyKind) => k === "secret" || k === "legacy_service_role";

export const SECRET_ENV_NAMES = [
  "SUPABASE_SERVICE_ROLE_KEY",
  "KIWIFY_CLIENT_SECRET",
  "KIWIFY_WEBHOOK_TOKEN",
  "KIWIFY_WEBHOOK_TOKEN_PREVIOUS",
  "DEEPSEEK_API_KEY",
  "R2_READ_SECRET_ACCESS_KEY",
] as const;

export function checkEnv(
  env: Env,
  target: PreflightTarget,
  approvals: LaunchApprovals = CURRENT_APPROVALS,
  legacyDecision: LegacyDecision = SCALE_LEGACY_DECISION,
  daniPrivacy: "aguardando_aprovacao" | "aprovado" = DANI_PRIVACY_NOTICE.status,
): Finding[] {
  const out: Finding[] = [];
  const add = (level: Level, key: string, message: string) => out.push({ level, key, message });
  const remote = target !== "development";

  // --- Nada sensível em NEXT_PUBLIC_* (vai para o bundle do navegador) ---
  for (const [k, raw] of Object.entries(env)) {
    if (!k.startsWith("NEXT_PUBLIC_") || !raw) continue;
    const v = raw.trim();
    if (/SECRET|SERVICE|TOKEN|PASSWORD|PRIVATE/i.test(k)) {
      add("error", k, "Nome sugere segredo numa variável NEXT_PUBLIC_ (exposta no navegador). Remova.");
    } else if (isElevated(classifySupabaseKey(v))) {
      add("error", k, "Contém uma chave ELEVADA do Supabase numa variável pública. Remova e gere outra chave.");
    }
  }

  // --- Supabase ---
  const url = val(env, "NEXT_PUBLIC_SUPABASE_URL");
  if (!url) add(remote ? "error" : "warn", "NEXT_PUBLIC_SUPABASE_URL", "Ausente: área privada fica FECHADA (falha fechada).");
  else {
    try {
      const u = new URL(url);
      if (u.protocol !== "https:" && !(target === "development" && /^(localhost|127\.0\.0\.1)$/.test(u.hostname))) {
        add("error", "NEXT_PUBLIC_SUPABASE_URL", "Precisa ser https.");
      } else if (u.pathname !== "/" && u.pathname !== "") {
        add("error", "NEXT_PUBLIC_SUPABASE_URL", "Use só a origem do projeto, sem caminho.");
      } else if (url.includes("SEU-PROJETO")) {
        add("error", "NEXT_PUBLIC_SUPABASE_URL", "Ainda é o valor de exemplo.");
      } else {
        add("ok", "NEXT_PUBLIC_SUPABASE_URL", u.hostname.endsWith(".supabase.co") ? "Formato OK." : "Formato OK (domínio próprio).");
      }
    } catch {
      add("error", "NEXT_PUBLIC_SUPABASE_URL", "Não é uma URL válida.");
    }
  }

  const pub = val(env, "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  const pubKind = pub ? classifySupabaseKey(pub) : null;
  if (!pub) add(remote ? "error" : "warn", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "Ausente.");
  else if (pubKind && isElevated(pubKind)) {
    add("error", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "É uma chave ELEVADA (secret/service_role). Troque pela publicável e gere nova chave secreta.");
  } else if (pubKind === "unknown") {
    add("warn", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "Formato não reconhecido (esperado sb_publishable_… ou anon legada).");
  } else {
    add("ok", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", pubKind === "legacy_anon" ? "Chave anon legada (Supabase prevê descontinuar; prefira sb_publishable_)." : "Formato OK.");
  }

  const svc = val(env, "SUPABASE_SERVICE_ROLE_KEY");
  if (!svc) {
    add(remote ? "error" : "warn", "SUPABASE_SERVICE_ROLE_KEY", "Ausente: webhook responde 503 e as CLIs não gravam.");
  } else {
    const k = classifySupabaseKey(svc);
    if (pub && svc === pub) add("error", "SUPABASE_SERVICE_ROLE_KEY", "Igual à chave publicável.");
    else if (!isElevated(k)) add("error", "SUPABASE_SERVICE_ROLE_KEY", "Não parece uma chave secreta (sb_secret_… ou service_role legada).");
    else add("ok", "SUPABASE_SERVICE_ROLE_KEY", "Presente, formato OK (valor não exibido).");
  }

  // --- URL pública do app (links mágicos) ---
  const base = val(env, "APP_BASE_URL");
  if (!base) add(remote ? "error" : "warn", "APP_BASE_URL", remote ? "Ausente: os links apontariam para localhost." : "Ausente (padrão http://localhost:3000).");
  else {
    try {
      const u = new URL(base);
      const local = /^(localhost|127\.0\.0\.1)$/.test(u.hostname);
      if (remote && (u.protocol !== "https:" || local)) add("error", "APP_BASE_URL", "Em homologação/produção precisa ser https e público.");
      else if (u.pathname !== "/" && u.pathname !== "") add("error", "APP_BASE_URL", "Use só a origem, sem caminho.");
      else add("ok", "APP_BASE_URL", `OK · callback esperado: ${u.origin}/auth/confirm`);
    } catch {
      add("error", "APP_BASE_URL", "Não é uma URL válida.");
    }
  }

  // --- Modo demo ---
  if (val(env, "MVF_DEMO_MODE") === "true") {
    add(remote ? "error" : "ok", "MVF_DEMO_MODE", remote ? "Deve ser false/vazio fora do desenvolvimento (já é ignorado, mas não deixe ligado)." : "Demo local ligado (somente npm run dev).");
  }

  // --- Painel administrativo demonstrativo (/gestao) ---
  if (val(env, "MVF_ADMIN_DEMO") === "true") {
    add(remote ? "error" : "ok", "MVF_ADMIN_DEMO", remote ? "Nunca ligue fora do desenvolvimento (o painel já é negado no servidor, mas não deixe ligado)." : "Painel demonstrativo local ligado (somente npm run dev com MVF_DEMO_MODE=true).");
  }

  // --- Suporte ---
  const support = val(env, "MVF_SUPPORT_CONTACT_URL");
  if (support && !/^https:\/\//.test(support)) add("warn", "MVF_SUPPORT_CONTACT_URL", "Use um link https.");
  if (!support && remote) add("warn", "MVF_SUPPORT_CONTACT_URL", "Vazio: a tela “Acesso indisponível” fica sem contato de suporte.");
  // Notificações push (D206): as duas chaves VAPID juntas; a privada é segredo (só no servidor, nunca NEXT_PUBLIC_).
  const pushPublic = val(env, "MVF_PUSH_PUBLIC_KEY");
  const pushPrivate = val(env, "MVF_PUSH_PRIVATE_KEY");
  if (Boolean(pushPublic) !== Boolean(pushPrivate)) add("error", "MVF_PUSH_*", "Defina as DUAS chaves de notificação (pública e privada) ou nenhuma.");
  else if (!pushPublic && target === "producao") add("warn", "MVF_PUSH_*", "Sem chaves: o convite e o disparo de notificações ficam desligados.");
  if (val(env, "NEXT_PUBLIC_MVF_PUSH_PRIVATE_KEY")) add("error", "NEXT_PUBLIC_MVF_PUSH_PRIVATE_KEY", "A chave privada de notificação nunca pode ser NEXT_PUBLIC_.");
  // Fonte única do canal oficial: src/config/legal.ts (política e aviso de dados). O env só leva o link às telas.
  if (target === "producao" && !COMPANY.supportChannel) add("warn", "legal.ts › supportChannel", "Canal oficial ainda vazio: a política e o aviso de dados mostram “A confirmar”.");
  if (support && COMPANY.supportChannel && support !== COMPANY.supportChannel) {
    add("warn", "MVF_SUPPORT_CONTACT_URL", "Diferente do canal oficial em src/config/legal.ts (COMPANY.supportChannel): use o mesmo.");
  }

  // --- Variáveis antigas de prévia (D194): não têm mais efeito; conta real nunca vê exemplo ---
  if (val(env, "MVF_PREVIEW_MODULES")) add("warn", "MVF_PREVIEW_MODULES", "Sem efeito desde a D194 (conta real nunca vê dados de exemplo): pode remover.");

  // --- Kiwify ---
  const creds = ["KIWIFY_ACCOUNT_ID", "KIWIFY_CLIENT_ID", "KIWIFY_CLIENT_SECRET"].map((k) => [k, val(env, k)] as const);
  const present = creds.filter(([, v]) => v).length;
  if (present > 0 && present < 3) {
    add("error", "KIWIFY_*", `Credenciais da API incompletas (faltam: ${creds.filter(([, v]) => !v).map(([k]) => k).join(", ")}).`);
  } else if (present === 0) {
    add(remote ? "warn" : "ok", "KIWIFY_*", "API não configurada: aprovações ficam pendentes (nunca concedidas por suposição).");
  } else add("ok", "KIWIFY_*", "Credenciais da API presentes (valores não exibidos).");

  const tok = val(env, "KIWIFY_WEBHOOK_TOKEN");
  const prev = val(env, "KIWIFY_WEBHOOK_TOKEN_PREVIOUS");
  if (!tok) add(remote ? "warn" : "ok", "KIWIFY_WEBHOOK_TOKEN", "Ausente: webhook responde 503 (nada é liberado).");
  else if (tok.length < 16) add("warn", "KIWIFY_WEBHOOK_TOKEN", "Curto demais (< 16 caracteres). Gere um token longo na Kiwify.");
  else add("ok", "KIWIFY_WEBHOOK_TOKEN", "Presente (valor não exibido).");
  if (prev && tok && prev === tok) add("warn", "KIWIFY_WEBHOOK_TOKEN_PREVIOUS", "Igual ao atual: limpe após a rotação.");
  if (prev && !tok) add("error", "KIWIFY_WEBHOOK_TOKEN_PREVIOUS", "Há token anterior sem token atual.");

  const products = (val(env, "KIWIFY_ALLOWED_PRODUCT_IDS") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  if (products.length === 0) add(remote ? "warn" : "ok", "KIWIFY_ALLOWED_PRODUCT_IDS", "Vazio: nenhuma compra libera acesso (falha fechada).");
  else if (products.some((p) => !/^[A-Za-z0-9_-]{1,100}$/.test(p))) add("error", "KIWIFY_ALLOWED_PRODUCT_IDS", "Há ID com caracteres inválidos.");
  else add("ok", "KIWIFY_ALLOWED_PRODUCT_IDS", `${products.length} produto(s) permitido(s).`);


  // --- Assistente MVF (suporte com IA) — só nomes/formato, nunca valores ---
  const supportOn = val(env, "MVF_SUPPORT_AI_ENABLED") === "true";
  const dsKey = val(env, "DEEPSEEK_API_KEY");
  const dsBase = val(env, "DEEPSEEK_BASE_URL");
  if (dsBase && !dsBase.startsWith("https://")) add("error", "DEEPSEEK_BASE_URL", "Precisa ser https.");
  if (!supportOn) {
    add("ok", "MVF_SUPPORT_AI_ENABLED", "Desligado: alunas reais não veem o chat (falha fechada).");
  } else {
    if (val(env, "MVF_SUPPORT_PROVIDER") !== "deepseek") add("error", "MVF_SUPPORT_PROVIDER", "Suporte ligado para alunas exige MVF_SUPPORT_PROVIDER=deepseek.");
    if (!dsKey) add("error", "DEEPSEEK_API_KEY", "Suporte ligado sem chave da DeepSeek.");
    else add("ok", "DEEPSEEK_API_KEY", "Presente (valor não exibido).");
    if (val(env, "MVF_SUPPORT_STORE") !== "supabase") add("error", "MVF_SUPPORT_STORE", "Suporte ligado exige MVF_SUPPORT_STORE=supabase (migration do suporte aplicada).");
    if (!val(env, "SUPABASE_SERVICE_ROLE_KEY")) add("error", "SUPABASE_SERVICE_ROLE_KEY", "O suporte grava respostas e transcrições pelo servidor: chave de serviço obrigatória.");
    if (!val(env, "MVF_SUPPORT_RETENTION_DAYS")) add("warn", "MVF_SUPPORT_RETENTION_DAYS", "Sem política de retenção aprovada: nada é apagado automaticamente.");
  }

  // --- MVF SCALE (Etapa 06) — só nomes/valores permitidos, nunca o conteúdo de outras variáveis ---
  const scaleRaw = val(env, "MVF_SCALE_MODE");
  const scaleMode = scaleRaw ?? "desligado";
  if (!["desligado", "homologacao", "lancamento"].includes(scaleMode)) {
    add("error", "MVF_SCALE_MODE", "Valor desconhecido (use desligado, homologacao ou lancamento). O app trata como desligado.");
  } else if (scaleMode === "desligado") {
    add("ok", "MVF_SCALE_MODE", "Desligado: nenhuma conta vê o MVF SCALE persistido (falha fechada).");
  } else {
    if (!val(env, "SUPABASE_SERVICE_ROLE_KEY")) add("error", "SUPABASE_SERVICE_ROLE_KEY", "MVF SCALE persistido grava pelo servidor: chave de serviço obrigatória.");
    if (scaleMode === "lancamento" && target !== "producao") add("warn", "MVF_SCALE_MODE", "Modo lancamento fora do alvo producao: confira o ambiente.");
    if (scaleMode === "homologacao" && target === "producao") add("warn", "MVF_SCALE_MODE", "Modo homologacao em producao: só o grupo controlado (scale_rollout) entra.");
    const pending = (Object.keys(approvals) as (keyof LaunchApprovals)[]).filter((k) => approvals[k] !== "aprovado");
    if (scaleMode === "lancamento" && pending.length > 0) {
      add("error", "MVF_SCALE_MODE", `Lançamento com aprovação pendente (${pending.join(", ")}) em src/config/scale-lancamento.ts / PRIVACY_NOTICE: ninguém entra (falha fechada).`);
    } else {
      add("ok", "MVF_SCALE_MODE", `Modo ${scaleMode} (exige a migration SCALE aplicada e conta no grupo controlado).`);
    }
  }
  // Jornada da Dani (D189): no lançamento só grava com o aviso próprio aprovado (falha fechada, não bloqueia o SCALE).
  if (scaleMode === "lancamento" && daniPrivacy !== "aprovado")
    add("warn", "DANI_PRIVACY_NOTICE", "Jornada da Dani (/jornada) continua fechada no lançamento: aviso de uso de dados da jornada aguardando aprovação (src/config/jornada-dani.ts).");
  const legacy = val(env, "MVF_SCALE_LEGACY");
  if (legacy && !["manter", "convite"].includes(legacy)) add("error", "MVF_SCALE_LEGACY", "Valor desconhecido (use manter ou convite). O app trata como manter.");
  else if ((legacy ?? "manter") !== legacyDecision) {
    // O app usa convite só com a decisão versionada E a variável em "convite" (D175); a divergência fica em manter.
    add(target === "producao" ? "error" : "warn", "MVF_SCALE_LEGACY", `Diferente da decisão A7 aprovada (${legacyDecision}, src/config/scale-lancamento.ts). O app trata como manter.`);
  } else if (legacy === "convite" && approvals.legacyTransition !== "aprovado") add("warn", "MVF_SCALE_LEGACY", "Convite às alunas antigas sem a transição aprovada (A7).");
  else if (scaleMode !== "desligado" && target === "producao" && !legacy) add("warn", "MVF_SCALE_LEGACY", `Vazio: o app usa manter. Defina MVF_SCALE_LEGACY=${legacyDecision} explicitamente.`);
  else if (scaleMode !== "desligado") add("ok", "MVF_SCALE_LEGACY", legacyDecision === "manter" ? "manter: alunas antigas seguem no plano anterior, sem convite; alunas novas vão ao primeiro acesso (A7)." : "convite: alunas antigas recebem o convite opcional (A7).");
  const rollout = val(env, "MVF_SCALE_ROLLOUT");
  if (rollout && rollout !== "todas") add("error", "MVF_SCALE_ROLLOUT", "Valor desconhecido (só “todas” ou vazio). Vazio = só o grupo controlado.");
  else if (rollout === "todas") add(scaleMode === "lancamento" ? "warn" : "ok", "MVF_SCALE_ROLLOUT", scaleMode === "lancamento" ? "Abre o MVF SCALE para TODAS as alunas com acesso: confirme a autorização." : "Sem efeito fora do modo lancamento.");

  // --- Aulas oficiais no Cloudflare R2 (D183) ---
  // D194: `MVF_AULAS` (padrão liberado). A antiga `MVF_AULAS_MODE` não tem mais efeito.
  if (val(env, "MVF_AULAS_MODE")) add("warn", "MVF_AULAS_MODE", "Sem efeito desde a D194: use MVF_AULAS (vazio = liberado; equipe; desligado). Pode remover.");
  const aulasRaw = (val(env, "MVF_AULAS") ?? "").toLowerCase();
  const aulasMode = aulasRaw === "" || aulasRaw === "liberado" ? "liberado" : aulasRaw === "equipe" ? "equipe" : aulasRaw === "desligado" ? "desligado" : null;
  if (aulasMode === null) add("error", "MVF_AULAS", "Valor desconhecido (use liberado, equipe ou desligado). O app trata como liberado.");
  const r2 = readR2Config(env);
  if (r2.ok) add("ok", "R2_READ_ACCESS_KEY_ID", "Credencial de LEITURA do R2 presente, endpoint privado (valores não exibidos).");
  else if (aulasRaw === "" && r2.missing.length === 4 && !r2.invalid.length) {
    // Padrão (liberado) sem nenhum R2 no ambiente: só avisa em produção (fora dela, sem aulas reais é esperado).
    if (target === "producao") add("warn", "R2_READ_ACCESS_KEY_ID", "Aulas liberadas (padrão) sem o R2 de leitura: os vídeos ficam indisponíveis. Configure as variáveis R2_* (só nomes).");
  } else if (aulasMode === "equipe" || aulasMode === "liberado") {
    add("error", "R2_READ_ACCESS_KEY_ID", `Aulas ligadas sem o R2 configurado: os vídeos ficam indisponíveis. Faltando: ${[...r2.missing, ...r2.invalid].join(", ")} (só nomes).`);
  } else if (r2.missing.length < 4 || r2.invalid.length) {
    add("warn", "R2_READ_ACCESS_KEY_ID", `R2 incompleto: ${[...r2.missing, ...r2.invalid].join(", ")} (só nomes).`);
  }
  for (const k of ["R2_UPLOAD_ACCESS_KEY_ID", "R2_UPLOAD_SECRET_ACCESS_KEY"]) {
    if (val(env, k)) add(remote ? "error" : "warn", k, remote ? "Credencial de ESCRITA do R2 não deve ir para a hospedagem: remova." : "Credencial de escrita só nesta máquina (o app não lê).");
  }
  if (aulasMode === "liberado") add("ok", "MVF_AULAS", "Liberado (padrão): toda conta com acesso ativo vê as aulas oficiais.");
  else if (aulasMode === "equipe") add("ok", "MVF_AULAS", "Equipe: só admin, expert, suporte e moderação veem as aulas oficiais.");
  else if (aulasMode === "desligado") add("warn", "MVF_AULAS", "Desligado: alunas veem “Em breve” na área de aulas.");
  if (val(env, "MVF_AULAS_DEMO_REAIS") === "true" && remote) add("warn", "MVF_AULAS_DEMO_REAIS", "Só tem efeito no modo demo local; remova da hospedagem.");

  // --- Gestão real (/gestao com dados reais) ---
  const gestao = val(env, "MVF_GESTAO_MODE");
  if (gestao && gestao !== "real") add("error", "MVF_GESTAO_MODE", "Valor desconhecido (só “real” ou vazio).");
  else if (gestao === "real") {
    if (val(env, "MVF_ADMIN_DEMO") === "true") add("error", "MVF_GESTAO_MODE", "Gestão real junto com o painel demonstrativo: desligue MVF_ADMIN_DEMO.");
    else add("ok", "MVF_GESTAO_MODE", "Gestão real ligada: só equipe com papel no banco (leituras auditadas).");
  }

  return out;
}

/* ---------------- Avaliadores das checagens remotas (somente leitura) ---------------- */

/** GET /auth/v1/settings (público): cadastro aberto é ERRO; e-mail precisa estar habilitado. */
export function evaluateAuthSettings(json: unknown): Finding[] {
  const s = (json ?? {}) as { disable_signup?: unknown; external?: { email?: unknown } };
  const out: Finding[] = [];
  out.push(
    s.disable_signup === true
      ? { level: "ok", key: "auth.disable_signup", message: "Cadastro público desativado." }
      : { level: "error", key: "auth.disable_signup", message: "Cadastro público ATIVO. Desative “Allow new users to sign up”." },
  );
  out.push(
    s.external?.email === true
      ? { level: "ok", key: "auth.email", message: "Provedor de e-mail habilitado." }
      : { level: "error", key: "auth.email", message: "Provedor de e-mail desabilitado: o link mágico não funciona." },
  );
  return out;
}

/**
 * Leitura anônima (chave publicável, sem sessão) de uma tabela via REST.
 * Esperado: recusa (401/403) ou lista vazia. Linhas visíveis = vazamento.
 */
export function evaluateAnonRead(table: string, status: number, body: unknown): Finding {
  const key = `rls.anon.${table}`;
  const code = (body as { code?: unknown } | null)?.code;
  if (status === 404 || code === "PGRST205" || code === "42P01") {
    return { level: "error", key, message: "Tabela não encontrada: migration não aplicada neste projeto." };
  }
  if (status === 401 || status === 403 || code === "42501") return { level: "ok", key, message: "Anônimo recusado." };
  if (status === 200 && Array.isArray(body)) {
    return body.length === 0
      ? { level: "ok", key, message: "Anônimo não vê linhas." }
      : { level: "error", key, message: `Anônimo VÊ ${body.length} linha(s). Revise RLS/grants antes de qualquer piloto.` };
  }
  return { level: "warn", key, message: `Resposta inesperada (HTTP ${status}). Verificar manualmente.` };
}

export const PRIVATE_TABLES = [
  "profiles",
  "user_roles",
  "purchase_entitlements",
  "webhook_events",
  "onboarding_submissions",
  "user_plan_snapshots",
  "user_task_progress",
  "import_runs",
  "admin_audit_log",
] as const;

export function summarize(findings: Finding[]): { errors: number; warnings: number } {
  return {
    errors: findings.filter((f) => f.level === "error").length,
    warnings: findings.filter((f) => f.level === "warn").length,
  };
}
