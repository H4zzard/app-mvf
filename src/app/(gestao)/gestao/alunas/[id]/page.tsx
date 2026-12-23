import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { ProgressBar } from "@/components/ui/progress-bar";
import { GestaoErrorNote } from "@/components/gestao/gestao-error";
import { fmtDateTime } from "@/components/gestao/fmt";
import { getDaniResetPreview, getDaniStudent, getResetPreview, getScaleStudent } from "@/lib/admin/gestao-server";
import { DaniJourneyCard } from "@/components/gestao/dani-journey";
import { ResetTriageCard } from "@/components/gestao/reset-triage";
import { ResetDaniCard } from "@/components/gestao/reset-dani";
import { TestAccessCard } from "@/components/gestao/test-access";
import { AccountManager } from "@/components/gestao/account-manager";
import { loadAccountManagement } from "@/lib/contas-manuais/gerenciar";
import { ALL_FIELDS, QUESTIONS, type FieldId, type TriagemAnswers } from "@/lib/triagem/questions";
import { answerLabel } from "@/lib/triagem/rules";
import { ACCESS_STATE_LABEL, NAME_PENDING, NAME_SOURCE_LABEL, ROLE_LABELS, accessOrigins } from "@/lib/admin/gestao-real";

export const metadata: Metadata = { title: "Aluna" };

const TEAM = new Set<string>(QUESTIONS.filter((q) => q.usage === "equipe").map((q) => q.id));

/**
 * Detalhe da jornada (operação real, `students:read`; consulta registrada). Perguntas 3–6 só com
 * `students:sensitive` E pedido explícito (`?equipe=1`), registrado como leitura sensível.
 */
export default function Page(props: PageProps<"/gestao/alunas/[id]">) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Carregando…</p>}>
      <Content {...props} />
    </Suspense>
  );
}

/** Conteúdo: lê sessão/URL atrás de <Suspense> (Cache Components). */
async function Content({ params, searchParams }: PageProps<"/gestao/alunas/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const wantTeam = sp.equipe === "1";
  const r = await getScaleStudent(id, wantTeam);
  const back = (
    <Link href="/gestao/alunas" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-accent hover:underline">
      <ArrowLeft aria-hidden className="size-4" />
      Alunas
    </Link>
  );
  if (!r.ok) {
    return (
      <div className="space-y-4">
        {back}
        <GestaoErrorNote error={r.error} />
      </div>
    );
  }
  const { detail: d, canSensitive } = r;
  // Reinício (D178): só admin vê a prévia; só contas da lista de teste mostram a ação.
  const reset = await getResetPreview(id);
  // Jornada da Dani (D189): leitura própria e auditada; comerciais só com o mesmo pedido explícito.
  const dani = await getDaniStudent(id, wantTeam && canSensitive);
  // “Reiniciar quiz” (D190 → D196): só admin; QUALQUER conta (o tipo da conta não restringe).
  const daniReset = await getDaniResetPreview(id);
  // Gerenciar conta (D207): só admin (`students:manage`); para os outros papéis o cartão não aparece.
  const manage = await loadAccountManagement(id);
  const answers = (d.triage?.answers ?? {}) as TriagemAnswers;
  const answered = ALL_FIELDS.filter((f) => !TEAM.has(f.id) && answers[f.id as FieldId] !== undefined);
  return (
    <div className="space-y-6">
      {back}
      <PageHeader
        title={d.name ?? d.email}
        description={`${d.name ? `${d.email} · nome ${d.nameSource ? NAME_SOURCE_LABEL[d.nameSource] : "informado"}` : NAME_PENDING}${d.hasAccess ? "" : " · sem acesso ativo"}`}
      />

      <Card className="space-y-3 p-5">
        <CardHeader title="Acesso" />
        <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-muted">Origem</dt>
            <dd className="text-fg">{accessOrigins(d.access).join(" · ") || "Sem direito registrado"}</dd>
          </div>
          <div>
            <dt className="text-muted">Situação</dt>
            <dd className="text-fg">{ACCESS_STATE_LABEL[d.access.state]}</dd>
          </div>
          <div>
            <dt className="text-muted">Papel</dt>
            <dd className="text-fg">{d.access.roles.map((r) => ROLE_LABELS[r]).join(" · ") || "Aluna"}</dd>
          </div>
          <div>
            <dt className="text-muted">Conta de teste</dt>
            <dd className="text-fg">{d.access.testLabel ? `Sim (${d.access.testLabel})` : "Não"}</dd>
          </div>
          <div>
            <dt className="text-muted">Grupo controlado</dt>
            <dd className="text-fg">{d.access.rollout ? "Sim" : "Não"}</dd>
          </div>
        </dl>
      </Card>

      {manage.ok ? <AccountManager id={id} {...manage.value} /> : null}

      {daniReset.ok ? (
        <>
          <ResetDaniCard id={id} name={d.name} email={d.email} preview={daniReset.preview} />
          <TestAccessCard id={id} email={d.email} preview={daniReset.preview} />
        </>
      ) : daniReset.error === "banco_desatualizado" || daniReset.error === "falha" ? (
        <p className="rounded-xl border border-line bg-surface px-4 py-3 text-sm text-muted">
          Reiniciar quiz indisponível neste banco agora. Confira se as migrations `20261217120000_gestao_nomes_e_reinicio_dani.sql` e
          `20261220120000_reinicio_quiz_e_teste_jornada.sql` foram aplicadas.
        </p>
      ) : null}

      <Card className="space-y-3 p-5">
        <CardHeader title="Plano MVF SCALE" description="Jornada anterior (triagem SCALE ou questionário antigo)." />
        {d.plan ? (
          <>
            <ProgressBar value={d.plan.percent} label={`Progresso: ${d.plan.done} de ${d.plan.total} tarefas`} />
            <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-muted">Próximo passo</dt>
                <dd className="text-fg">{d.plan.next ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-muted">Atualizado</dt>
                <dd className="text-fg">{fmtDateTime(d.plan.updatedAt)}</dd>
              </div>
              <div>
                <dt className="text-muted">Versão da metodologia</dt>
                <dd className="text-fg">
                  {d.plan.methodologyVersion}
                  {d.plan.stale ? " (anterior à atual)" : ""}
                </dd>
              </div>
            </dl>
          </>
        ) : (
          <p className="text-sm text-muted">Plano ainda não gerado.</p>
        )}
      </Card>

      <Card className="space-y-3 p-5">
        <CardHeader
          title="Respostas da triagem SCALE"
          description={d.triage ? `${d.triage.status === "entregue" ? "Entregue" : "Em andamento"} · aviso de dados: ${d.triage.privacyVersion ? `versão ${d.triage.privacyVersion}, ${fmtDateTime(d.triage.privacyAckAt)}` : "não aceito"}` : "Triagem ainda não iniciada."}
        />
        {answered.length ? (
          <dl className="divide-y divide-line text-sm">
            {answered.map((f) => (
              <div key={f.id} className="grid gap-1 py-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] sm:gap-4">
                <dt className="text-muted">{f.text}</dt>
                <dd className="break-words text-fg">{answerLabel(f.id, answers)}</dd>
              </div>
            ))}
          </dl>
        ) : null}
      </Card>

      <DaniJourneyCard result={dani} />

      {canSensitive ? (
        <Card className="space-y-3 p-5">
          <CardHeader title="Dados para a equipe (perguntas 3 a 6)" description="Sensível: abrir registra uma consulta própria. Inclui as respostas comerciais da jornada da Dani (Q3–Q6 e Q22), quando houver." />
          {wantTeam ? (
            <>
              {d.team ? (
                <dl className="divide-y divide-line text-sm">
                  {QUESTIONS.filter((q) => TEAM.has(q.id)).map((q) => (
                    <div key={q.id} className="grid gap-1 py-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] sm:gap-4">
                      <dt className="text-muted">{q.text}</dt>
                      <dd className="break-words text-fg">{answerLabel(q.id, d.team as TriagemAnswers)}</dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p className="text-sm text-muted">Triagem SCALE: sem respostas para a equipe.</p>
              )}
              {dani.ok && dani.summary?.teamAnswers?.length ? (
                <>
                  <h3 className="pt-2 text-sm font-semibold text-fg">Jornada da Dani (respostas comerciais)</h3>
                  <dl className="divide-y divide-line text-sm">
                    {dani.summary.teamAnswers.map((r) => (
                      <div key={r.id} className="grid gap-1 py-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] sm:gap-4">
                        <dt className="text-muted">{r.question}</dt>
                        <dd className="break-words text-fg">{r.answer}</dd>
                      </div>
                    ))}
                  </dl>
                </>
              ) : null}
            </>
          ) : (
            <Link href={`/gestao/alunas/${id}?equipe=1`} className="inline-flex min-h-11 items-center text-sm font-semibold text-accent hover:underline">
              Mostrar dados para a equipe
            </Link>
          )}
        </Card>
      ) : null}

      {reset.ok ? (
        reset.preview.isTestAccount ? (
          <ResetTriageCard id={id} account={d.email} preview={reset.preview} />
        ) : (
          <p className="rounded-xl border border-line bg-surface px-4 py-3 text-sm text-muted">
            Reiniciar triagem SCALE: disponível só para contas de teste (a lista é mantida pela equipe técnica com `npm run scale:test-account`).
            Para refazer o quiz oficial da Dani, use “Reiniciar quiz” (acima).
          </p>
        )
      ) : reset.error === "falha" ? (
        // Só chega aqui quem já passou pela permissão (admin): função ausente ou banco indisponível.
        <p className="rounded-xl border border-line bg-surface px-4 py-3 text-sm text-muted">
          Reiniciar triagem SCALE indisponível neste banco agora. Confira se a migration `20261210120000_scale_reinicio_triagem.sql` foi aplicada.
        </p>
      ) : null}

      <Card className="space-y-3 p-5">
        <CardHeader title="Histórico de planos" description="Cada montagem ou replanejamento fica guardado." />
        {d.history.length ? (
          <ol className="space-y-1 text-sm">
            {d.history.map((h) => (
              <li key={`${h.revision}-${h.journeyId}`} className="text-fg">
                {fmtDateTime(h.createdAt)} · metodologia {h.methodologyVersion}
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-sm text-muted">Nenhum plano montado.</p>
        )}
      </Card>
    </div>
  );
}
