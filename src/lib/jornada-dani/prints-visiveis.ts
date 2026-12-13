/**
 * Prints da Dani VISÍVEIS na atividade (D195). PURO (imports relativos `.ts`).
 *
 * No protótipo, os prints de cada passo (`g`, 77 imagens) e os guias do B03 (`qhow`, 8 imagens) só apareciam depois
 * de tocar em “Quero o passo a passo”: para a aluna, a atividade parecia não ter print. Aqui só muda o ESTADO
 * INICIAL da tela (o molde `card-render.ts` continua idêntico ao `renderCard` original, há teste):
 * - passo com prints e ainda não feito começa ABERTO, com os prints logo abaixo da instrução;
 * - a aluna pode fechar (“Fechar”) e reabrir; marcar o passo como feito fecha (como no protótipo);
 * - `false` gravado na tela = fechado por escolha da aluna; ausente = padrão.
 * Passos “Quero fazer esse formato” (`exp`, sem print) continuam fechados por padrão.
 */
export interface StepWithGuide {
  g?: unknown;
}

/** Abertura efetiva de cada passo (`marks.how` do molde). */
export function effectiveHow(steps: readonly StepWithGuide[], how: Readonly<Record<number, boolean | undefined>>, task: Readonly<Record<number, boolean>>): Record<number, boolean> {
  const out: Record<number, boolean> = {};
  steps.forEach((s, i) => {
    const chosen = how[i];
    out[i] = chosen !== undefined ? chosen : !!s.g && !task[i];
  });
  return out;
}

/** B03 “Confira a conta”: perguntas com guia de prints (pessoal, pública, duas etapas). A pergunta 2 não tem guia. */
export const CONFERIR_GUIDE_QUESTIONS = [0, 2, 3] as const;

/** Abertura efetiva dos guias do B03: abertos por padrão. */
export function effectiveQhow(qhow: Readonly<Record<number, boolean | undefined>>): Record<number, boolean> {
  const out: Record<number, boolean> = { ...(qhow as Record<number, boolean>) };
  for (const i of CONFERIR_GUIDE_QUESTIONS) out[i] = qhow[i] !== undefined ? !!qhow[i] : true;
  return out;
}
