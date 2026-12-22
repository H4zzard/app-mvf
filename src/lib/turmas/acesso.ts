/**
 * O que cada turma enxerga (D203, pedido do operador). Módulo PURO (imports relativos `.ts`).
 *
 * - Turma **MVF**: só o que é do MVF. Nada do SCALE: nem os avisos do SCALE, nem as aulas/módulos do SCALE.
 * - Turma **MVF SCALE**: TUDO do SCALE e TUDO do MVF (avisos das duas turmas, todas as aulas).
 * - **Equipe**: tudo.
 * - Sem turma reconhecida (conta manual antiga): como MVF (nunca vê SCALE).
 * O banco confere de novo os avisos (`private.community_can_read`); as aulas são filtradas no servidor
 * (`effectiveCatalogForViewer`) e a reprodução recusa aula que a pessoa não enxerga.
 */
import type { CatalogFile } from "../../types/catalog.ts";

/** Módulos exclusivos do SCALE (IDs estáveis do catálogo oficial). Novo módulo do SCALE = acrescentar aqui. */
export const SCALE_ONLY_MODULE_IDS: readonly string[] = ["m-acompanhamento-scale"];

export interface TurmaViewer {
  turma: "mvf" | "scale" | null;
  staff: boolean;
}

/** Vê o conteúdo do SCALE? Só a turma SCALE e a equipe. */
export const seesScale = (v: TurmaViewer | null): boolean => !!v && (v.staff || v.turma === "scale");

/** Catálogo sem os módulos (e aulas e materiais) do SCALE para quem não vê o SCALE. */
export function catalogForViewer(file: CatalogFile, scale: boolean): CatalogFile {
  if (scale) return file;
  const hidden = new Set(SCALE_ONLY_MODULE_IDS);
  const hiddenLessons = new Set(file.lessons.filter((l) => hidden.has(l.moduleId)).map((l) => l.id));
  return {
    ...file,
    modules: file.modules.filter((m) => !hidden.has(m.id)),
    lessons: file.lessons.filter((l) => !hiddenLessons.has(l.id)),
    materials: file.materials.filter((m) => !m.lessonId || !hiddenLessons.has(m.lessonId)),
    lessonAliases: Object.fromEntries(Object.entries(file.lessonAliases).filter(([, to]) => !hiddenLessons.has(to))),
  };
}
