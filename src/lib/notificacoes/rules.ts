/**
 * Notificações push (D206). Módulo PURO (imports relativos `.ts`): validação do disparo, destino do clique,
 * públicos, tipo de aparelho e quando mostrar o convite. O banco confere de novo (`push_*`).
 */

export const PUSH_TITLE_MAX = 65;
export const PUSH_BODY_MAX = 240;

export type PushAudience = "todas" | "mvf" | "scale" | "equipe" | "teste";
export const PUSH_AUDIENCES: readonly { id: Exclude<PushAudience, "teste">; label: string; hint: string }[] = [
  { id: "todas", label: "Todas", hint: "Todas as alunas com acesso ativo e a equipe" },
  { id: "mvf", label: "Turma MVF", hint: "Alunas MVF (e contas sem turma), sem as mentoradas SCALE. A equipe também recebe." },
  { id: "scale", label: "Turma MVF SCALE", hint: "Só as mentoradas SCALE. A equipe também recebe." },
  { id: "equipe", label: "Só a equipe", hint: "Admin, especialistas, suporte e moderação" },
];
export const isPushAudience = (v: unknown): v is PushAudience => v === "teste" || PUSH_AUDIENCES.some((a) => a.id === v);

/** Abas e áreas do app para a caixa seletora do destino. Mudou rota? Atualize aqui (há teste). */
export const PUSH_APP_TARGETS: readonly { id: string; label: string; href: string }[] = [
  { id: "inicio", label: "Início", href: "/inicio" },
  { id: "plano", label: "Plano", href: "/meu-plano" },
  { id: "tribo", label: "Tribo", href: "/comunidade" },
  { id: "lives", label: "Tribo › Lives", href: "/comunidade?canal=lives" },
  { id: "avisos-mvf", label: "Tribo › Avisos MVF", href: "/comunidade?canal=avisos-mvf" },
  { id: "avisos-scale", label: "Tribo › Avisos SCALE", href: "/comunidade?canal=avisos-scale" },
  { id: "estudio", label: "Estúdio IA", href: "/estudio-ia" },
  { id: "produtos", label: "Produtos", href: "/marketplace" },
  { id: "virais", label: "Vídeos Virais", href: "/videos-virais" },
  { id: "aulas", label: "Aulas", href: "/aulas" },
  { id: "perfil", label: "Perfil", href: "/perfil" },
  { id: "ajuda", label: "Central de ajuda", href: "/suporte" },
];

export type PushTargetKind = "nenhum" | "aba" | "caminho" | "externo";

const CONTROL = /[\u0000-\u001f\u007f]/g;
const clean = (v: unknown) => (typeof v === "string" ? v.replace(CONTROL, " ").replace(/\s+/g, " ").trim() : "");

/** Caminho interno seguro: começa com uma barra (nunca “//” ou “/\”), sem espaços, fora de /api e /auth. */
export function safeInternalPath(v: string): string | null {
  if (!/^\/(?![/\\])[^\s\\]*$/.test(v) || v.length > 500) return null;
  if (/^\/(api|auth)(\/|$|\?)/.test(v)) return null;
  return v;
}

/** Link externo: só https, com domínio, sem usuário/senha embutidos. */
export function safeExternalUrl(v: string): string | null {
  if (v.length > 500) return null;
  try {
    const u = new URL(v);
    if (u.protocol !== "https:" || !u.hostname.includes(".") || u.username || u.password) return null;
    return u.href;
  } catch {
    return null;
  }
}

export interface PushInput {
  title: unknown;
  body: unknown;
  targetKind: unknown;
  target: unknown;
  audience: unknown;
}

export interface PushMessage {
  title: string;
  body: string;
  /** Caminho interno ou https externo. null = só abrir o app (Início). */
  url: string | null;
  audience: PushAudience;
}

export function parsePushInput(raw: PushInput): { ok: true; message: PushMessage } | { ok: false; errors: string[] } {
  const errors: string[] = [];
  const title = clean(raw.title);
  const body = clean(raw.body);
  if (!title) errors.push("Escreva o título.");
  else if (title.length > PUSH_TITLE_MAX) errors.push(`O título pode ter até ${PUSH_TITLE_MAX} caracteres.`);
  if (!body) errors.push("Escreva a mensagem.");
  else if (body.length > PUSH_BODY_MAX) errors.push(`A mensagem pode ter até ${PUSH_BODY_MAX} caracteres.`);
  let url: string | null = null;
  const target = clean(raw.target);
  switch (raw.targetKind) {
    case "nenhum":
      break;
    case "aba": {
      const hit = PUSH_APP_TARGETS.find((t) => t.id === target);
      if (hit) url = hit.href;
      else errors.push("Escolha a aba do app.");
      break;
    }
    case "caminho":
      url = safeInternalPath(target);
      if (!url) errors.push("Caminho do app inválido. Use algo como /aulas ou /comunidade?canal=lives.");
      break;
    case "externo":
      url = safeExternalUrl(target);
      if (!url) errors.push("Link externo inválido. Use um endereço completo que comece com https://");
      break;
    default:
      errors.push("Escolha o que acontece ao tocar na notificação.");
  }
  if (!isPushAudience(raw.audience)) errors.push("Escolha quem recebe.");
  if (errors.length) return { ok: false, errors };
  return { ok: true, message: { title, body, url, audience: raw.audience as PushAudience } };
}

/** O que vai dentro da notificação (lido pelo service worker). Sem nada da aluna. */
export function pushPayload(m: Pick<PushMessage, "title" | "body" | "url">, campaignId: number): string {
  return JSON.stringify({ title: m.title, body: m.body, url: m.url, tag: `mvf-${campaignId}` });
}

export type PushPlatform = "iphone" | "ipad" | "android" | "computador" | "outro";
export function platformFrom(userAgent: string, maxTouchPoints = 0): PushPlatform {
  if (/iPhone|iPod/.test(userAgent)) return "iphone";
  if (/iPad/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1)) return "ipad";
  if (/Android/.test(userAgent)) return "android";
  if (/Windows|Macintosh|Linux|CrOS/.test(userAgent)) return "computador";
  return "outro";
}

/** Este aparelho consegue receber? iPhone/iPad só com o app instalado na Tela de Início (iOS 16.4+). */
export type PushSupport = "ok" | "ios_instalar" | "sem_suporte";
export function pushSupport(env: { serviceWorker: boolean; pushManager: boolean; notification: boolean; standalone: boolean; platform: PushPlatform }): PushSupport {
  const apple = env.platform === "iphone" || env.platform === "ipad";
  if (apple && !env.standalone) return "ios_instalar";
  return env.serviceWorker && env.pushManager && env.notification ? "ok" : "sem_suporte";
}

/** Rotas do primeiro acesso: o convite espera a aluna chegar ao app (não compete com o aviso de dados e o quiz). */
const PROMPT_BLOCKED = ["/jornada", "/onboarding", "/primeiro-acesso"];

/** Mostra o convite? Só uma vez por conta, só onde dá para aceitar, só com permissão ainda não decidida. */
export function shouldPrompt(s: { prompted: boolean; permission: NotificationPermission | "indisponivel"; support: PushSupport; pathname: string }): boolean {
  if (s.prompted || s.support !== "ok" || s.permission !== "default") return false;
  return !PROMPT_BLOCKED.some((p) => s.pathname === p || s.pathname.startsWith(`${p}/`));
}
