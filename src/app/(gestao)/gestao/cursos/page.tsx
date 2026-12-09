import type { Metadata } from "next";
import { CoursesAdminView } from "@/components/gestao/courses-admin";
import { requireDemoGestao } from "@/lib/admin/gestao-mode";

export const metadata: Metadata = { title: "Cursos e aulas" };

/** Ferramenta DEMONSTRATIVA (memória + exportação): não existe na operação real. */
export default async function Page() {
  await requireDemoGestao();
  return <CoursesAdminView />;
}
