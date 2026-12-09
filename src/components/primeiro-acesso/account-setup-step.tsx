"use client";

import { useState } from "react";
import { Check, ChevronDown, Clock } from "lucide-react";
import { ACCOUNT_SETUP_INTRO } from "@/config/primeiro-acesso";
import {
  SETUP_STEPS,
  stepStatus,
  validateHandle,
  type AccountSetupState,
  type Declaration,
  type SetupAction,
  type SetupStepId,
  type SetupStepStatus,
} from "@/lib/triagem/account-setup";
import { validateName } from "@/lib/triagem/rules";
import { reviewTaskIds } from "@/lib/plano-scale/profile-kit";
import type { ScaleRecord } from "@/lib/plano-scale/storage";
import { BioEditor, NameHandleEditor, PhotoGuide } from "@/components/plano-scale/kit/profile-editors";
import { cn } from "@/lib/cn";

const STATUS_LABEL: Record<SetupStepStatus, string> = {
  pendente: "Pendente",
  fazer_depois: "Para fazer depois",
  ajustar: "Ajustar",
  concluido: "Feito",
};

/**
 * Passos que JÁ estão concluídos no plano (progresso canônico do motor). Usado quando ela volta à
 * triagem pelo “Editar respostas”: o que já foi feito não é pedido de novo.
 */
export function setupDoneInPlan(record: ScaleRecord | null): Partial<Record<SetupStepId, boolean>> {
  if (!record) return {};
  const ai = record.input.perfil.modo === "ia_100";
  const done = (ids: string[]) => ids.every((id) => record.progress.tasks[id]?.status === "concluida");
  return {
    foto: done(reviewTaskIds("foto", ai)),
    nome_arroba: done([...reviewTaskIds("nome", ai), ...reviewTaskIds("arroba", ai)]),
    bio: done(reviewTaskIds("bio", ai)),
  };
}

/**
 * Estruturação guiada da conta (entre os Blocos 3 e 4, PDF p. 2). Usa os MESMOS editores do Meu
 * Plano (foto, nome e @, bio). Passar por aqui não conclui nada: cada passo fica pendente até
 * “Já fiz” / “Está certo”; dá para continuar com passos pendentes (eles ficam no plano).
 */
export function AccountSetupStep({
  setup,
  aiProfile,
  fallbackName,
  planDone = {},
  onAction,
}: {
  setup: AccountSetupState;
  aiProfile: boolean;
  fallbackName: string;
  planDone?: Partial<Record<SetupStepId, boolean>>;
  onAction: (a: SetupAction) => void;
}) {
  const firstOpen = SETUP_STEPS.find((s) => !planDone[s.id] && stepStatus(setup, s.id) !== "concluido")?.id ?? null;
  const [open, setOpen] = useState<SetupStepId | null>(firstOpen);
  const canDeclareName = validateName(setup.fields.profileName) === null && validateHandle(setup.fields.handle) === null;

  return (
    <div className="space-y-4">
      <p className="text-[0.95rem] leading-relaxed text-muted">{ACCOUNT_SETUP_INTRO.text}</p>
      <ol className="space-y-3">
        {SETUP_STEPS.map((s, i) => {
          const inPlan = Boolean(planDone[s.id]);
          const status = inPlan ? "concluido" : stepStatus(setup, s.id);
          const declaration = setup[s.id].declaration;
          const isOpen = open === s.id;
          const panel = `setup-${s.id}`;
          return (
            <li key={s.id} className="overflow-hidden rounded-2xl border border-line bg-card shadow-card">
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={panel}
                onClick={() => setOpen(isOpen ? null : s.id)}
                className="flex min-h-14 w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-blush"
              >
                <span className="font-semibold text-fg">
                  <span className="mr-1.5 text-subtle">{i + 1}.</span>
                  {s.title}
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", status === "concluido" ? "bg-brand text-paper" : "bg-blush text-fg")}>
                    {inPlan ? "Feito no plano" : STATUS_LABEL[status]}
                  </span>
                  <ChevronDown aria-hidden className={cn("size-5 text-subtle transition-transform", isOpen && "rotate-180")} />
                </span>
              </button>

              {isOpen ? (
                <div id={panel} className="space-y-4 border-t border-line px-4 py-4">
                  {inPlan ? <p className="text-sm text-muted">Você já marcou este passo no seu plano. Não precisa repetir.</p> : null}
                  {s.id === "foto" ? <PhotoGuide aiProfile={aiProfile} /> : null}
                  {s.id === "nome_arroba" ? (
                    <NameHandleEditor
                      fields={setup.fields}
                      aiProfile={aiProfile}
                      fallbackName={fallbackName}
                      onAction={onAction}
                      nameSlot={
                        inPlan ? null : (
                          <ReviewToggle
                            label="Nome certo"
                            active={setup.nome_arroba.nameReview === "esta_certo"}
                            disabled={validateName(setup.fields.profileName) !== null}
                            onToggle={(on) => onAction({ type: "review-name", review: on ? "esta_certo" : "nao_conferido" })}
                          />
                        )
                      }
                      handleSlot={
                        inPlan ? null : (
                          <ReviewToggle
                            label="@ certo"
                            active={setup.nome_arroba.handleReview === "esta_certo"}
                            disabled={validateHandle(setup.fields.handle) !== null}
                            onToggle={(on) => onAction({ type: "review-handle", review: on ? "esta_certo" : "nao_conferido" })}
                          />
                        )
                      }
                    />
                  ) : null}
                  {s.id === "bio" ? <BioEditor fields={setup.fields} aiProfile={aiProfile} onSave={(modelId, text) => onAction({ type: "bio-model", modelId, text })} /> : null}

                  {inPlan ? null : (
                    <>
                      <div className="grid grid-cols-2 gap-2" role="group" aria-label={`${s.title}: situação`}>
                        <DeclButton
                          active={declaration === "ja_fiz"}
                          disabled={s.id === "nome_arroba" && !canDeclareName}
                          onClick={() => onAction({ type: "declare", step: s.id, declaration: toggle(declaration, "ja_fiz") })}
                          icon={<Check aria-hidden className="size-4" />}
                        >
                          Já fiz
                        </DeclButton>
                        <DeclButton
                          active={declaration === "fazer_depois"}
                          onClick={() => onAction({ type: "declare", step: s.id, declaration: toggle(declaration, "fazer_depois") })}
                          icon={<Clock aria-hidden className="size-4" />}
                        >
                          Fazer depois
                        </DeclButton>
                      </div>
                      {s.id === "nome_arroba" && !canDeclareName ? <p className="text-xs text-muted">Para marcar “Já fiz”, informe o nome e o @.</p> : null}
                    </>
                  )}
                </div>
              ) : null}
            </li>
          );
        })}
      </ol>
      <p className="text-sm text-muted">Pode continuar mesmo com passos pendentes. Eles ficam no seu plano.</p>
    </div>
  );
}

const toggle = (current: Declaration, value: Declaration): Declaration => (current === value ? "pendente" : value);

function ReviewToggle({ label, active, disabled, onToggle }: { label: string; active: boolean; disabled: boolean; onToggle: (on: boolean) => void }) {
  return (
    <DeclButton active={active} disabled={disabled} onClick={() => onToggle(!active)} icon={<Check aria-hidden className="size-4" />}>
      {label}
    </DeclButton>
  );
}

function DeclButton({
  active,
  disabled,
  onClick,
  icon,
  children,
}: {
  active: boolean;
  disabled?: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border px-3 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-55",
        active ? "border-brand bg-brand text-paper" : "border-line-strong bg-paper text-brand hover:bg-blush",
      )}
    >
      {icon}
      {children}
    </button>
  );
}
