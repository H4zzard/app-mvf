/**
 * Versão do APLICATIVO (D179): identidade do build publicado, embutida por `next.config.ts`.
 * Separada das versões de DADOS (triagem, metodologia, aviso), que mudam por decisão versionada
 * e nunca por deploy. Puro: imports relativos `.ts`.
 */
export interface AppBuild {
  /** Id do build/deployment (muda a cada publicação). */
  id: string;
  /** Commit curto (7 caracteres) ou "sem-git". */
  commit: string;
  /** Horário do build, ISO. */
  builtAt: string;
}

/** O que `/api/versao` devolve. */
export interface VersionInfo {
  build: AppBuild;
  data: { triagem: string; metodologia: string; motor: string; aviso: string };
  /** Interruptor do service worker (`MVF_SW=desligado` remove o SW dos aparelhos). */
  sw: "ligado" | "desligado";
}

export function currentBuild(): AppBuild {
  return {
    id: process.env.NEXT_PUBLIC_MVF_BUILD_ID || "desconhecido",
    commit: process.env.NEXT_PUBLIC_MVF_COMMIT || "sem-git",
    builtAt: process.env.NEXT_PUBLIC_MVF_BUILT_AT || "",
  };
}

/** Rótulo curto para a aluna: “10/12/2026 · a1b2c3d”. Sem horário técnico nem id de deployment. */
export function versionLabel(b: Pick<AppBuild, "commit" | "builtAt">): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(b.builtAt);
  const date = m ? `${m[3]}/${m[2]}/${m[1]}` : null;
  return date ? `${date} · ${b.commit}` : b.commit;
}

/** Valida a resposta do servidor (nada de confiar em JSON solto). */
export function parseVersionInfo(raw: unknown): VersionInfo | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const b = r.build as Record<string, unknown> | undefined;
  const d = r.data as Record<string, unknown> | undefined;
  const str = (v: unknown) => typeof v === "string" && v.length > 0 && v.length <= 200;
  if (!b || !d || !str(b.id) || !str(b.commit) || typeof b.builtAt !== "string") return null;
  if (!str(d.triagem) || !str(d.metodologia) || !str(d.motor) || !str(d.aviso)) return null;
  if (r.sw !== "ligado" && r.sw !== "desligado") return null;
  return {
    build: { id: b.id as string, commit: b.commit as string, builtAt: b.builtAt as string },
    data: { triagem: d.triagem as string, metodologia: d.metodologia as string, motor: d.motor as string, aviso: d.aviso as string },
    sw: r.sw,
  };
}
