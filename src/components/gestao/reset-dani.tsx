"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { canResetQuiz, DANI_RESET_PRESERVES, DANI_RESET_RESTARTS, RESET_REASON_MAX, type DaniResetPreview } from "@/lib/admin/gestao-real";
import { resetDaniAction, type ResetState } from "@/app/(gestao)/gestao/alunas/[id]/actions";
import { fmtDateTime } from "@/components/gestao/fmt";

/**
 * “Reiniciar quiz” (D190 → D196): QUALQUER conta (aluna real, compradora, acesso manual, antiga, nova, equipe,
 * admin, teste), uma por vez. Quem pode é o PAPEL de quem executa (admin, conferido no servidor e no banco). Mostra
 * a conta, o que reinicia e o que fica, e pede motivo + confirmação. Arquivo, auditoria e proteção contra aba antiga
 * (época `reset_count`) ficam no banco. Conta sem jornada da Dani: o quiz oficial fica pendente para o próximo acesso.
 */
export function ResetDaniCard({ id, name, email, preview }: { id: string; name: string | null; email: string; preview: DaniResetPreview }) {
  const [state, action, pending] = useActionState<ResetState, FormData>(resetDaniAction, { status: "idle" });
  const [confirmed, setConfirmed] = useState(false);
  const [reason, setReason] = useState("");
  const allowed = canResetQuiz(preview);
  const legacy = [preview.legacy.onboarding ? "questionário antigo respondido" : null, preview.legacy.plan ? "plano anterior ativo" : null].filter(Boolean);

  return (
    <Card className="space-y-4 p-5" id="reiniciar-quiz">
      <CardHeader
        title="Reiniciar quiz"
        description="A conta volta à primeira pergunta do quiz oficial da Dani no próximo acesso em que a jornada estiver liberada para ela. Tudo o que existia antes é arquivado."
      />
      <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-muted">Nome</dt>
          <dd className="break-words text-fg">{name ?? "Nome ainda não informado"}</dd>
        </div>
        <div>
          <dt className="text-muted">E-mail</dt>
          <dd className="break-words text-fg">{email}</dd>
        </div>
        <div>
          <dt className="text-muted">Jornada da Dani</dt>
          <dd className="text-fg">
            {preview.exists
              ? `${preview.answers} resposta(s) · ${preview.plan ? "plano montado" : "sem plano"} · ${preview.videos} vídeo(s) assistido(s) · ${preview.done} etapa(s) feita(s)`
              : "não iniciada"}
          </dd>
        </div>
        <div>
          <dt className="text-muted">Fluxo anterior</dt>
          <dd className="text-fg">{legacy.length ? legacy.join(" · ") : "nenhum"}</dd>
        </div>
        {preview.exists ? (
          <div>
            <dt className="text-muted">Última atualização</dt>
            <dd className="text-fg">{preview.updatedAt ? fmtDateTime(preview.updatedAt) : "—"}</dd>
          </div>
        ) : null}
        <div>
          <dt className="text-muted">Reinícios anteriores</dt>
          <dd className="text-fg">{preview.resets === 0 && preview.archives === 0 ? "nenhum" : `${preview.resets} (arquivados: ${preview.archives})`}</dd>
        </div>
      </dl>

      {!allowed ? (
        <p className="text-sm text-muted">
          Esta conta ainda não começou a jornada da Dani e o banco ainda não tem a migration `20261220120000_reinicio_quiz_e_teste_jornada.sql`. Com ela aplicada, o
          reinício vale para qualquer conta.
        </p>
      ) : state.status === "ok" ? (
        <p role="status" className="rounded-xl border border-line bg-surface px-4 py-3 text-sm text-fg">
          Quiz reiniciado. O que existia foi arquivado (registro {state.archiveId}). Abas e aparelhos abertos antes do reinício não conseguem mais gravar. No próximo
          acesso em que a jornada estiver liberada para esta conta, ela começa pela primeira pergunta.
        </p>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-sm font-semibold text-fg">Será reiniciado</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm text-muted">
                {DANI_RESET_RESTARTS.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </div>
            <div>
              <p className="text-sm font-semibold text-fg">Será preservado</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm text-muted">
                {DANI_RESET_PRESERVES.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </div>
          </div>
          <form action={action} className="space-y-3">
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="revision" value={preview.revision} />
            <label className="block text-sm">
              <span className="font-medium text-fg">Motivo (obrigatório)</span>
              <input
                name="motivo"
                required
                minLength={3}
                maxLength={RESET_REASON_MAX}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Ex.: pedido da aluna para refazer o quiz"
                className="mt-1 block min-h-11 w-full rounded-lg border border-line-strong bg-card px-3 text-sm text-fg focus-visible:outline-2 focus-visible:outline-brand"
              />
            </label>
            <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-fg">
              <input type="checkbox" name="confirmo" value="sim" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="size-5 shrink-0 accent-brand" />
              Confirmo que quero reiniciar o quiz desta conta ({email}).
            </label>
            {state.status === "erro" ? (
              <p role="alert" className="text-sm font-semibold text-accent">
                {state.message}
              </p>
            ) : null}
            <Button type="submit" variant="secondary" disabled={!confirmed || reason.trim().length < 3 || pending}>
              {pending ? "Reiniciando…" : "Reiniciar quiz"}
            </Button>
          </form>
        </>
      )}
    </Card>
  );
}
