"use client";

import { useId, useState } from "react";
import { Check, Info } from "lucide-react";
import { AVATAR_HAIR_OPTIONS } from "@/lib/plano-scale/catalog";
import {
  BIO_CHAR_LIMIT,
  BIO_MODEL_OPTIONS,
  REVIEW_EXAMPLES,
  avatarPrompt,
  bioEdited,
  bioLength,
  bioModelById,
  handleSuggestions,
  kitItems,
  type AvatarHair,
} from "@/lib/plano-scale/profile-kit";
import { normalizeHandle, validateHandle, type AccountSetupState } from "@/lib/triagem/account-setup";
import { validateName } from "@/lib/triagem/rules";
import { CopyButton } from "@/components/ui/copy-button";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import type { KitAction } from "../scale-session";
import { PrintFigure } from "./print-figure";

/*
 * Editores do kit do perfil — a MESMA interface no primeiro acesso e no Meu Plano.
 * Recebem só props (sem o plano): quem chama decide o que “Já fiz” / “Está certo” fazem.
 * Escolher, editar, salvar ou copiar NUNCA conclui uma tarefa.
 */

type Slot = (key: string) => React.ReactNode;

/* ------------------------------- Certo × errado ------------------------------- */

export function CompareRow({ part }: { part: keyof typeof REVIEW_EXAMPLES }) {
  const ex = REVIEW_EXAMPLES[part];
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      <p className="rounded-xl border border-brand/40 bg-paper px-3 py-2 text-sm text-fg">
        <span className="block text-xs font-semibold text-brand">Certo</span>
        {ex.certo}
      </p>
      <p className="rounded-xl border border-dashed border-line-strong bg-surface px-3 py-2 text-sm text-fg">
        <span className="block text-xs font-semibold text-muted">Errado</span>
        {ex.errado}
      </p>
    </div>
  );
}

/* ---------------------------------- Foto (B04) ---------------------------------- */

export function PhotoGuide({ aiProfile, taskSlot }: { aiProfile: boolean; taskSlot?: Slot }) {
  const items = kitItems("B04", aiProfile).filter((it) => it.kind === "tarefa");
  const profile = aiProfile ? "ia" : "imagem";
  return (
    <div className="space-y-4">
      <CompareRow part={aiProfile ? "foto_ia" : "foto"} />
      <div className="grid grid-cols-2 gap-2">
        {(["certo", "errado"] as const).map((v) => (
          <div key={v} className="min-w-0 space-y-1">
            <p className="text-xs font-semibold text-muted">{`Exemplo ${v}`}</p>
            <PrintFigure itemId={`ref-s-b04-exemplos-${profile}-${v}`} compact />
          </div>
        ))}
      </div>
      <ol className="space-y-3">
        {items.map((it, k) => (
          <li key={it.key} className="space-y-2 rounded-xl border border-line p-3">
            <p className="text-xs font-semibold text-subtle">{`Passo ${k + 1} de ${items.length}`}</p>
            {it.key === "ia-2" ? <AvatarPromptBuilder /> : <p className="text-[0.95rem] leading-relaxed text-fg">{it.text}</p>}
            {taskSlot?.(it.key)}
          </li>
        ))}
      </ol>
      {aiProfile ? (
        <p className="flex items-start gap-2 text-xs text-muted">
          <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
          A foto de referência serve só para a pose. Não use o rosto de uma pessoa real como se fosse a personagem.
        </p>
      ) : null}
    </div>
  );
}

/** Prompt oficial (p. 8) com o cabelo escolhido; copiar não conclui a foto. */
export function AvatarPromptBuilder() {
  const [hair, setHair] = useState<AvatarHair>("castanhos");
  const group = useId();
  const prompt = avatarPrompt(hair);
  return (
    <div className="space-y-2.5">
      <p className="text-[0.95rem] leading-relaxed text-fg">No Gemini, envie a foto e cole:</p>
      <fieldset>
        <legend className="text-sm font-medium text-fg">Cabelos</legend>
        <div className="mt-1.5 flex flex-wrap gap-2">
          {AVATAR_HAIR_OPTIONS.map((h) => (
            <label key={h} className="inline-flex min-h-10 cursor-pointer items-center rounded-full border border-line px-3 text-sm has-checked:border-brand has-checked:bg-blush has-focus-visible:ring-2 has-focus-visible:ring-brand">
              <input type="radio" name={group} className="sr-only" checked={hair === h} onChange={() => setHair(h)} />
              {h}
            </label>
          ))}
        </div>
      </fieldset>
      <p className="rounded-xl bg-surface p-3 text-sm leading-relaxed break-words text-fg" aria-label="Prompt para copiar">
        {prompt}
      </p>
      <CopyButton text={prompt} label="Copiar prompt" variant="secondary" className="w-full sm:w-auto" />
    </div>
  );
}

/* --------------------------------- Nome e @ (B05) --------------------------------- */

export function NameHandleEditor({
  fields,
  aiProfile,
  fallbackName,
  onAction,
  nameSlot,
  handleSlot,
}: {
  fields: AccountSetupState["fields"];
  aiProfile: boolean;
  /** Nome da triagem, só para sugerir @ quando o campo ainda está vazio (perfil com a própria imagem). */
  fallbackName?: string;
  onAction: (a: KitAction) => void;
  nameSlot?: React.ReactNode;
  handleSlot?: React.ReactNode;
}) {
  const ids = useId();
  const nameError = fields.profileName ? validateName(fields.profileName) : null;
  const handleError = fields.handle ? validateHandle(fields.handle) : null;
  const base = fields.profileName || (aiProfile ? "" : (fallbackName ?? ""));
  const suggestions = handleSuggestions(base);
  const [origin, setOrigin] = [fields.handleOrigin, (o: "existente" | "escolhido" | null) => onAction({ type: "handle-origin", origin: o })];
  const nameItems = kitItems("B05", aiProfile);
  const nameRule = nameItems.find((it) => it.key.startsWith("nome-"))?.text;

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <label htmlFor={`${ids}-nome`} className="block text-sm font-semibold text-fg">
          {aiProfile ? "Nome da personagem no perfil" : "Nome do perfil"}
        </label>
        {nameRule ? <p className="text-sm text-muted">{nameRule}</p> : null}
        <input
          id={`${ids}-nome`}
          type="text"
          autoComplete="off"
          maxLength={40}
          value={fields.profileName}
          onChange={(e) => {
            onAction({ type: "field", field: "profileName", value: e.target.value });
            if (aiProfile) onAction({ type: "field", field: "characterName", value: e.target.value });
          }}
          aria-invalid={nameError ? true : undefined}
          aria-describedby={nameError ? `${ids}-nome-erro` : undefined}
          className={inputCls}
        />
        {nameError ? (
          <p id={`${ids}-nome-erro`} className="text-xs font-medium text-brand">
            {nameError}
          </p>
        ) : null}
        <CompareRow part="nome" />
        {nameSlot}
      </div>

      <div className="space-y-2">
        <p className="text-sm font-semibold text-fg">@ do perfil</p>
        <div role="group" aria-label="Você já tem @?" className="flex flex-wrap gap-2">
          <Chip active={origin === "escolhido"} onClick={() => setOrigin("escolhido")}>
            Escolher um modelo
          </Chip>
          <Chip active={origin === "existente"} onClick={() => setOrigin("existente")}>
            Já tenho um @
          </Chip>
        </div>

        {origin !== "existente" ? (
          <fieldset>
            <legend className="text-sm text-muted">Escolha um @ simples e neutro, sem nome de produto nem de nicho:</legend>
            {base ? null : <p className="mt-1 text-xs text-muted">{aiProfile ? "Informe o nome da personagem para preencher os modelos." : "Informe o seu nome para preencher os modelos."}</p>}
            <div className="mt-2 grid gap-2 min-[400px]:grid-cols-2">
              {suggestions.map((s) => (
                <label
                  key={s.model}
                  className={cn(
                    "flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-line px-3 py-2 text-sm has-checked:border-brand has-checked:bg-blush has-focus-visible:ring-2 has-focus-visible:ring-brand has-disabled:cursor-not-allowed has-disabled:opacity-60",
                  )}
                >
                  <input
                    type="radio"
                    name={`${ids}-arroba`}
                    className="sr-only"
                    disabled={!s.handle}
                    checked={Boolean(s.handle) && fields.handle === s.handle}
                    onChange={() => {
                      if (!s.handle) return;
                      onAction({ type: "field", field: "handle", value: s.handle });
                      onAction({ type: "handle-origin", origin: "escolhido" });
                    }}
                  />
                  <span className="min-w-0 flex-1 break-all">
                    <span className="block font-medium text-fg">{s.handle ? `@${s.handle}` : s.model}</span>
                    <span className="block text-xs text-muted">{s.missing === "sobrenome" ? "precisa de sobrenome" : s.model}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        ) : null}

        <label htmlFor={`${ids}-arroba-campo`} className="block pt-1 text-sm font-medium text-fg">
          {origin === "existente" ? "Seu @ atual" : "Seu @ (pode editar)"}
        </label>
        <div className="relative">
          <span aria-hidden className="pointer-events-none absolute inset-y-0 left-4 grid place-items-center text-muted">
            @
          </span>
          <input
            id={`${ids}-arroba-campo`}
            type="text"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={31}
            value={fields.handle}
            onChange={(e) => onAction({ type: "field", field: "handle", value: normalizeHandle(e.target.value) })}
            aria-invalid={handleError ? true : undefined}
            aria-describedby={`${ids}-arroba-nota${handleError ? ` ${ids}-arroba-erro` : ""}`}
            className={cn(inputCls, "pl-8")}
          />
        </div>
        {handleError ? (
          <p id={`${ids}-arroba-erro`} className="text-xs font-medium text-brand">
            {handleError}
          </p>
        ) : null}
        <p id={`${ids}-arroba-nota`} className="text-xs text-muted">
          A disponibilidade do @ só aparece no TikTok: confira lá antes de salvar no perfil.
        </p>
        {fields.handle && !handleError ? <CopyButton text={`@${fields.handle}`} label="Copiar @" variant="secondary" className="w-full sm:w-auto" /> : null}
        <CompareRow part="arroba" />
        <p className="text-sm font-medium text-fg">Não trave aqui. O @ não precisa ser perfeito.</p>
        {handleSlot}
      </div>
    </div>
  );
}

/* ----------------------------------- Bio (B06) ----------------------------------- */

export function BioEditor({
  fields,
  aiProfile,
  onSave,
  taskSlot,
}: {
  fields: AccountSetupState["fields"];
  aiProfile: boolean;
  onSave: (modelId: string | null, text: string) => void;
  taskSlot?: React.ReactNode;
}) {
  const ids = useId();
  const [draft, setDraft] = useState({ modelId: fields.bioModelId, text: fields.bioText });
  const [pendingModel, setPendingModel] = useState<string | null>(null);
  const saved = draft.modelId === fields.bioModelId && draft.text === fields.bioText && draft.text.trim() !== "";
  const length = bioLength(draft.text);
  const pick = (id: string) => {
    const m = bioModelById(id);
    if (!m) return;
    // Trocar de modelo depois de editar pede confirmação (não perder a edição sem querer).
    if (draft.modelId !== id && bioEdited(draft.text, draft.modelId)) return setPendingModel(id);
    setDraft({ modelId: id, text: m.text });
  };

  return (
    <div className="space-y-4">
      <p className="text-[0.95rem] leading-relaxed text-fg">{kitItems("B06", aiProfile).find((it) => it.key === "1")?.text}</p>
      <fieldset>
        <legend className="text-sm font-semibold text-fg">Modelos de bio</legend>
        <p className="text-xs text-muted">São opções: escolha uma.</p>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {BIO_MODEL_OPTIONS.map((m) => (
            <label
              key={m.id}
              className="flex min-h-11 cursor-pointer gap-2 rounded-xl border border-line px-3 py-2 text-sm has-checked:border-brand has-checked:bg-blush has-focus-visible:ring-2 has-focus-visible:ring-brand"
            >
              <input type="radio" name={`${ids}-bio`} className="sr-only" checked={draft.modelId === m.id} onChange={() => pick(m.id)} />
              <span className="shrink-0 text-xs font-semibold text-subtle">{m.number}</span>
              <span className="min-w-0 break-words text-fg">{m.text}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {pendingModel ? (
        <div role="alertdialog" aria-labelledby={`${ids}-troca`} className="space-y-2 rounded-xl border border-brand/50 bg-paper p-3">
          <p id={`${ids}-troca`} className="text-sm font-semibold text-fg">
            Trocar de modelo substitui o texto que você editou.
          </p>
          <div className="grid gap-2 min-[360px]:grid-cols-2">
            <Button
              size="sm"
              onClick={() => {
                const m = bioModelById(pendingModel);
                if (m) setDraft({ modelId: m.id, text: m.text });
                setPendingModel(null);
              }}
            >
              Substituir
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setPendingModel(null)}>
              Manter o meu texto
            </Button>
          </div>
        </div>
      ) : null}

      <div className="space-y-1.5">
        <label htmlFor={`${ids}-texto`} className="block text-sm font-semibold text-fg">
          Sua bio (pode editar)
        </label>
        <textarea
          id={`${ids}-texto`}
          rows={3}
          maxLength={160}
          value={draft.text}
          onChange={(e) => setDraft((d) => ({ ...d, text: e.target.value }))}
          aria-describedby={`${ids}-contagem`}
          className={cn(inputCls, "min-h-24 py-3 leading-relaxed")}
        />
        <p id={`${ids}-contagem`} className="text-xs text-muted" aria-live="polite">
          {BIO_CHAR_LIMIT ? `${length} de ${BIO_CHAR_LIMIT} caracteres` : `${length} ${length === 1 ? "caractere" : "caracteres"}`}
        </p>
      </div>

      <div className="grid gap-2 min-[400px]:grid-cols-2">
        <Button variant="secondary" disabled={!draft.text.trim() || saved} onClick={() => onSave(draft.modelId, draft.text.trim())}>
          {saved ? <Check aria-hidden className="size-4" /> : null}
          {saved ? "Escolha salva" : "Salvar escolha"}
        </Button>
        {draft.text.trim() ? <CopyButton text={draft.text.trim()} label="Copiar bio" variant="secondary" /> : null}
      </div>
      <p className="text-xs text-muted">Salvar ou copiar não publica a bio: cole no TikTok e depois marque aqui.</p>

      <ul className="space-y-1 text-xs text-muted">
        <li>Use só frases verdadeiras, sobre produtos que você conhece, usa ou recomenda.</li>
        {aiProfile ? <li>No perfil 100% IA, evite contar experiências pessoais que não aconteceram.</li> : null}
      </ul>
      <CompareRow part="bio" />
      {taskSlot}
    </div>
  );
}

export function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn("min-h-10 rounded-full border px-3 text-sm font-medium", active ? "border-brand bg-blush text-fg" : "border-line text-fg hover:bg-blush")}
    >
      {children}
    </button>
  );
}

export const inputCls =
  "min-h-11 w-full rounded-xl border border-line-strong bg-paper px-4 text-base text-fg focus:border-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40";
