import type { MetadataRoute } from "next";
import { pwaManifest } from "@/config/pwa";

/** Manifesto do app instalado (D181): `/manifest.webmanifest`. */
export default function manifest(): MetadataRoute.Manifest {
  return pwaManifest();
}
