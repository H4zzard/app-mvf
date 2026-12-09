import "server-only";
import { PRIVACY_NOTICE } from "@/config/primeiro-acesso";
import { METHODOLOGY_VERSION } from "@/lib/plano-scale/catalog";
import { ENGINE_VERSION } from "@/lib/plano-scale/engine";
import { TRIAGEM_VERSION } from "@/lib/triagem/questions";
import { currentBuild, type VersionInfo } from "./version";

/** `MVF_SW=desligado` serve um service worker que se remove (interruptor de emergência). */
export function serviceWorkerEnabled(): boolean {
  return process.env.MVF_SW !== "desligado";
}

export function versionInfo(): VersionInfo {
  return {
    build: currentBuild(),
    data: { triagem: TRIAGEM_VERSION, metodologia: METHODOLOGY_VERSION, motor: ENGINE_VERSION, aviso: PRIVACY_NOTICE.version },
    sw: serviceWorkerEnabled() ? "ligado" : "desligado",
  };
}
