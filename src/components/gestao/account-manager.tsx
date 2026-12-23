"use client";

/**
 * “Gerenciar conta” (D207, só admin): papéis da equipe, turma, acesso manual e reenvio do link de acesso.
 * Cada mudança pede confirmação e só mostra o resultado depois que o servidor confirma. As travas (próprio admin,
 * último admin, compra SCALE) valem no servidor; aqui elas só deixam o botão explicado.
 */
import { useEffect, useRef, useState, useTransition } from "react";
import { CircleCheck, KeyRound, Mail, ShieldCheck, TriangleAlert, Users } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/card";
import { TURMA_LABEL, type TurmaId } from "@/config/turmas";
import { MANAGEABLE_ROLES, ROLE_INFO, type AccountAccessSummary, type ManageableRole } from "@/lib/admin/account-manage";
import { manualAccessAction, resendInviteAction, roleAction, turmaAction, type ManageResult } from "@/app/(gestao)/gestao/alunas/[id]/conta-actions";
import { cn } from "@/lib/cn";

interface Props {
  id: string;
  email: string | null;
  self: boolean;
  roles: ManageableRole[];
  adminCount: number;
  access: AccountAccessSummary;
}

type Pending = { label: string; run: () => Promise<ManageResult> } | null;

const btn = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold disabled:opacity-60";
const primary = cn(btn, "bg-brand text-paper hover:bg-brand-hover");
const secondary = cn(btn, "border border-line-strong bg-surface text-fg hover:border-brand/50");

export function AccountManager({ id, email, self, roles, adminCount, access }: Props) {
  const [confirm, setConfirm] = useState<Pending>(null);
  const [result, setResult] = useState<ManageResult | null>(null);
  const [busy, start] = useTransition();
  const confirmRef = useRef<HTMLButtonElement>(null);
  // A confirmação fica no fim do cartão: leva o foco (e a rolagem) até ela, acima do menu inferior.
  useEffect(() => {
    if (confirm) confirmRef.current?.focus();
  }, [confirm]);

  const ask = (label: string, run: () => Promise<ManageResult>) => {
    setResult(null);
    setConfirm({ label, run });
  };
  const go = () => {
    if (!confirm) return;
    const run = confirm.run;
    start(async () => {
      const r = await run();
      setResult(r);
      setConfirm(null);
    });
  };

  const turmaNote =
    access.kiwifyTurma === "scale"
      ? "Comprou o MVF SCALE na Kiwify: a turma SCALE vem da compra."
      : access.kiwifyTurma === "mvf"
        ? "Comprou o MVF na Kiwify. Liberar SCALE aqui adiciona um acesso manual SCALE."
        : access.manual
          ? "Acesso manual (sem compra na Kiwify)."
          : "Sem compra nem acesso manual: escolher a turma libera o acesso manual.";

  return (
    <Card id="gerenciar" className="scroll-mt-20 space-y-5 p-5">
      <CardHeader title="Gerenciar conta" description="Só admin. Cada mudança pede confirmação e fica registrada na auditoria com a sua conta." />

      {/* Papéis da equipe */}
      <section aria-labelledby="g-papeis" className="space-y-2">
        <h3 id="g-papeis" className="flex items-center gap-2 text-sm font-semibold text-fg">
          <ShieldCheck aria-hidden className="size-4 text-accent" /> Papéis da equipe
        </h3>
        <ul className="grid gap-2 sm:grid-cols-2">
          {MANAGEABLE_ROLES.map((role) => {
            const has = roles.includes(role);
            const locked = has && role === "admin" && (self || adminCount <= 1);
            return (
              <li key={role} className={cn("flex items-start gap-3 rounded-xl border p-3", has ? "border-brand/50 bg-blush" : "border-line bg-surface")}>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-fg">
                    {ROLE_INFO[role].label} {has ? <span className="text-xs font-normal text-accent">· ativo</span> : null}
                  </span>
                  <span className="block text-xs text-muted">{ROLE_INFO[role].hint}</span>
                  {locked ? <span className="mt-1 block text-xs text-muted">{self ? "É o seu próprio admin: só outra pessoa admin pode tirar." : "Única conta admin: não pode ser removido."}</span> : null}
                </span>
                <button
                  type="button"
                  disabled={busy || locked}
                  onClick={() => ask(has ? `Remover o papel ${ROLE_INFO[role].label} de ${email ?? "esta conta"}?` : `Dar o papel ${ROLE_INFO[role].label} para ${email ?? "esta conta"}?`, () => roleAction(id, role, !has))}
                  className={cn(has ? secondary : primary, "min-h-10 shrink-0 px-3")}
                >
                  {has ? "Remover" : "Dar papel"}
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Turma */}
      <section aria-labelledby="g-turma" className="space-y-2">
        <h3 id="g-turma" className="flex items-center gap-2 text-sm font-semibold text-fg">
          <Users aria-hidden className="size-4 text-accent" /> Turma {access.turma ? <span className="font-normal text-muted">· hoje: {TURMA_LABEL[access.turma]}</span> : <span className="font-normal text-muted">· sem turma</span>}
        </h3>
        <p className="text-xs text-muted">{turmaNote}</p>
        <div className="flex flex-wrap gap-2">
          {(["mvf", "scale"] as TurmaId[]).map((t) => {
            const current = access.turma === t;
            const blocked = t === "mvf" && access.kiwifyTurma === "scale";
            return (
              <button
                key={t}
                type="button"
                disabled={busy || current || blocked}
                aria-pressed={current}
                onClick={() => ask(`Mudar ${email ?? "esta conta"} para a turma ${TURMA_LABEL[t]}?`, () => turmaAction(id, t))}
                className={current ? cn(btn, "border border-brand bg-brand text-paper") : secondary}
              >
                {current ? "✓ " : ""}Turma {TURMA_LABEL[t]}
              </button>
            );
          })}
        </div>
      </section>

      {/* Acesso */}
      <section aria-labelledby="g-acesso" className="space-y-2">
        <h3 id="g-acesso" className="flex items-center gap-2 text-sm font-semibold text-fg">
          <KeyRound aria-hidden className="size-4 text-accent" /> Acesso
        </h3>
        <p className="text-xs text-muted">
          {access.kiwifyActive ? "Compra ativa na Kiwify (reembolso ou estorno encerram sozinhos). " : ""}
          {access.manual ? `Acesso manual ${access.manual.active ? "ativo" : "encerrado"}${access.manual.turma ? ` (turma ${TURMA_LABEL[access.manual.turma]})` : ""}.` : "Sem acesso manual."}
        </p>
        {access.manual ? (
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              ask(
                access.manual!.active ? `Encerrar o acesso manual de ${email ?? "esta conta"}?${access.kiwifyActive ? "" : " Sem compra ativa, ela perde o acesso ao app."}` : `Reativar o acesso manual de ${email ?? "esta conta"}?`,
                () => manualAccessAction(id, !access.manual!.active),
              )
            }
            className={secondary}
          >
            {access.manual.active ? "Encerrar acesso manual" : "Reativar acesso manual"}
          </button>
        ) : null}
      </section>

      {/* Convite */}
      <section aria-labelledby="g-convite" className="space-y-2">
        <h3 id="g-convite" className="flex items-center gap-2 text-sm font-semibold text-fg">
          <Mail aria-hidden className="size-4 text-accent" /> Link de acesso
        </h3>
        <p className="text-xs text-muted">Envia para {email ?? "o e-mail da conta"} o mesmo link de entrada da tela de login.</p>
        <button type="button" disabled={busy || !email} onClick={() => ask(`Reenviar o link de acesso para ${email}?`, () => resendInviteAction(id))} className={secondary}>
          Reenviar link de acesso
        </button>
      </section>

      {confirm ? (
        <div role="alertdialog" aria-labelledby="g-confirma" className="space-y-2 rounded-xl border border-brand/40 bg-blush p-3">
          <p id="g-confirma" className="text-sm font-semibold text-fg [overflow-wrap:anywhere]">
            {confirm.label}
          </p>
          <div className="flex flex-wrap gap-2">
            <button ref={confirmRef} type="button" onClick={go} disabled={busy} className={cn(primary, "scroll-mb-28")}>
              {busy ? "Salvando…" : "Confirmar"}
            </button>
            <button type="button" onClick={() => setConfirm(null)} disabled={busy} className={secondary}>
              Cancelar
            </button>
          </div>
        </div>
      ) : null}

      {result ? (
        <p role={result.ok ? "status" : "alert"} className={cn("flex items-start gap-2 rounded-xl border px-3 py-2 text-sm text-fg", result.ok ? "border-brand/30 bg-blush" : "border-warning/40 bg-warning-soft")}>
          {result.ok ? <CircleCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-accent" /> : <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-warning" />}
          {result.message}
        </p>
      ) : null}
    </Card>
  );
}
