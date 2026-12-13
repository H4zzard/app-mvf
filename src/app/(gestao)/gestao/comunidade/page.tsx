import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { GestaoHeader } from "@/components/gestao/gestao-header";
import { NoAccess } from "@/components/gestao/no-access";
import { areaAccess } from "@/lib/admin/gestao-mode";
import { PRESENTATION_CHANNEL } from "@/config/jornada-dani";

export const metadata: Metadata = { title: "Comunidade" };

/**
 * Comunidade (D192), depois de inspecionar o que existe: o módulo das alunas é DEMONSTRATIVO (memória do navegador,
 * só na demo local; alunas reais veem “Em breve”). Não há publicações, comentários, denúncias nem membros reais no
 * banco — portanto não há o que moderar. Nada de posts inventados. O canal oficial de apresentação não é definido aqui.
 */
export default function Page() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Carregando…</p>}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const access = await areaAccess("community:moderate");
  if (access.kind === "demo") notFound();
  if (access.kind === "forbidden") return <NoAccess title="Comunidade" />;
  return (
    <div className="space-y-4">
      <GestaoHeader title="Comunidade" description="Situação real da comunidade no app. Esta tela não mostra exemplos." />
      <ul className="space-y-3 text-sm">
        <li className="rounded-2xl border border-line bg-card p-4 shadow-card">
          <p className="font-semibold text-fg">Comunidade dentro do app: ainda não existe para alunas reais</p>
          <p className="mt-1 text-muted">
            O módulo “Comunidade” só funciona na demonstração local (dados de exemplo em memória). Para as alunas, ele aparece como “Em breve”. Não há
            publicações, comentários, denúncias ou membros reais gravados no banco, então não há fila de moderação. Quando houver um backend real, a moderação
            usará a permissão “Moderar comunidade” (admin e moderação), já conferida no servidor.
          </p>
        </li>
        <li className="rounded-2xl border border-line bg-card p-4 shadow-card">
          <p className="font-semibold text-fg">Canal oficial de apresentação (Tribo)</p>
          <p className="mt-1 text-muted">
            {PRESENTATION_CHANNEL
              ? `Definido: ${PRESENTATION_CHANNEL.label}.`
              : "Não definido. A definição é do operador (decisão registrada); até lá o app não publica nem anuncia apresentações."}
          </p>
        </li>
      </ul>
    </div>
  );
}
