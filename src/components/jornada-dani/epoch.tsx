"use client";

import { useLayoutEffect } from "react";

/**
 * Época da jornada nesta aba (número de reinícios feitos pela equipe, D190). Vem do servidor junto com a
 * página e acompanha TODA intenção enviada: se a equipe reiniciar a jornada, a aba antiga é recusada
 * (“Recarregue a página”) em vez de regravar respostas velhas na jornada nova. Não é dado da aluna e não
 * vai para armazenamento nenhum (só memória da aba).
 */
let current = 0;

export const daniEpoch = (): number => current;

export function DaniEpoch({ value }: { value: number }) {
  useLayoutEffect(() => {
    current = value;
  }, [value]);
  return null;
}
