import type { Metadata } from "next";
import { Suspense } from "react";
import { CoursesAdminView } from "@/components/gestao/courses-admin";
import { requireDemoGestao } from "@/lib/admin/gestao-mode";

export const metadata: Metadata = { title: "Cursos e aulas" };

/** Ferramenta DEMONSTRATIVA (memória + exportação): não existe na operação real. Sessão lida atrás de <Suspense>. */
export default function Page() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Carregando…</p>}>
      <Gated />
    </Suspense>
  );
}

async function Gated() {
  await requireDemoGestao();
  return <CoursesAdminView />;
}
