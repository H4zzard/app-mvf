"use client";

/**
 * Editor REAL de conteúdo da Gestão (D192): lista + formulário + fluxo editorial + histórico.
 * Tudo é gravado no banco por Server Actions (reautorizadas no servidor e auditadas). Rascunho nunca aparece
 * para as alunas; publicar valida com os validadores do app; despublicar pede motivo; restaurar cria rascunho.
 * Concorrência: cada operação manda a revisão vista (outra aba/pessoa alterou → recusa com aviso).
 */
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, CircleCheck, Database, History, Loader2, Plus, RotateCcw, Search, Upload } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import {
  EDITORIAL_LABEL,
  EDITORIAL_MEANING,
  HISTORY_LABEL,
  KIND_LABEL,
  changedFields,
  editorialState,
  workingData,
  type ContentKind,
  type ContentRow,
  type EditorialState,
  type HistoryEntry,
} from "@/lib/gestao-conteudo/kinds";
import { discardAction, historyAction, probeMediaAction, publishAction, restoreAction, saveDraftAction, seedAction, unpublishAction } from "@/app/(gestao)/gestao/conteudo-actions";
import { FIELDS, NEW_ITEM, itemTitle, type FieldSpec } from "./content-fields";
import { fmtDateTime } from "./fmt";

export type Options = Record<string, { value: string; label: string }[]>;

const TONE: Record<EditorialState, "neutral" | "warning" | "success" | "soon" | "brand"> = {
  rascunho: "neutral",
  pendente: "warning",
  publicado: "success",
  despublicado: "soon",
  erro: "warning",
};

type Notice = { tone: "ok" | "erro"; text: string; errors?: string[] } | null;
type Override = { row: ContentRow | null; revision: number };

const input = "min-h-11 w-full min-w-0 rounded-xl border border-line-strong bg-card px-3 text-sm text-fg";

function get(obj: Record<string, unknown>, key: string): unknown {
  return obj[key];
}

export function ContentManager({
  kind,
  rows: serverRows,
  canEdit,
  canPublish,
  seedable,
  options = {},
  baseCount,
  intro,
}: {
  kind: ContentKind;
  rows: ContentRow[];
  canEdit: boolean;
  canPublish: boolean;
  seedable: boolean;
  options?: Options;
  /** Itens na base do repositório (para dizer se a base já foi importada). */
  baseCount?: number;
  intro?: React.ReactNode;
}) {
  const router = useRouter();
  const [overrides, setOverrides] = useState<Record<string, Override>>({});
  const rows = useMemo(() => {
    const byId = new Map(serverRows.map((r) => [r.id, r]));
    for (const [id, o] of Object.entries(overrides)) {
      const cur = byId.get(id);
      if (!cur || o.revision > cur.revision) {
        if (o.row) byId.set(id, o.row);
        else byId.delete(id);
      }
    }
    return [...byId.values()].sort((a, b) => itemTitle(workingData(a), a.id).localeCompare(itemTitle(workingData(b), b.id), "pt-BR"));
  }, [serverRows, overrides]);

  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<EditorialState | "todos">("todos");
  const [selected, setSelected] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [newId, setNewId] = useState("");
  const [form, setForm] = useState<Record<string, unknown> | null>(null);
  const [jsonText, setJsonText] = useState<Record<string, string>>({});
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [pending, setPending] = useState<string[]>([]);
  const [history, setHistory] = useState<HistoryEntry[] | null>(null);
  const [note, setNote] = useState("");
  const [confirmUnpublish, setConfirmUnpublish] = useState(false);

  const row = selected ? (rows.find((r) => r.id === selected) ?? null) : null;
  const fields = FIELDS[kind];

  const visible = rows.filter((r) => {
    const st = editorialState(r);
    if (filter !== "todos" && st !== filter) return false;
    const t = `${r.id} ${itemTitle(workingData(r), r.id)}`.toLowerCase();
    return !q.trim() || t.includes(q.trim().toLowerCase());
  });
  const counts = rows.reduce<Record<string, number>>((acc, r) => ((acc[editorialState(r)] = (acc[editorialState(r)] ?? 0) + 1), acc), {});

  function load(data: Record<string, unknown>) {
    setForm({ ...data });
    setJsonText(Object.fromEntries(fields.filter((f) => f.type === "json").map((f) => [f.key, JSON.stringify(get(data, f.key) ?? null, null, 2)])));
    setDirty(false);
    setPending([]);
    setHistory(null);
    setNote("");
    setConfirmUnpublish(false);
  }

  function open(r: ContentRow) {
    setCreating(false);
    setSelected(r.id);
    setNotice(null);
    load(workingData(r) ?? {});
  }

  function startNew() {
    setSelected(null);
    setCreating(true);
    setNewId("");
    setNotice(null);
    load({ ...NEW_ITEM[kind] });
  }

  const set = (key: string, value: unknown) => {
    setForm((f) => ({ ...(f ?? {}), [key]: value }));
    setDirty(true);
  };

  function applyRow(r: ContentRow) {
    setOverrides((o) => ({ ...o, [r.id]: { row: r, revision: r.revision } }));
  }

  /** Junta os campos JSON (texto) ao formulário. */
  function collect(): { ok: true; data: Record<string, unknown> } | { ok: false; errors: string[] } {
    const data = { ...(form ?? {}) };
    const errors: string[] = [];
    for (const f of fields.filter((x) => x.type === "json")) {
      const raw = (jsonText[f.key] ?? "").trim();
      try {
        data[f.key] = raw === "" ? null : JSON.parse(raw);
      } catch {
        errors.push(`${f.label}: JSON inválido.`);
      }
    }
    return errors.length ? { ok: false, errors } : { ok: true, data };
  }

  async function run<T>(label: string, fn: () => Promise<T>): Promise<T | null> {
    if (busy) return null;
    setBusy(label);
    try {
      return await fn();
    } catch {
      setNotice({ tone: "erro", text: "Não foi possível falar com o servidor. Nada foi alterado." });
      return null;
    } finally {
      setBusy(null);
    }
  }

  async function save() {
    const id = creating ? newId.trim() : selected;
    if (!id) return setNotice({ tone: "erro", text: "Informe o ID do novo item." });
    const c = collect();
    if (!c.ok) return setNotice({ tone: "erro", text: "Corrija os campos destacados.", errors: c.errors });
    const r = await run("save", () => saveDraftAction(kind, id, c.data, creating ? 0 : (row?.revision ?? 0)));
    if (!r) return;
    if (!r.ok) return setNotice({ tone: "erro", text: r.message, errors: r.errors });
    applyRow(r.value);
    setCreating(false);
    setSelected(r.value.id);
    setDirty(false);
    setPending(r.pending ?? []);
    setNotice({ tone: "ok", text: r.pending?.length ? "Rascunho salvo no banco. Há pendências antes de publicar." : "Rascunho salvo no banco. As alunas ainda não veem." });
    router.refresh();
  }

  async function publish() {
    if (!row) return;
    const r = await run("publish", () => publishAction(kind, row.id, row.revision, note));
    if (!r) return;
    if (!r.ok) {
      setNotice({ tone: "erro", text: r.message, errors: r.errors });
      router.refresh();
      return;
    }
    applyRow(r.value);
    load(workingData(r.value) ?? {});
    setNotice({ tone: "ok", text: `Publicado (versão ${r.value.publishedVersion}). Já aparece para as alunas.` });
    router.refresh();
  }

  async function unpublish() {
    if (!row) return;
    const r = await run("unpublish", () => unpublishAction(kind, row.id, row.revision, note));
    if (!r) return;
    if (!r.ok) return setNotice({ tone: "erro", text: r.message, errors: r.errors });
    applyRow(r.value);
    setConfirmUnpublish(false);
    setNote("");
    setNotice({ tone: "ok", text: "Despublicado: saiu do app das alunas. A versão publicada continua guardada no histórico." });
    router.refresh();
  }

  async function discard() {
    if (!row) return;
    const r = await run("discard", () => discardAction(kind, row.id, row.revision));
    if (!r) return;
    if (!r.ok) return setNotice({ tone: "erro", text: r.message });
    if (!row.published) {
      setOverrides((o) => ({ ...o, [row.id]: { row: null, revision: row.revision + 1 } }));
      setSelected(null);
      setForm(null);
    } else {
      const next = { ...row, draft: null, lastError: null, revision: row.revision + 1 };
      applyRow(next);
      load(row.published);
    }
    setNotice({ tone: "ok", text: "Rascunho descartado." });
    router.refresh();
  }

  async function loadHistory() {
    if (!row) return;
    const r = await run("history", () => historyAction(kind, row.id));
    if (!r) return;
    if (!r.ok) return setNotice({ tone: "erro", text: r.message });
    setHistory(r.value);
  }

  async function restore(h: HistoryEntry) {
    if (!row) return;
    const r = await run("restore", () => restoreAction(kind, row.id, h.id, row.revision));
    if (!r) return;
    if (!r.ok) return setNotice({ tone: "erro", text: r.message });
    applyRow(r.value);
    load(workingData(r.value) ?? {});
    setNotice({ tone: "ok", text: "Versão restaurada como RASCUNHO. Confira e publique quando quiser." });
    router.refresh();
  }

  async function seed() {
    const r = await run("seed", () => seedAction(kind));
    if (!r) return;
    if (!r.ok) return setNotice({ tone: "erro", text: r.message });
    setNotice({ tone: "ok", text: `Base importada: ${r.value.inserted} novo(s), ${r.value.kept} já existiam e não foram alterados.` });
    router.refresh();
  }

  async function probe() {
    const key = String(form?.key ?? "");
    const r = await run("probe", () => probeMediaAction(key));
    if (!r) return;
    if (!r.ok) return setNotice({ tone: "erro", text: r.message });
    setForm((f) => ({ ...(f ?? {}), ...r.value }));
    setDirty(true);
    setNotice({ tone: "ok", text: "Arquivo conferido no bucket. Salve o rascunho e publique para poder usar nas aulas." });
  }

  const state = row ? editorialState(row) : null;
  const diff = row?.draft && row.published ? changedFields(row.published, row.draft) : [];
  const baseMissing = seedable && typeof baseCount === "number" && rows.filter((r) => r.origin === "seed").length < baseCount;

  return (
    <div className="space-y-4">
      {intro}
      {seedable && canPublish ? (
        <div className={cn("flex flex-wrap items-center gap-3 rounded-2xl border p-4", baseMissing ? "border-warning/40 bg-warning-soft" : "border-line bg-surface")}>
          <Database aria-hidden className="size-5 shrink-0 text-accent" />
          <p className="min-w-0 flex-1 text-sm text-fg">
            {baseMissing
              ? `A base do repositório (${baseCount} itens) ainda não foi importada por inteiro para o banco. Importar não muda o que as alunas veem: traz os mesmos itens, com os mesmos IDs, e nunca sobrescreve o que já foi editado.`
              : "Base do repositório importada. Itens novos do repositório podem ser trazidos de novo sem sobrescrever edições."}
          </p>
          <Button size="sm" variant={baseMissing ? "primary" : "secondary"} onClick={seed} disabled={!!busy}>
            {busy === "seed" ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <Upload aria-hidden className="size-4" />} Importar base
          </Button>
        </div>
      ) : null}

      {notice ? (
        <div role={notice.tone === "erro" ? "alert" : "status"} className={cn("rounded-xl border p-3 text-sm", notice.tone === "erro" ? "border-warning/40 bg-warning-soft text-fg" : "border-success/30 bg-success-soft text-fg")}>
          <p className="flex items-start gap-2">
            {notice.tone === "erro" ? <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0 text-warning" /> : <CircleCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-success" />}
            <span>{notice.text}</span>
          </p>
          {notice.errors?.length ? (
            <ul className="mt-2 list-disc space-y-0.5 pl-6 text-xs text-muted [overflow-wrap:anywhere]">
              {notice.errors.slice(0, 15).map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        <section aria-label={`Lista: ${KIND_LABEL[kind]}`} className="min-w-0 space-y-3 rounded-2xl border border-line bg-card p-3 shadow-card">
          <div className="flex gap-2">
            <label className="relative min-w-0 flex-1">
              <span className="sr-only">Buscar</span>
              <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por título ou ID" className={cn(input, "pl-9")} />
            </label>
            {canEdit ? (
              <Button size="sm" onClick={startNew} aria-label={`Novo: ${KIND_LABEL[kind]}`}>
                <Plus aria-hidden className="size-4" /> Novo
              </Button>
            ) : null}
          </div>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrar por estado">
            {(["todos", "publicado", "pendente", "rascunho", "despublicado", "erro"] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                aria-pressed={filter === f}
                className={cn("min-h-9 rounded-full border px-3 text-xs font-semibold", filter === f ? "border-brand bg-brand text-paper" : "border-line text-muted hover:bg-blush")}
              >
                {f === "todos" ? `Todos (${rows.length})` : `${EDITORIAL_LABEL[f]} (${counts[f] ?? 0})`}
              </button>
            ))}
          </div>
          {rows.length === 0 ? <p className="p-2 text-sm text-muted">Nada cadastrado no banco ainda{seedable ? ": importe a base do repositório" : ""}.</p> : null}
          <ul className="max-h-[70vh] space-y-1 overflow-y-auto">
            {visible.map((r) => {
              const st = editorialState(r);
              return (
                <li key={r.id}>
                  <button
                    type="button"
                    onClick={() => open(r)}
                    aria-current={selected === r.id ? "true" : undefined}
                    className={cn("flex min-h-12 w-full flex-col items-start gap-1 rounded-xl px-3 py-2 text-left", selected === r.id ? "bg-blush" : "hover:bg-surface")}
                  >
                    <span className="w-full text-sm font-medium text-fg [overflow-wrap:anywhere]">{itemTitle(workingData(r), r.id)}</span>
                    <span className="flex flex-wrap items-center gap-1.5">
                      <Badge tone={TONE[st]}>{EDITORIAL_LABEL[st]}</Badge>
                      <span className="text-[0.7rem] text-subtle [overflow-wrap:anywhere]">{r.id}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        <section aria-label="Editor" className="min-w-0 rounded-2xl border border-line bg-card p-4 shadow-card sm:p-5">
          {!form ? (
            <p className="text-sm text-muted">Escolha um item na lista{canEdit ? " ou crie um novo" : ""}.</p>
          ) : (
            <div className="space-y-5">
              <header className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  {state ? <Badge tone={TONE[state]}>{EDITORIAL_LABEL[state]}</Badge> : <Badge tone="neutral">Novo (não salvo)</Badge>}
                  {row?.publishedVersion ? <span className="text-xs text-muted">Versão publicada: {row.publishedVersion}</span> : null}
                  {dirty ? <span className="text-xs font-semibold text-warning">Alterações não salvas</span> : null}
                </div>
                <h2 className="font-serif text-xl font-semibold text-fg [overflow-wrap:anywhere]">{creating ? `Novo: ${KIND_LABEL[kind]}` : itemTitle(form, selected ?? "")}</h2>
                {state ? <p className="text-xs text-muted">{EDITORIAL_MEANING[state]}</p> : null}
                {row?.lastError ? <p className="rounded-lg bg-warning-soft p-2 text-xs text-fg [overflow-wrap:anywhere]">Última recusa: {row.lastError}</p> : null}
                {diff.length ? <p className="text-xs text-muted">Campos alterados em relação ao publicado: {diff.join(", ")}.</p> : null}
              </header>

              {creating ? (
                <label className="block space-y-1">
                  <span className="text-sm font-semibold text-fg">ID (permanente; nunca muda depois)</span>
                  <input value={newId} onChange={(e) => setNewId(e.target.value.toLowerCase())} className={input} placeholder={kind === "aula" ? "l-nome-da-aula" : kind === "modulo" ? "m-nome-do-modulo" : kind === "midia" ? "r2-nome-do-arquivo" : "nome-com-hifens"} />
                </label>
              ) : (
                <p className="text-xs text-muted">
                  ID: <code className="[overflow-wrap:anywhere]">{selected}</code> (permanente: o progresso das alunas depende dele)
                </p>
              )}

              <fieldset disabled={!canEdit || !!busy} className="space-y-4">
                <legend className="sr-only">Campos</legend>
                {fields.map((f) => (
                  <Field key={f.key} spec={f} value={get(form, f.key)} options={options} json={jsonText[f.key]} onJson={(t) => (setJsonText((j) => ({ ...j, [f.key]: t })), setDirty(true))} onChange={(v) => set(f.key, v)} onProbe={probe} busy={busy === "probe"} />
                ))}
              </fieldset>

              {pending.length ? (
                <div className="rounded-xl border border-warning/40 bg-warning-soft p-3 text-xs text-fg">
                  <p className="font-semibold">Pendências para publicar:</p>
                  <ul className="mt-1 list-disc space-y-0.5 pl-5 [overflow-wrap:anywhere]">
                    {pending.slice(0, 15).map((p) => (
                      <li key={p}>{p}</li>
                    ))}
                  </ul>
                </div>
              ) : null}

              <div className="flex flex-wrap gap-2 border-t border-line pt-4">
                {canEdit ? (
                  <Button onClick={save} disabled={!!busy || (!dirty && !creating)}>
                    {busy === "save" ? <Loader2 aria-hidden className="size-4 animate-spin" /> : null} Salvar rascunho
                  </Button>
                ) : null}
                {canEdit && row?.draft ? (
                  <Button variant="secondary" onClick={discard} disabled={!!busy}>
                    Descartar rascunho
                  </Button>
                ) : null}
                {row ? (
                  <Button variant="ghost" onClick={loadHistory} disabled={!!busy}>
                    <History aria-hidden className="size-4" /> Histórico
                  </Button>
                ) : null}
              </div>

              {canPublish && row && kind !== "dani" ? (
                <div className="space-y-3 rounded-xl border border-line bg-surface p-3">
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-fg">{confirmUnpublish ? "Motivo da despublicação (obrigatório)" : "Observação da publicação (opcional)"}</span>
                    <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} className={input} />
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {(row.draft || row.state === "despublicado") && !confirmUnpublish ? (
                      <Button onClick={publish} disabled={!!busy || dirty} aria-describedby={dirty ? "pub-dirty" : undefined}>
                        {busy === "publish" ? <Loader2 aria-hidden className="size-4 animate-spin" /> : null} {row.draft ? "Publicar para as alunas" : "Republicar última versão"}
                      </Button>
                    ) : null}
                    {row.state === "publicado" ? (
                      confirmUnpublish ? (
                        <>
                          <Button variant="secondary" onClick={unpublish} disabled={!!busy || note.trim().length < 3}>
                            Confirmar despublicação
                          </Button>
                          <Button variant="ghost" onClick={() => setConfirmUnpublish(false)}>
                            Cancelar
                          </Button>
                        </>
                      ) : (
                        <Button variant="secondary" onClick={() => setConfirmUnpublish(true)} disabled={!!busy}>
                          Despublicar
                        </Button>
                      )
                    ) : null}
                  </div>
                  {dirty ? (
                    <p id="pub-dirty" className="text-xs text-muted">
                      Salve o rascunho antes de publicar.
                    </p>
                  ) : null}
                </div>
              ) : null}
              {kind === "dani" ? (
                <p className="rounded-xl border border-line bg-surface p-3 text-xs text-muted">
                  Propostas da jornada ficam registradas e versionadas aqui. Elas NÃO mudam o quiz, os cards nem os planos: aplicar exige uma nova versão
                  validada do motor (com teste contra o protótipo) e publicação explícita no app, sem recalcular planos nem apagar progresso.
                </p>
              ) : null}

              {history ? (
                <section aria-label="Histórico de versões" className="space-y-2 border-t border-line pt-4">
                  <h3 className="text-sm font-semibold text-fg">Histórico</h3>
                  {history.length === 0 ? <p className="text-xs text-muted">Sem registros.</p> : null}
                  <ol className="space-y-2">
                    {history.map((h) => (
                      <li key={h.id} className="rounded-xl border border-line p-3 text-xs">
                        <p className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-fg">{HISTORY_LABEL[h.action]}</span>
                          {h.version ? <span className="text-muted">v{h.version}</span> : null}
                          <span className="text-muted">{fmtDateTime(h.createdAt)}</span>
                          {h.actorEmail ? <span className="text-subtle [overflow-wrap:anywhere]">{h.actorEmail}</span> : null}
                        </p>
                        {h.note ? <p className="mt-1 text-muted [overflow-wrap:anywhere]">{h.note}</p> : null}
                        {h.data && h.previous ? <p className="mt-1 text-subtle">Campos: {changedFields(h.previous, h.data).join(", ") || "sem mudança"}</p> : null}
                        {canEdit && (h.data || h.previous) && h.action !== "erro" ? (
                          <button type="button" onClick={() => restore(h)} disabled={!!busy} className="mt-2 inline-flex min-h-9 items-center gap-1 font-semibold text-accent hover:underline">
                            <RotateCcw aria-hidden className="size-3.5" /> Restaurar {h.data ? "esta versão" : "a versão anterior"} como rascunho
                          </button>
                        ) : null}
                      </li>
                    ))}
                  </ol>
                </section>
              ) : null}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function Field({
  spec,
  value,
  options,
  json,
  onJson,
  onChange,
  onProbe,
  busy,
}: {
  spec: FieldSpec;
  value: unknown;
  options: Options;
  json: string | undefined;
  onJson: (t: string) => void;
  onChange: (v: unknown) => void;
  onProbe: () => void;
  busy: boolean;
}) {
  const opts = typeof spec.options === "string" ? (options[spec.options] ?? []) : (spec.options ?? []);
  const help = spec.help ? <span className="block text-xs text-muted [overflow-wrap:anywhere]">{spec.help}</span> : null;
  const label = <span className="text-sm font-semibold text-fg">{spec.label}</span>;
  switch (spec.type) {
    case "bool":
      return (
        <label className="flex min-h-11 items-center gap-3">
          <input type="checkbox" checked={value === true} onChange={(e) => onChange(e.target.checked)} className="size-5 accent-[var(--color-brand)]" />
          {label}
        </label>
      );
    case "textarea":
      return (
        <label className="block space-y-1">
          {label}
          <textarea value={String(value ?? "")} onChange={(e) => onChange(e.target.value)} rows={spec.rows ?? 4} className={cn(input, "py-2")} />
          {help}
        </label>
      );
    case "list":
      return <ListField label={label} help={help} value={value} onChange={onChange} />;
    case "json":
      return (
        <label className="block space-y-1">
          {label}
          <textarea value={json ?? ""} onChange={(e) => onJson(e.target.value)} rows={4} spellCheck={false} className={cn(input, "py-2 font-mono text-xs")} />
          {help}
        </label>
      );
    case "number":
    case "nullableNumber":
      return (
        <label className="block space-y-1">
          {label}
          <input
            type="number"
            inputMode="numeric"
            value={typeof value === "number" ? value : ""}
            onChange={(e) => onChange(e.target.value === "" ? (spec.type === "nullableNumber" ? null : 0) : Number(e.target.value))}
            className={input}
          />
          {help}
        </label>
      );
    case "date":
    case "time":
      return (
        <label className="block space-y-1">
          {label}
          <input type={spec.type} value={String(value ?? "")} onChange={(e) => onChange(e.target.value)} className={input} />
          {help}
        </label>
      );
    case "select":
      return (
        <label className="block space-y-1">
          {label}
          <select value={value == null ? "" : String(value)} onChange={(e) => onChange(e.target.value === "" && spec.nullable ? null : e.target.value)} className={input}>
            <option value="">{spec.nullable ? "Não informado" : "Escolha…"}</option>
            {value != null && value !== "" && !opts.some((o) => o.value === value) ? <option value={String(value)}>{String(value)}</option> : null}
            {opts.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          {help}
        </label>
      );
    case "lessonMedia": {
      const m = (value ?? { kind: "none" }) as { kind?: string; assetId?: string };
      const current = m.kind === "proprio" ? (m.assetId ?? "") : m.kind === "externo" ? "__externo" : "";
      return (
        <label className="block space-y-1">
          {label}
          <select value={current} onChange={(e) => (e.target.value === "__externo" ? null : onChange(e.target.value ? { kind: "proprio", assetId: e.target.value } : { kind: "none" }))} className={input}>
            <option value="">Sem vídeo (aparece “vídeo em breve”)</option>
            {current === "__externo" ? <option value="__externo">Vídeo externo (mantido)</option> : null}
            {opts.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          {help}
        </label>
      );
    }
    case "mediaProbe":
      return (
        <div className="space-y-2">
          <label className="block space-y-1">
            {label}
            <input value={String(value ?? "")} onChange={(e) => onChange(e.target.value)} className={input} placeholder="Pasta/Nome do arquivo.mp4" />
            {help}
          </label>
          <Button type="button" size="sm" variant="secondary" onClick={onProbe} disabled={busy}>
            {busy ? <Loader2 aria-hidden className="size-4 animate-spin" /> : null} Conferir no bucket
          </Button>
        </div>
      );
    default:
      return (
        <label className="block space-y-1">
          {label}
          <input value={String(value ?? "")} onChange={(e) => onChange(e.target.value)} className={input} />
          {help}
        </label>
      );
  }
}

/** Lista “uma por linha”: o texto digitado fica como está (linha vazia inclusive) e a lista limpa vai para o formulário. */
function ListField({ label, help, value, onChange }: { label: React.ReactNode; help: React.ReactNode; value: unknown; onChange: (v: unknown) => void }) {
  const joined = (Array.isArray(value) ? value.map(String) : []).join("\n");
  const [text, setText] = useState(joined);
  const [prev, setPrev] = useState(joined);
  const clean = (t: string) => t.split("\n").map((x) => x.trim()).filter(Boolean);
  // Outro item aberto, versão restaurada ou rascunho descartado: o valor muda por fora e o texto acompanha.
  if (joined !== prev) {
    setPrev(joined);
    if (clean(text).join("\n") !== joined) setText(joined);
  }
  return (
    <label className="block space-y-1">
      {label}
      <textarea
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          onChange(clean(e.target.value));
        }}
        rows={4}
        className={cn(input, "py-2")}
      />
      {help}
    </label>
  );
}
