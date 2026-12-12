"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { RESET_PRESERVES, RESET_REASON_MAX, RESET_RESTARTS, type ResetPreview } from "@/lib/admin/gestao-real";
import { resetTriageAction, type ResetState } from "@/app/(gestao)/gestao/alunas/[id]/actions";

const STATUS: Record<string, string> = { draft: "em andamento", completed: "entregue" };

/**
 * “Reiniciar triagem” de uma conta de TESTE (D178). Mostra a conta, a situação atual, o que reinicia
 * e o que fica, e pede confirmação explícita. A regra e a proteção ficam no servidor e no banco.
 */
export function ResetTriageCard({ id, account, preview }: { id: string; account: string; preview: ResetPreview }) {
  const [state, action, pending] = useActionState<ResetState, FormData>(resetTriageAction, { status: "idle" });
  const [confirmed, setConfirmed] = useState(false);
  const nothing = preview.triageStatus === null && !preview.hasRecord;

  return (
    <Card className="space-y-4 p-5">
      <CardHeader title="Reiniciar triagem SCALE" description="Só para contas de teste. A jornada SCALE atual é arquivada e a conta volta ao início do primeiro acesso SCALE. Não mexe na jornada da Dani." />
      <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-muted">Conta selecionada</dt>
          <dd className="break-words text-fg">{account}{preview.testLabel ? ` · teste (${preview.testLabel})` : ""}</dd>
        </div>
        <div>
          <dt className="text-muted">Triagem atual</dt>
          <dd className="text-fg">
            {preview.triageStatus ? `${STATUS[preview.triageStatus]} · ${preview.triageAnswered} resposta(s)` : "sem triagem"}
            {preview.privacyVersion ? ` · aviso ${preview.privacyVersion}` : ""}
          </dd>
        </div>
        <div>
          <dt className="text-muted">Plano SCALE</dt>
          <dd className="text-fg">{preview.hasRecord ? `existe · ${preview.historyCount} montagem(ns) no histórico` : "não existe"}</dd>
        </div>
        <div>
          <dt className="text-muted">Plano anterior</dt>
          <dd className="text-fg">{preview.hasOldPlan ? "existe (preservado)" : "não existe"}</dd>
        </div>
      </dl>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <p className="text-sm font-semibold text-fg">Será reiniciado</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm text-muted">
            {RESET_RESTARTS.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </div>
        <div>
          <p className="text-sm font-semibold text-fg">Será preservado</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm text-muted">
            {RESET_PRESERVES.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </div>
      </div>

      {state.status === "ok" ? (
        <p role="status" className="rounded-xl border border-line bg-surface px-4 py-3 text-sm text-fg">
          Triagem reiniciada. A jornada anterior foi arquivada (registro {state.archiveId}). No próximo acesso, a conta começa pelo vídeo de boas-vindas.
        </p>
      ) : nothing ? (
        <p className="text-sm text-muted">Esta conta ainda não tem triagem nem plano SCALE: não há o que reiniciar.</p>
      ) : (
        <form action={action} className="space-y-3">
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="triageRevision" value={preview.triageRevision} />
          <input type="hidden" name="recordRevision" value={preview.recordRevision} />
          <label className="block text-sm">
            <span className="font-medium text-fg">Motivo</span>
            <input
              name="motivo"
              required
              minLength={3}
              maxLength={RESET_REASON_MAX}
              defaultValue="Validação da jornada pela expert"
              className="mt-1 block min-h-11 w-full rounded-lg border border-line-strong bg-card px-3 text-sm text-fg focus-visible:outline-2 focus-visible:outline-brand"
            />
          </label>
          <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-fg">
            <input type="checkbox" name="confirmo" value="sim" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="size-5 shrink-0 accent-brand" />
            Confirmo que esta é uma conta de teste e quero reiniciar a triagem dela.
          </label>
          {state.status === "erro" ? (
            <p role="alert" className="text-sm font-semibold text-accent">
              {state.message}
            </p>
          ) : null}
          <Button type="submit" variant="secondary" disabled={!confirmed || pending}>
            {pending ? "Reiniciando…" : "Reiniciar triagem SCALE"}
          </Button>
        </form>
      )}
    </Card>
  );
}
