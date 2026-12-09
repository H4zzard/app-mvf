import Link from "next/link";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import type { Permission } from "@/lib/auth/permissions";

/** Visão geral da operação real: só atalhos permitidos. Nenhum número inventado. */
export function RealOverview({ permissions }: { permissions: Permission[] }) {
  const items = [
    { href: "/gestao/alunas", title: "Alunas (MVF SCALE)", text: "Buscar uma aluna e ver a jornada: respostas que montam o plano, progresso e histórico.", permission: "students:read" as const },
    { href: "/gestao/atendimentos", title: "Atendimentos da Nina", text: "Lista, mensagens e exportação do TXT de atendimentos encerrados.", permission: "support:history" as const },
  ].filter((i) => permissions.includes(i.permission));
  return (
    <div className="space-y-6">
      <PageHeader title="Gestão" description="Operação real. Você vê só o que o seu papel permite." />
      {items.length === 0 ? <p className="text-sm text-muted">O seu papel ainda não tem telas de operação liberadas.</p> : null}
      <div className="grid gap-4 sm:grid-cols-2">
        {items.map((i) => (
          <Card key={i.href} className="p-5">
            <h2 className="font-serif text-lg font-semibold text-fg">
              <Link href={i.href} className="hover:underline">
                {i.title}
              </Link>
            </h2>
            <p className="mt-1 text-sm text-muted">{i.text}</p>
          </Card>
        ))}
      </div>
    </div>
  );
}
