import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import PageLoading from "@/app/(app)/loading";
import { DaniJourney } from "@/components/jornada-dani/journey";
import { DaniEpoch } from "@/components/jornada-dani/epoch";
import { getDaniContext } from "@/lib/jornada-dani/server";
import { hasPrivacyAck, welcomeDone } from "@/lib/jornada-dani/registro";
import { DANI_PRIVACY_NOTICE } from "@/config/jornada-dani";

export const metadata: Metadata = { title: "Meu Plano" };

/**
 * Jornada da Dani (etapa 02 do redesign, D185): quiz → montando o plano → 3 vídeos → apresentação.
 * Portão NO SERVIDOR (`getDaniContext`): memória só no desenvolvimento local; persistido só com a
 * migration `dani_*` e o grupo autorizado. Fora disso, 404. A entrada das alunas não muda nesta etapa.
 *
 * Só na memória do desenvolvimento (nunca na conta real): `?passo=video-1|video-2|video-3|apresentacao`
 * abre direto essa tela SEM marcar nada como assistido, e `?simular=demora|erro` testa a espera em 95%
 * e o “Tentar de novo” da geração.
 */
export default function JornadaPage({ searchParams }: PageProps<"/jornada">) {
  return (
    <Suspense fallback={<PageLoading />}>
      <Gate searchParams={searchParams} />
    </Suspense>
  );
}

const STEPS: Record<string, number> = { "video-1": 0, "video-2": 1, "video-3": 2, apresentacao: 3 };

async function Gate({ searchParams }: { searchParams: PageProps<"/jornada">["searchParams"] }) {
  const ctx = await getDaniContext();
  if (!ctx) notFound();
  // Boas-vindas concluídas na conta real: o plano (mapa) é a próxima tela.
  if (ctx.mode === "persistido" && ctx.state.generation.status === "concluida" && welcomeDone(ctx.state, ctx.skip) && hasPrivacyAck(ctx.state, DANI_PRIVACY_NOTICE.version))
    redirect("/jornada/plano");
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);
  const dev = ctx.mode === "memoria";
  const passo = one(sp.passo);
  const simular = one(sp.simular);
  return (
    <>
      <DaniEpoch value={ctx.state.resets} />
      <DaniJourney
      mode={ctx.mode}
      test={ctx.test}
      skip={ctx.skip}
      initial={ctx.state}
      previewStep={dev && passo !== undefined && passo in STEPS ? STEPS[passo] : null}
      simulate={dev && (simular === "demora" || simular === "erro") ? simular : null}
      />
    </>
  );
}
