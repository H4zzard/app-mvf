import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GestaoHeader } from "@/components/gestao/gestao-header";
import { NoAccess } from "@/components/gestao/no-access";
import { areaAccess } from "@/lib/admin/gestao-mode";
import { communityMe } from "@/lib/comunidade/server";
import { PRESENTATION_CHANNEL } from "@/config/jornada-dani";

export const metadata: Metadata = { title: "Comunidade" };

/**
 * Tribo (D201/D202): Lives + avisos por turma, reais (o chat geral saiu na D202). A moderação acontece no próprio chat (botão “Ocultar”, só
 * admin e moderação, auditado); avisos são publicados na aba da turma por admin ou especialista. Nada de exemplo aqui.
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
  const me = await communityMe();
  const active = me.ok;
  return (
    <div className="space-y-4">
      <GestaoHeader title="Comunidade" description="Situação real da comunidade no app. Esta tela não mostra exemplos." />
      <ul className="space-y-3 text-sm">
        <li className="rounded-2xl border border-line bg-card p-4 shadow-card">
          <p className="font-semibold text-fg">{active ? "Comunidade ativa para as alunas" : "Comunidade aguardando ativação no banco"}</p>
          <p className="mt-1 text-muted">
            {active
              ? "Abas da Tribo: Lives (todas veem; só a turma MVF SCALE e a equipe entram), Avisos MVF (só turma MVF) e Avisos SCALE (só turma MVF SCALE). A equipe vê todas. As lives são cadastradas em Gestão → Lives."
              : "Aplique a migration 20261222120000_comunidade_e_turmas.sql no SQL Editor do Supabase. Até lá, as alunas veem a Comunidade como “Em breve”."}
          </p>
          {active ? (
            <Link href="/comunidade" className="mt-2 inline-flex min-h-11 items-center font-semibold text-accent hover:underline">
              Abrir a Tribo
            </Link>
          ) : null}
        </li>
        <li className="rounded-2xl border border-line bg-card p-4 shadow-card">
          <p className="font-semibold text-fg">Quem faz o quê</p>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-muted">
            <li>Publicar avisos: administradores e especialistas, na aba de avisos da turma.</li>
            <li>Ocultar mensagem de outra pessoa: administradores e moderação, pelo botão “Ocultar” na mensagem (fica na auditoria; nada é apagado do banco).</li>
            <li>A turma vem da compra na Kiwify (produto MVF ou Acompanhamento MVF SCALE) ou da conta manual criada em Alunas.</li>
          </ul>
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
