"use client";

import { useEffect } from "react";
import type { ScaleBoot } from "@/lib/plano-scale/boot";
import { offerScaleBoot } from "./scale-presence";

/** Entrega à sessão do plano o estado lido NO SERVIDOR (sem importar o motor nas outras telas). */
export function ScaleBootOffer({ owner, boot }: { owner: string; boot: ScaleBoot }) {
  useEffect(() => {
    offerScaleBoot(owner, boot);
  }, [owner, boot]);
  return null;
}
