import { Card, CardHeader } from "@/components/ui/card";
import { ProgressBar } from "@/components/ui/progress-bar";
import { fmtDateTime } from "@/components/gestao/fmt";
import type { GestaoError } from "@/lib/admin/gestao-server";
import { HISTORY_LABEL, type DaniGestaoSummary } from "@/lib/jornada-dani/gestao";

const ERROR_TEXT: Record<GestaoError, string> = {
  indisponivel: "Esta tela só existe na operação real.",
  sem_permissao: "O seu papel não permite ver a jornada da Dani.",
  nao_encontrado: "Não encontramos este registro.",
  falha: "Não conseguimos carregar a jornada da Dani agora. Tente de novo em instantes.",
  banco_desatualizado: "A consulta da jornada da Dani depende da migration 20261216120000_jornada_dani_gestao.sql, que ainda não foi aplicada neste banco.",
};

const PRESENTATION: Record<DaniGestaoSummary["presentation"], string> = {
  publicada: "Publicada",
  rascunho: "Rascunho (não publicado)",
  "nao-iniciada": "Não iniciada",
};

/**
 * Jornada da Dani (nova, D189) no detalhe da aluna: só leitura, separada do plano SCALE anterior. Respostas
 * comerciais (Q3–Q6/Q22) NÃO aparecem aqui: ficam no cartão “Dados para a equipe”, com pedido explícito.
 */
export function DaniJourneyCard({ result }: { result: { ok: true; summary: DaniGestaoSummary | null } | { ok: false; error: GestaoError } }) {
  return (
    <Card className="space-y-3 p-5">
      <CardHeader title="Jornada da Dani (nova)" description="Quiz, boas-vindas e mapa da nova jornada. Separada do plano SCALE anterior." />
      {!result.ok ? (
        <p className="text-sm text-muted">{ERROR_TEXT[result.error]}</p>
      ) : !result.summary ? (
        <p className="text-sm text-muted">Esta conta não começou a jornada nova.</p>
      ) : (
        <Summary s={result.summary} />
      )}
    </Card>
  );
}

function Summary({ s }: { s: DaniGestaoSummary }) {
  return (
    <>
      {s.plan ? (
        <>
          <ProgressBar value={s.plan.percent} label={`Progresso: ${s.plan.done} de ${s.plan.total} cards`} />
          <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
            <Item label="Caminho" value={s.plan.caminho} />
            <Item label="Próxima etapa" value={s.plan.next ?? "Plano concluído"} />
            <Item label="Plano gerado" value={fmtDateTime(s.plan.generatedAt)} />
            <Item label="Mudanças de fase" value={s.plan.phaseChanges ? `${s.plan.phaseChanges} (última: ${fmtDateTime(s.plan.recalculatedAt)})` : "Nenhuma"} />
            <Item label="Para depois" value={String(s.plan.later)} />
            <Item label="Cheguei a 1.000" value={s.plan.k1At ? fmtDateTime(s.plan.k1At) : "Não"} />
          </dl>
        </>
      ) : (
        <p className="text-sm text-muted">Quiz em andamento: o plano ainda não foi gerado.</p>
      )}
      <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
        {s.videos.map((v) => (
          <Item key={v.slot} label={`Vídeo ${v.slot}`} value={v.watchedAt ? `Assistido · ${fmtDateTime(v.watchedAt)}` : "Pendente"} />
        ))}
        <Item label="Apresentação na Tribo" value={PRESENTATION[s.presentation]} />
        <Item label="Boas-vindas" value={s.welcomeDone ? "Concluídas" : "Pendentes"} />
      </dl>
      {s.planAnswers.length ? (
        <details className="text-sm">
          <summary className="min-h-11 cursor-pointer py-2 font-semibold text-accent">Respostas do quiz ({s.planAnswers.length})</summary>
          <dl className="divide-y divide-line">
            {s.planAnswers.map((r) => (
              <div key={r.id} className="grid gap-1 py-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] sm:gap-4">
                <dt className="text-muted">{r.question}</dt>
                <dd className="break-words text-fg">{r.answer}</dd>
              </div>
            ))}
          </dl>
        </details>
      ) : null}
      {s.history.length ? (
        <details className="text-sm">
          <summary className="min-h-11 cursor-pointer py-2 font-semibold text-accent">Histórico recente ({s.history.length})</summary>
          <ol className="space-y-1">
            {s.history.map((h, i) => (
              <li key={`${h.at}-${i}`} className="text-fg">
                {fmtDateTime(h.at)} · {HISTORY_LABEL[h.type]}
                {h.card ? ` · ${h.card}` : ""}
                {h.entraram?.length ? ` · entraram ${h.entraram.join(", ")}` : ""}
                {h.sairam?.length ? ` · saíram ${h.sairam.join(", ")}` : ""}
                {h.meta ? ` · ${h.meta}` : ""}
              </li>
            ))}
          </ol>
        </details>
      ) : null}
    </>
  );
}

function Item({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-muted">{label}</dt>
      <dd className="text-fg">{value}</dd>
    </div>
  );
}
