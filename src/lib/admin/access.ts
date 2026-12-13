/**
 * Acesso ao painel administrativo DEMONSTRATIVO (/gestao). Módulo PURO.
 *
 * Decisão SEMPRE no servidor (Proxy + layout da rota), nunca por botão escondido,
 * chave na URL ou login fictício. Liberado apenas com `config.adminDemo`
 * (NODE_ENV=development + MVF_DEMO_MODE=true + MVF_ADMIN_DEMO=true).
 * Em qualquer outro caso — produção, homologação, Supabase — a rota responde 404.
 */
import type { AppConfig } from "../config/env.ts";
import { permissionForPath } from "./gestao-nav.ts";

export const ADMIN_DEMO_PREFIX = "/gestao";

export const isAdminDemoPath = (pathname: string) => pathname === ADMIN_DEMO_PREFIX || pathname.startsWith(`${ADMIN_DEMO_PREFIX}/`);

export function adminDemoAllowed(config: Pick<AppConfig, "adminDemo" | "authMode">): boolean {
  return config.adminDemo === true && config.authMode === "demo";
}

/**
 * Gestão REAL (Etapa 06): mesma rota, outro modo. Só com `config.gestaoReal`; quem entra e o que vê é
 * decidido no layout e em cada tela (`can`) e de novo no banco (funções auditadas).
 */
export function gestaoRealAllowed(config: Pick<AppConfig, "gestaoReal" | "authMode">): boolean {
  return config.gestaoReal === true && config.authMode === "supabase";
}

/** Telas que só existem na operação real (nunca com dados de exemplo). */
export const REAL_ONLY_PATHS = ["/gestao/alunas", "/gestao/atendimentos", "/gestao/virais", "/gestao/jornada", "/gestao/lives", "/gestao/comunidade", "/gestao/auditoria"] as const;
export const isRealOnlyPath = (pathname: string) => REAL_ONLY_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));

/** O Proxy deve negar (404) esta requisição? (Pré-filtro; a autorização é no servidor.) */
export function denyAdminDemoRequest(pathname: string, config: Pick<AppConfig, "adminDemo" | "authMode" | "gestaoReal">): boolean {
  if (!isAdminDemoPath(pathname)) return false;
  if (adminDemoAllowed(config)) return false;
  // Modo real (D192): só as áreas do menu da Gestão real (`GESTAO_NAV`); caminho desconhecido → 404.
  // A permissão de cada área é conferida no layout/tela e de novo no banco.
  if (gestaoRealAllowed(config)) return permissionForPath(pathname) === null;
  return true;
}

/**
 * Gestão sem sessão (pré-filtro do Proxy): 404 de verdade, sem renderizar nada do painel.
 * Não substitui a autorização (layout, telas e banco continuam conferindo o papel).
 */
export function denyAnonymousGestao(pathname: string, config: Pick<AppConfig, "adminDemo" | "authMode">, signedIn: boolean): boolean {
  return !signedIn && isAdminDemoPath(pathname) && !adminDemoAllowed(config);
}
