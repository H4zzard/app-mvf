"use client";

import Link from "next/link";
import { History } from "lucide-react";
import { usePlan } from "@/components/plan/plan-provider";

/**
 * Aluna com plano anterior VÁLIDO que também tem o plano MVF SCALE: o plano anterior continua dela,
 * com o progresso e o histórico intactos, em `/meu-plano`. Só aparece se existir plano anterior GRAVADO
 * (questionário antigo sem plano não conta, D176: `/meu-plano` a levaria ao plano novo).
 * Não altera nada: é só o caminho de volta.
 */
export function LegacyPlanLink() {
  const { plan, savedPlan } = usePlan();
  if (!plan || !savedPlan) return null;
  return (
    <Link
      href="/meu-plano"
      className="inline-flex min-h-11 items-center gap-2 rounded-full px-1 text-sm font-semibold text-accent hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
    >
      <History aria-hidden className="size-4" />
      Ver o meu plano anterior
    </Link>
  );
}
