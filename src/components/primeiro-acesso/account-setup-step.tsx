"use client";

import { Check, Clock } from "lucide-react";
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
import { cn } from "@/lib/cn";

/** O que ela faz em cada passo (PDF p. 2). Exemplos e modelos completos chegam na Etapa 03. */
const WHAT: Record<SetupStepId, { imagem: string; ia: string }> = {
  foto: { imagem: "Foto do rosto, nítida e com boa luz.", ia: "Imagem da personagem, a mesma dos vídeos." },
  nome_arroba: { imagem: "Use o seu nome. Se já tem @, informe aqui.", ia: "Use o nome da personagem. Se já tem @, informe aqui." },
  bio: { imagem: "Você vai escolher um modelo, ajustar e copiar.", ia: "Você vai escolher um modelo, ajustar e copiar." },
};

const STATUS_LABEL: Record<SetupStepStatus, string> = {
  pendente: "Pendente",
  fazer_depois: "Para fazer depois",
  ajustar: "Ajustar",
  concluido: "Feito",
};

/**
 * Estruturação guiada da conta (entre os Blocos 3 e 4). Passar por aqui não conclui nada:
 * cada passo fica pendente até a aluna tocar em “Já fiz” ou “Fazer depois”, e é possível
 * continuar com passos pendentes.
 */
export function AccountSetupStep({
  setup,
  aiProfile,
  onAction,
}: {
  setup: AccountSetupState;
  aiProfile: boolean;
  onAction: (a: SetupAction) => void;
}) {
  const nameError = setup.fields.profileName ? validateName(setup.fields.profileName) : null;
  const handleError = setup.fields.handle ? validateHandle(setup.fields.handle) : null;
  const canDeclareName = validateName(setup.fields.profileName) === null && validateHandle(setup.fields.handle) === null;

  return (
    <div className="space-y-4">
      <p className="text-[0.95rem] leading-relaxed text-muted">{ACCOUNT_SETUP_INTRO.text}</p>
      <ol className="space-y-3">
        {SETUP_STEPS.map((s, i) => {
          const status = stepStatus(setup, s.id);
          const declaration = setup[s.id].declaration;
          return (
            <li key={s.id} className="rounded-2xl border border-line bg-card p-4 shadow-card">
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-semibold text-fg">
                  <span className="mr-1.5 text-subtle">{i + 1}.</span>
                  {s.title}
                </h3>
                <span className={cn("shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium", status === "concluido" ? "bg-brand text-paper" : "bg-blush text-fg")}>
                  {STATUS_LABEL[status]}
                </span>
              </div>
              <p className="mt-1 text-sm text-muted">{aiProfile ? WHAT[s.id].ia : WHAT[s.id].imagem}</p>

              {s.id === "nome_arroba" ? (
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <Labeled id="setup-nome" label={aiProfile ? "Nome da personagem no perfil" : "Nome do perfil"} error={nameError}>
                    <input
                      id="setup-nome"
                      type="text"
                      autoComplete="off"
                      maxLength={40}
                      value={setup.fields.profileName}
                      onChange={(e) => {
                        onAction({ type: "field", field: "profileName", value: e.target.value });
                        if (aiProfile) onAction({ type: "field", field: "characterName", value: e.target.value });
                      }}
                      aria-invalid={nameError ? true : undefined}
                      aria-describedby={nameError ? "setup-nome-erro" : undefined}
                      className={inputCls}
                    />
                  </Labeled>
                  <Labeled id="setup-arroba" label="@ (o que já tem ou o que escolheu)" error={handleError}>
                    <div className="relative">
                      <span aria-hidden className="pointer-events-none absolute inset-y-0 left-4 grid place-items-center text-muted">
                        @
                      </span>
                      <input
                        id="setup-arroba"
                        type="text"
                        autoComplete="off"
                        autoCapitalize="none"
                        spellCheck={false}
                        maxLength={31}
                        value={setup.fields.handle}
                        onChange={(e) => onAction({ type: "field", field: "handle", value: e.target.value })}
                        aria-invalid={handleError ? true : undefined}
                        aria-describedby={handleError ? "setup-arroba-erro" : undefined}
                        className={cn(inputCls, "pl-8")}
                      />
                    </div>
                  </Labeled>
                  <fieldset className="sm:col-span-2">
                    <legend className="text-sm font-medium text-fg">Esse @ é</legend>
                    <div className="mt-1.5 flex flex-wrap gap-2">
                      {(
                        [
                          ["existente", "O que eu já tenho"],
                          ["escolhido", "Um que eu escolhi agora"],
                        ] as const
                      ).map(([value, label]) => (
                        <label key={value} className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full border border-line px-3 text-sm has-checked:border-brand has-checked:bg-blush has-focus-visible:ring-2 has-focus-visible:ring-brand">
                          <input
                            type="radio"
                            name="handle-origin"
                            className="sr-only"
                            checked={setup.fields.handleOrigin === value}
                            onChange={() => onAction({ type: "handle-origin", origin: value })}
                          />
                          {label}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                </div>
              ) : null}

              <div className="mt-3 grid grid-cols-2 gap-2" role="group" aria-label={`${s.title}: situação`}>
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
              {s.id === "nome_arroba" && !canDeclareName ? <p className="mt-1.5 text-xs text-muted">Para marcar “Já fiz”, informe o nome e o @.</p> : null}
            </li>
          );
        })}
      </ol>
      <p className="text-sm text-muted">Pode continuar mesmo com passos pendentes. Eles ficam no seu plano.</p>
    </div>
  );
}

const inputCls =
  "min-h-11 w-full rounded-xl border border-line-strong bg-paper px-4 text-base text-fg focus:border-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40";

const toggle = (current: Declaration, value: Declaration): Declaration => (current === value ? "pendente" : value);

function Labeled({ id, label, error, children }: { id: string; label: string; error: string | null; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-fg">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${id}-erro`} className="mt-1 text-xs font-medium text-brand">
          {error}
        </p>
      ) : null}
    </div>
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
        "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-55",
        active ? "border-brand bg-brand text-paper" : "border-line-strong bg-paper text-brand hover:bg-blush",
      )}
    >
      {icon}
      {children}
    </button>
  );
}
