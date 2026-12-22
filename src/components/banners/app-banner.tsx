import { Suspense } from "react";
import { connection } from "next/server";
import { getViewer } from "@/lib/auth/viewer";
import { bannerPublicUrl, publishedBannerConfig } from "@/lib/banners/server";
import { brDate, isExternalHref, PLACEMENT_LABEL, visibleSlides, type BannerPlacement } from "@/lib/banners/rules";
import { BannerCarousel, type CarouselSlide } from "./banner-carousel";

/**
 * Banner do topo do Início e das Aulas (D199). Decidido NO SERVIDOR: só alunas com acesso ativo (a demo local não
 * tem banner), só slides ligados, com imagem e dentro do período. Sem slide = nada (o topo fica como antes).
 */
export function AppBanner({ placement, className }: { placement: BannerPlacement; className?: string }) {
  return (
    <Suspense fallback={null}>
      <Load placement={placement} className={className} />
    </Suspense>
  );
}

async function Load({ placement, className }: { placement: BannerPlacement; className?: string }) {
  const viewer = await getViewer();
  if (viewer.kind !== "member") return null;
  await connection();
  const config = await publishedBannerConfig();
  const slides: CarouselSlide[] = visibleSlides(config, placement, brDate(new Date())).flatMap((s) => {
    const src = bannerPublicUrl(s.desktop.key);
    if (!src) return [];
    return [{ position: s.position, src, mobileSrc: s.mobile ? bannerPublicUrl(s.mobile.key) : null, alt: s.alt, href: s.href, external: s.href ? isExternalHref(s.href) : false }];
  });
  if (!slides.length) return null;
  return (
    <div className={className}>
      <BannerCarousel slides={slides} label={`Destaques: ${PLACEMENT_LABEL[placement]}`} />
    </div>
  );
}
