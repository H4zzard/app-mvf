import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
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
};

export default nextConfig;
