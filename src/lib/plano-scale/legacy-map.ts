/**
 * Compatibilidade com o plano anterior (motor v1 + Jornada 2.0).
 *
 * AUDITORIA (08/12/2026): o catálogo v1 (`src/demo/task-catalog.ts`) e as microetapas
 * (`src/demo/journey-catalog.ts`) são PROPOSTAS demonstrativas, com outra granularidade e outros
 * critérios. Nenhuma atividade antiga tem equivalência COMPROVADA com uma tarefa oficial do PDF
 * (títulos parecidos não bastam — ex.: “editar perfil” v1 não é o B04 com foto real/IA).
 * Por isso a tabela começa VAZIA. Conclusões antigas ficam no histórico do v1, intocadas, e o XP
 * real não muda. Para incluir uma equivalência, registre a evidência e aprove com a equipe.
 */
export interface LegacyEquivalence {
  legacyId: string;
  scaleTaskId: string;
  /** Por que é a MESMA ação prática (não só título parecido). */
  evidence: string;
  approvedBy: string;
}

export const LEGACY_EQUIVALENCES: readonly LegacyEquivalence[] = [];

/**
 * Conclusões antigas que podem ser reconhecidas no plano novo (idempotente: só devolve IDs ainda
 * sem registro). Com a tabela vazia, devolve sempre [].
 */
export function legacyCompletions(legacyStatus: Readonly<Record<string, string>>, already: Readonly<Record<string, unknown>>): string[] {
  return LEGACY_EQUIVALENCES.filter((e) => legacyStatus[e.legacyId] === "completed" && !already[e.scaleTaskId]).map((e) => e.scaleTaskId);
}
