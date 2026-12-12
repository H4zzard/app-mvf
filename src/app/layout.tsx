import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { BRAND } from "@/config/brand";
import { PWA_ICONS, PWA_THEME_COLOR } from "@/config/pwa";
import { Suspense } from "react";
import { AppUpdater } from "@/components/layout/app-updater";
import "./globals.css";

// Fonte da Dani (D184): Plus Jakarta Sans 400–800 (Google Fonts, licença OFL). O next/font baixa no build
// e serve pelo próprio app: o navegador da aluna não chama o Google. Fallback no token --font.
const body = Plus_Jakarta_Sans({
  variable: "--font-body",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: {
    default: BRAND.appName,
    template: `%s · ${BRAND.appName}`,
  },
  description: `${BRAND.tagline} — plataforma de ensino e operação para criadoras do TikTok Shop.`,
  robots: { index: false, follow: false },
  applicationName: BRAND.appName,
  // App instalado no iPhone (D181): tela cheia, título curto e ícone oficial. Barra de status “black” (D184, tema escuro): o conteúdo
  // começa abaixo dela (layout inalterado); a área segura inferior continua com env(safe-area-inset-*).
  appleWebApp: { capable: true, title: BRAND.shortName, statusBarStyle: "black" },
  icons: { apple: [{ url: PWA_ICONS.apple, sizes: "180x180", type: "image/png" }] },
};

export const viewport: Viewport = {
  themeColor: PWA_THEME_COLOR,
  colorScheme: "dark",
  // Permite usar env(safe-area-inset-*) no iPhone (notch e barra inferior).
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${body.variable} h-full antialiased`}>
      <body className="min-h-full">
        {children}
        <Suspense fallback={null}>
          <AppUpdater />
        </Suspense>
      </body>
    </html>
  );
}
