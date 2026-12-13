"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { RESET_REASON_MAX, type DaniResetPreview } from "@/lib/admin/gestao-real";
import { setTestAccessAction, type TestAccessState } from "@/app/(gestao)/gestao/alunas/[id]/actions";
import { fmtDateTime } from "@/components/gestao/fmt";

/**
 * Modo de teste da jornada da Dani (D196), por conta, só admin. Ligado: a conta abre a jornada no app publicado
 * (sem modo demo e sem `MVF_PREVIEW_MODULES`) e vê “Pular vídeo — modo de teste” e “Continuar — modo de teste”.
 * Desligado: volta a regra obrigatória da Dani (pulos deixam de valer). Aviso de dados ainda pendente → só conta
 * dedicada de teste, com respostas fictícias.
 */
export function TestAccessCard({ id, email, preview }: { id: string; email: string; preview: DaniResetPreview }) {
  const [state, action, pending] = useActionState<TestAccessState, FormData>(setTestAccessAction, { status: "idle" });
  const [reason, setReason] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const enabled = state.status === "ok" ? state.enabled : preview.testAccess.enabled;

  if (preview.schema < 2) {
    return (
      <p className="rounded-xl border border-line bg-surface px-4 py-3 text-sm text-muted">
        Teste completo da jornada: aplique a migration `20261220120000_reinicio_quiz_e_teste_jornada.sql` para ligar por conta.
      </p>
    );
  }
  return (
    <Card className="space-y-4 p-5" id="teste-jornada">
      <CardHeader
        title="Teste completo da jornada"
        description="Permite a esta conta abrir a jornada da Dani no app publicado e pular os vídeos e a apresentação com botões de modo de teste. Nada é publicado; o pulo fica registrado à parte (nunca como assistido)."
      />
      <p className="text-sm text-fg">
        Situação: <strong>{enabled ? "ligado" : "desligado"}</strong>
        {preview.testAccess.updatedAt && state.status !== "ok" ? ` · alterado em ${fmtDateTime(preview.testAccess.updatedAt)}` : ""}
      </p>
      {state.status === "ok" ? (
        <p role="status" className="rounded-xl border border-line bg-surface px-4 py-3 text-sm text-fg">
          {state.enabled ? "Modo de teste ligado. A conta precisa recarregar o app." : "Modo de teste desligado: vídeos e apresentação voltam a ser obrigatórios."}
        </p>
      ) : null}
      <form action={action} className="space-y-3">
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="ligar" value={enabled ? "nao" : "sim"} />
        <label className="block text-sm">
          <span className="font-medium text-fg">Motivo (obrigatório)</span>
          <input
            name="motivo"
            required
            minLength={3}
            maxLength={RESET_REASON_MAX}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={enabled ? "Ex.: teste concluído" : "Ex.: testar a jornada completa antes do lançamento"}
            className="mt-1 block min-h-11 w-full rounded-lg border border-line-strong bg-card px-3 text-sm text-fg focus-visible:outline-2 focus-visible:outline-brand"
          />
        </label>
        {!enabled ? (
          <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-fg">
            <input type="checkbox" name="confirmo" value="sim" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="size-5 shrink-0 accent-brand" />
            Confirmo que {email} é uma conta dedicada de teste e que as respostas serão fictícias (o aviso de dados da jornada ainda não foi aprovado).
          </label>
        ) : null}
        {state.status === "erro" ? (
          <p role="alert" className="text-sm font-semibold text-accent">
            {state.message}
          </p>
        ) : null}
        <Button type="submit" variant="secondary" disabled={reason.trim().length < 3 || (!enabled && !confirmed) || pending}>
          {pending ? "Salvando…" : enabled ? "Desligar modo de teste" : "Ligar modo de teste"}
        </Button>
      </form>
    </Card>
  );
}
