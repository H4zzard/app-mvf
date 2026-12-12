"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { DANI_RESET_PRESERVES, DANI_RESET_RESTARTS, RESET_REASON_MAX, type DaniResetPreview } from "@/lib/admin/gestao-real";
import { resetDaniAction, type ResetState } from "@/app/(gestao)/gestao/alunas/[id]/actions";
import { fmtDateTime } from "@/components/gestao/fmt";

/**
 * “Reiniciar jornada da Dani” (D190) — DIFERENTE do “Reiniciar triagem SCALE” (D178). Vale para conta real
 * ou de teste, uma por vez: mostra a conta e a situação, o que reinicia e o que fica, e pede motivo +
 * confirmação explícita. Regra, arquivo, auditoria e proteção contra repetição ficam no servidor e no banco.
 */
export function ResetDaniCard({ id, account, preview }: { id: string; account: string; preview: DaniResetPreview }) {
  const [state, action, pending] = useActionState<ResetState, FormData>(resetDaniAction, { status: "idle" });
  const [confirmed, setConfirmed] = useState(false);
  const [reason, setReason] = useState("");

  return (
    <Card className="space-y-4 p-5">
      <CardHeader
        title="Reiniciar jornada da Dani"
        description="Quiz, plano, vídeos, apresentação e progresso da jornada nova voltam ao início. Não mexe na triagem SCALE nem no plano anterior. A jornada atual é arquivada antes."
      />
      <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-muted">Conta selecionada</dt>
          <dd className="break-words text-fg">{account}</dd>
        </div>
        <div>
          <dt className="text-muted">Jornada atual</dt>
          <dd className="text-fg">
            {preview.exists
              ? `${preview.answers} resposta(s) · ${preview.plan ? "plano montado" : "sem plano"} · ${preview.videos} vídeo(s) assistido(s) · ${preview.done} etapa(s) feita(s)`
              : "não iniciada"}
          </dd>
        </div>
        {preview.exists ? (
          <>
            <div>
              <dt className="text-muted">Última atualização</dt>
              <dd className="text-fg">{preview.updatedAt ? fmtDateTime(preview.updatedAt) : "—"}</dd>
            </div>
            <div>
              <dt className="text-muted">Reinícios anteriores</dt>
              <dd className="text-fg">{preview.resets === 0 ? "nenhum" : `${preview.resets} (arquivados: ${preview.archives})`}</dd>
            </div>
          </>
        ) : null}
      </dl>

      {!preview.exists ? (
        <p className="text-sm text-muted">Esta conta ainda não começou a jornada da Dani: não há o que reiniciar.</p>
      ) : state.status === "ok" ? (
        <p role="status" className="rounded-xl border border-line bg-surface px-4 py-3 text-sm text-fg">
          Jornada reiniciada. A versão anterior foi arquivada (registro {state.archiveId}). Abas e aparelhos abertos antes do reinício
          não conseguem mais gravar: no próximo acesso, a conta começa pelo quiz.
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
              Confirmo que quero reiniciar a jornada da Dani desta conta.
            </label>
            {state.status === "erro" ? (
              <p role="alert" className="text-sm font-semibold text-accent">
                {state.message}
              </p>
            ) : null}
            <Button type="submit" variant="secondary" disabled={!confirmed || reason.trim().length < 3 || pending}>
              {pending ? "Reiniciando…" : "Reiniciar jornada da Dani"}
            </Button>
          </form>
        </>
      )}
    </Card>
  );
}
