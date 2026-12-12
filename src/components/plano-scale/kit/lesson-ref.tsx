"use client";

import Link from "next/link";
import { useSession } from "@/components/layout/session-provider";
import { BookOpen } from "lucide-react";
import type { LessonRef } from "@/lib/plano-scale/types";

/**
 * Aula de apoio citada pelo PDF. Só vira link com um ID REAL do catálogo de aulas
 * (`catalogLessonId`); senão, mostra a pendência. Assistir à aula não conclui nenhuma tarefa.
 */
export function LessonRefCard({ lesson, returnAnchor }: { lesson: LessonRef; returnAnchor?: string }) {
  const where = lesson.pdfModule ? ` · ${lesson.pdfModule}` : "";
  // Link só quando a área de aulas está aberta para esta conta (senão levaria ao “Em breve”).
  const { aulas } = useSession();
  if (lesson.catalogLessonId && aulas) {
    const back = returnAnchor ? `?voltar=${encodeURIComponent(`/meu-plano/scale#${returnAnchor}`)}` : "";
    return (
      <Link href={`/aulas/${lesson.catalogLessonId}${back}`} className="flex min-h-11 items-center gap-2 rounded-xl border border-line px-3 py-2 text-sm font-medium text-accent hover:bg-blush">
        <BookOpen aria-hidden className="size-4 shrink-0" />
        {`Aula de apoio: ${lesson.title}`}
      </Link>
    );
  }
  return (
    <p className="flex items-start gap-2 rounded-xl bg-surface px-3 py-2 text-sm text-fg">
      <BookOpen aria-hidden className="mt-0.5 size-4 shrink-0 text-subtle" />
      <span className="min-w-0">
        {`Aula de apoio: ${lesson.title}${where}`}
        <span className="block text-xs text-muted">Ainda não disponível no app.</span>
      </span>
    </p>
  );
}
