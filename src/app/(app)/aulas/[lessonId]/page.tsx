import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound, permanentRedirect } from "next/navigation";
import { LessonDetail } from "@/components/aulas/lesson-detail";
import { catalog } from "@/lib/catalog";
import { effectiveOfficialCatalog, getAulasView } from "@/lib/aulas-r2/server";
import PageLoading from "@/app/(app)/loading";

export const metadata: Metadata = { title: "Aula" };

export default function Page({ params }: PageProps<"/aulas/[lessonId]">) {
  return (
    <Suspense fallback={<PageLoading />}>
      <LessonPage params={params} />
    </Suspense>
  );
}

async function LessonPage({ params }: { params: PageProps<"/aulas/[lessonId]">["params"] }) {
  const { lessonId } = await params;
  const { view } = await getAulasView();
  // O layout já mostra “Em breve” para quem não vê a área; aqui só resolve a aula no catálogo certo.
  if (view === "placeholder") return null;
  const api = view === "real" ? await effectiveOfficialCatalog() : catalog;
  const lesson = api.getLesson(lessonId);
  if (!lesson) notFound(); // inexistente, oculta ou (para alunas) aula de exemplo
  // ID antigo (alias de compatibilidade) → endereço canônico da aula.
  if (lesson.id !== lessonId) permanentRedirect(`/aulas/${lesson.id}`);
  return <LessonDetail lessonId={lessonId} />;
}
