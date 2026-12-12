"use client";

import { Check } from "lucide-react";
import type { FieldDef, TriagemAnswers } from "@/lib/triagem/questions";
import { toggleMulti } from "@/lib/triagem/rules";
import { cn } from "@/lib/cn";

/**
 * Campo da triagem. Inputs nativos (radio/checkbox/text/tel) dentro de cartões grandes:
 * setas do teclado, leitores de tela e toque funcionam por padrão.
 */
export function TriagemField({
  field,
  answers,
  onChange,
  labelledBy,
  error,
}: {
  field: FieldDef;
  answers: TriagemAnswers;
  onChange: (value: string | string[] | undefined) => void;
  labelledBy: string;
  error: string | null;
}) {
  const errorId = `${field.id}-erro`;
  const describedBy = error ? errorId : undefined;
  const value = answers[field.id];

  return (
    <div>
      {field.kind === "single" ? (
        <div role="radiogroup" aria-labelledby={labelledBy} aria-describedby={describedBy} className="grid gap-2.5">
          {field.options.map((o) => (
            <label key={o.value} className={card}>
              <input type="radio" name={field.id} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} className="sr-only" />
              <Indicator shape="radio" />
              <span className="min-w-0 font-medium text-fg">{o.label}</span>
            </label>
          ))}
        </div>
      ) : field.kind === "multi" ? (
        <MultiOptions field={field} selected={Array.isArray(value) ? value : []} onChange={onChange} labelledBy={labelledBy} describedBy={describedBy} />
      ) : (
        <TextInput field={field} value={typeof value === "string" ? value : ""} onChange={onChange} labelledBy={labelledBy} describedBy={describedBy} />
      )}
      {error ? (
        <p id={errorId} role="alert" className="mt-2 text-sm font-medium text-accent">
          {error}
        </p>
      ) : null}
    </div>
  );
}

const card =
  "group relative flex min-h-13 cursor-pointer items-center gap-3 rounded-2xl border border-line bg-card px-4 py-3 text-left text-[0.95rem] shadow-card transition-colors hover:border-brand/40 has-checked:border-brand has-checked:bg-blush has-focus-visible:ring-2 has-focus-visible:ring-brand has-focus-visible:ring-offset-2 has-disabled:cursor-not-allowed has-disabled:opacity-50 has-disabled:hover:border-line";

function Indicator({ shape }: { shape: "radio" | "checkbox" }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-5 shrink-0 place-items-center border-2 border-line-strong bg-canvas text-transparent transition-colors group-has-checked:border-brand group-has-checked:bg-brand group-has-checked:text-paper",
        shape === "radio" ? "rounded-full" : "rounded-md",
      )}
    >
      <Check className="size-3" strokeWidth={3.5} />
    </span>
  );
}

function MultiOptions({
  field,
  selected,
  onChange,
  labelledBy,
  describedBy,
}: {
  field: Extract<FieldDef, { kind: "multi" }>;
  selected: string[];
  onChange: (value: string[]) => void;
  labelledBy: string;
  describedBy?: string;
}) {
  const atMax = selected.length >= field.max;
  const noteId = `${field.id}-limite`;
  const many = field.options.length > 4;
  return (
    <div>
      <div role="group" aria-labelledby={labelledBy} aria-describedby={[noteId, describedBy].filter(Boolean).join(" ")} className={cn("grid gap-2.5", many && "grid-cols-2")}>
        {field.options.map((o) => {
          const checked = selected.includes(o.value);
          return (
            <label key={o.value} className={card}>
              <input
                type="checkbox"
                name={field.id}
                value={o.value}
                checked={checked}
                disabled={!checked && atMax}
                onChange={() => onChange(toggleMulti(field, selected, o.value))}
                className="sr-only"
              />
              <Indicator shape="checkbox" />
              <span className="min-w-0 font-medium text-fg">{o.label}</span>
            </label>
          );
        })}
      </div>
      {field.max < field.options.length ? (
        <p id={noteId} aria-live="polite" className="mt-2 text-sm text-muted">
          {atMax ? `Você escolheu ${field.max}. Para trocar, desmarque uma.` : `Selecionadas: ${selected.length} de até ${field.max}.`}
        </p>
      ) : (
        <p id={noteId} className="sr-only">
          Pode marcar mais de uma opção.
        </p>
      )}
    </div>
  );
}

function TextInput({
  field,
  value,
  onChange,
  labelledBy,
  describedBy,
}: {
  field: Extract<FieldDef, { kind: "text" | "phone" }>;
  value: string;
  onChange: (value: string) => void;
  labelledBy: string;
  describedBy?: string;
}) {
  const cls =
    "w-full rounded-2xl border border-line-strong bg-card px-4 text-base text-fg shadow-card placeholder:text-subtle focus:border-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 aria-invalid:border-brand";
  if (field.kind === "phone") {
    return (
      <input
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        aria-invalid={describedBy ? true : undefined}
        value={value}
        maxLength={24}
        onChange={(e) => onChange(e.target.value)}
        placeholder="(11) 91234-5678"
        className={cn(cls, "min-h-12")}
      />
    );
  }
  const long = field.maxLength > 60;
  const common = {
    "aria-labelledby": labelledBy,
    "aria-describedby": describedBy,
    "aria-invalid": describedBy ? true : undefined,
    value,
    maxLength: field.maxLength,
    placeholder: field.placeholder,
  } as const;
  return (
    <div>
      {long ? (
        <textarea {...common} rows={3} onChange={(e) => onChange(e.target.value)} className={cn(cls, "min-h-24 resize-y py-3")} />
      ) : (
        <input {...common} type="text" autoComplete={field.autoComplete ?? "off"} onChange={(e) => onChange(e.target.value)} className={cn(cls, "min-h-12")} />
      )}
      <p className="mt-1.5 text-right text-xs text-muted tabular-nums">
        {value.length}/{field.maxLength}
      </p>
    </div>
  );
}
