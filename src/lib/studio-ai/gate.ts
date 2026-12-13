/**
 * Liberação do Estúdio IA (D193). PURO (imports relativos, testável).
 *
 * `MVF_ESTUDIO` (servidor):
 * - vazio / "todas" (padrão) → toda aluna com acesso ATIVO usa o Estúdio (só produtos oficiais aprovados);
 * - "equipe" (ou o antigo "previa") → só papéis de equipe (admin, expert, suporte, moderação);
 * - "desligado" → nenhuma conta real (mostra “Em breve”). A demo local continua.
 * Conta REAL usa sempre o escopo `publicado` (só produtos oficiais aprovados), com ou sem prévia: produto de exemplo
 * nunca chega ao Estúdio fora da demo local (validação em produção, D193 — `MVF_PREVIEW_MODULES=all` não abre fixture aqui).
 */
export type StudioRelease = "todas" | "equipe" | "desligado";

export function readStudioRelease(env: Record<string, string | undefined> = process.env): StudioRelease {
  const v = (env.MVF_ESTUDIO ?? "").trim().toLowerCase();
  if (["desligado", "off", "false", "0", "nao", "não"].includes(v)) return "desligado";
  if (v === "equipe" || v === "previa" || v === "prévia") return "equipe";
  return "todas";
}

export type StudioViewer = { kind: "demo" } | { kind: "member"; staff: boolean } | { kind: "other" };
export type StudioScope = "completo" | "publicado";

/** null = sem Estúdio (o servidor mostra “Em breve” e recusa as Actions). */
export function decideStudio(viewer: StudioViewer, release: StudioRelease): { scope: StudioScope } | null {
  if (viewer.kind === "demo") return { scope: "completo" };
  if (viewer.kind !== "member" || release === "desligado") return null;
  if (release === "todas" || viewer.staff) return { scope: "publicado" };
  return null;
}
