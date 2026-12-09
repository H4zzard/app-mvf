import type { NextConfig } from "next";
import { execSync } from "node:child_process";

/*
 * Identidade do build (D179). DETERMINÍSTICA: o `next.config.ts` é avaliado mais de uma vez (build,
 * `next start`, processos do dev), então nada de horário fora da Vercel — senão o id muda entre
 * avaliações e o app acha que há versão nova o tempo todo (laço de recarga).
 * - Vercel: id do deployment (o mesmo da proteção contra versões misturadas) + horário do build
 *   (a configuração é avaliada uma única vez, no build);
 * - fora da Vercel: `local-<commit>` e a data do commit (dois builds do mesmo commit têm o mesmo id;
 *   para testes, `MVF_BUILD_ID`).
 * A versão do APP é separada das versões de dados (triagem, metodologia, aviso), que vêm do
 * servidor em `/api/versao`.
 */
function git(args: string): string | null {
  try {
    return execSync(`git ${args}`, { stdio: ["ignore", "pipe", "ignore"] }).toString().trim() || null;
  } catch {
    return null;
  }
}
/** Mesmo valor de `PHASE_DEVELOPMENT_SERVER` (next/constants), sem importar (o teste roda no Node puro). */
const PHASE_DEVELOPMENT_SERVER = "phase-development-server";
const ON_VERCEL = process.env.VERCEL === "1" || Boolean(process.env.VERCEL_DEPLOYMENT_ID);
const COMMIT = (process.env.VERCEL_GIT_COMMIT_SHA ?? git("rev-parse --short=7 HEAD") ?? "sem-git").slice(0, 7);
const BUILT_AT = ON_VERCEL ? new Date().toISOString() : (git("log -1 --format=%cI") ?? "");
// `NEXT_DEPLOYMENT_ID` primeiro: com a Skew Protection, é o id que o próprio Next usa (`?dpl=`).
const BUILD_ID = process.env.MVF_BUILD_ID || process.env.NEXT_DEPLOYMENT_ID || process.env.VERCEL_DEPLOYMENT_ID || `local-${COMMIT}`;
/**
 * `deploymentId` do Next: na Vercel quem define é a plataforma (Skew Protection injeta `NEXT_DEPLOYMENT_ID`; um
 * valor diferente no config ABORTA o build, e ids próprios não podem começar com `dpl_`). Fora da Vercel, o
 * nosso id; no desenvolvimento, nenhum.
 */
function nextDeploymentId(phase: string): string | undefined {
  if (phase === PHASE_DEVELOPMENT_SERVER) return undefined;
  if (ON_VERCEL || process.env.NEXT_DEPLOYMENT_ID) return undefined;
  return BUILD_ID;
}

/** Respostas que NUNCA podem vir de cache (service worker e verificação de versão). */
const NO_STORE = [
  { key: "Cache-Control", value: "no-cache, no-store, must-revalidate, max-age=0" },
  { key: "CDN-Cache-Control", value: "no-store" },
  { key: "Vercel-CDN-Cache-Control", value: "no-store" },
];

const nextConfig = (phase: string): NextConfig => ({
  cacheComponents: true,
  // Arquivos estáticos com `?dpl=<build>` e recarga completa quando o servidor já está em outro build.
  // No desenvolvimento não há publicação: sem id (evita recargas a cada recompilação).
  deploymentId: nextDeploymentId(phase),
  env: {
    NEXT_PUBLIC_MVF_BUILD_ID: BUILD_ID,
    NEXT_PUBLIC_MVF_COMMIT: COMMIT,
    NEXT_PUBLIC_MVF_BUILT_AT: BUILT_AT,
  },
  // Indicador de dev do Next fica à direita para não cobrir o botão da sidebar recolhida.
  // Na gravação pelo celular (`npm run dev:lan`) ele é escondido para não aparecer no vídeo.
  devIndicators: process.env.MVF_HIDE_DEV_INDICATOR === "true" ? false : { position: "bottom-right" },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // Cabeçalhos de segurança em todas as rotas (P2-2). `frame-ancestors`/`X-Frame-Options` só impedem
  // que OUTROS sites embutam o app (clickjacking); o player de aulas continua embutindo vídeos.
  // A CSP completa (scripts/estilos) fica para depois, testada antes em modo Report-Only.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
      { source: "/sw.js", headers: [...NO_STORE, { key: "Service-Worker-Allowed", value: "/" }, { key: "Content-Type", value: "application/javascript; charset=utf-8" }] },
      { source: "/api/versao", headers: NO_STORE },
      // Miniaturas dos Vídeos Virais (WebP pequeno, versionado): cache de 1 dia + revalidação em segundo plano.
      // Trocar uma miniatura = novo nome de arquivo ou esperar o prazo (ver docs/VIDEOS_VIRAIS.md).
      {
        source: "/virais/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
      },
    ];
  },
  // A raiz leva ao Início. Quando houver login, a raiz poderá apontar
  // para a tela de acesso (com verificação no servidor).
  async redirects() {
    return [
      { source: "/", destination: "/inicio", permanent: false },
      { source: "/virais", destination: "/videos-virais", permanent: false },
      // Navegação 2.0: o menu “Mais” deixou de existir; links antigos vão para a central do Perfil.
      { source: "/mais", destination: "/perfil", permanent: false },
    ];
  },
});

export default nextConfig;
