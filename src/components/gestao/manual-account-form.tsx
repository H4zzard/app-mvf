"use client";

import { useActionState, useEffect, useRef } from "react";
import { UserPlus } from "lucide-react";
import { buttonClasses } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { TURMAS } from "@/config/turmas";
import { MANUAL_NAME_MAX } from "@/lib/admin/manual-account";
import { manualAccountAction, type ManualAccountState } from "@/app/(gestao)/gestao/alunas/actions";

/**
 * Adicionar aluna manualmente (D201, só admin): nome, e-mail e turma (MVF ou MVF SCALE). Com “Enviar convite”, chega
 * o link mágico no e-mail (o mesmo do login). Repetir o mesmo e-mail atualiza nome e turma e reenvia o convite.
 */
export function ManualAccountForm() {
  const [state, action, pending] = useActionState<ManualAccountState, FormData>(manualAccountAction, { status: "idle" });
  const formRef = useRef<HTMLFormElement>(null);
  const errors = state.status === "invalido" ? state.errors : {};
  useEffect(() => {
    if (state.status === "ok") formRef.current?.reset();
  }, [state]);
  const field = "mt-1 block min-h-11 w-full rounded-lg border border-line-strong bg-card px-3 text-sm text-fg focus-visible:outline-2 focus-visible:outline-brand";

  return (
    <Card className="space-y-4 p-4 sm:p-5">
      <CardHeader
        title="Adicionar aluna manualmente"
        description="Libera o acesso sem compra na Kiwify. A turma decide quais avisos ela vê na Comunidade e a tag SCALE. Se o e-mail já tiver conta, nome e turma são atualizados."
      />
      <form ref={formRef} action={action} className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm">
          <span className="font-medium text-fg">Nome</span>
          <input name="nome" required minLength={2} maxLength={MANUAL_NAME_MAX} autoComplete="off" placeholder="Nome da aluna" className={field} aria-invalid={errors.name ? true : undefined} />
          {errors.name ? <span className="mt-1 block text-xs text-warning">{errors.name}</span> : null}
        </label>
        <label className="block text-sm">
          <span className="font-medium text-fg">E-mail</span>
          <input name="email" type="email" required maxLength={254} autoComplete="off" placeholder="email@exemplo.com" className={field} aria-invalid={errors.email ? true : undefined} />
          {errors.email ? <span className="mt-1 block text-xs text-warning">{errors.email}</span> : null}
        </label>
        <fieldset className="text-sm sm:col-span-2">
          <legend className="font-medium text-fg">Turma</legend>
          <div className="mt-1 flex flex-wrap gap-2">
            {[...TURMAS].reverse().map((t) => (
              <label key={t.id} className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-line-strong px-4 has-[:checked]:border-brand has-[:checked]:bg-blush">
                <input type="radio" name="turma" value={t.id} required className="accent-[var(--color-brand)]" />
                <span className="font-semibold text-fg">{t.label}</span>
              </label>
            ))}
          </div>
          {errors.turma ? <span className="mt-1 block text-xs text-warning">{errors.turma}</span> : null}
        </fieldset>
        <label className="flex min-h-11 items-center gap-2 text-sm sm:col-span-2">
          <input type="checkbox" name="convite" value="sim" defaultChecked className="size-4 accent-[var(--color-brand)]" />
          <span className="text-fg">Enviar o convite agora (link de acesso no e-mail informado)</span>
        </label>
        <div className="sm:col-span-2">
          <button type="submit" disabled={pending} className={buttonClasses("primary", "md", "w-full sm:w-auto")}>
            <UserPlus aria-hidden className="size-4" />
            {pending ? "Salvando…" : "Salvar e liberar acesso"}
          </button>
        </div>
      </form>
      {state.status === "ok" ? (
        <div role="status" className="space-y-1 rounded-xl border border-line bg-surface px-4 py-3 text-sm text-fg">
          <p>{state.message}</p>
          {state.warning ? <p className="text-warning">{state.warning}</p> : null}
        </div>
      ) : state.status === "erro" ? (
        <p role="alert" className="rounded-xl border border-line bg-surface px-4 py-3 text-sm text-warning">
          {state.message}
        </p>
      ) : null}
    </Card>
  );
}
