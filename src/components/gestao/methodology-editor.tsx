"use client";

import { useMemo, useState } from "react";
import { Download } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { EDITORIAL_LIMITS, textProblems, type EditorialFile, type EditorialPatch } from "@/lib/plano-scale/editorial";

type Block = { id: string; title: string; items: { key: string; text: string; group: string | null }[] };

const marks = (s: string) => [...(s.match(/\{[a-z]+\}/g) ?? [])].sort().join(",");

/**
 * Editor DEMONSTRATIVO dos textos da metodologia. Só texto (regras, IDs e condições ficam no código).
 * Nada é gravado: exporta um JSON “em_revisao” para `npm run scale-editorial -- diff|import`.
 */
export function MethodologyEditor({ blocks, methodologyVersion, current }: { blocks: Block[]; methodologyVersion: string; current: EditorialFile | null }) {
  const [texts, setTexts] = useState<Record<string, EditorialPatch>>(() => ({ ...(current?.texts ?? {}) }));
  const [open, setOpen] = useState<string | null>(blocks[0]?.id ?? null);

  const set = (key: string, field: keyof EditorialPatch, value: string, original: string) =>
    setTexts((t) => {
      const next = { ...t, [key]: { ...t[key], [field]: value } };
      if (value === original) delete next[key][field];
      if (Object.keys(next[key]).length === 0) delete next[key];
      return next;
    });

  const problems = useMemo(() => {
    const out: string[] = [];
    for (const b of blocks) {
      const bp = texts[b.id];
      if (bp?.title !== undefined) out.push(...textProblems(bp.title, EDITORIAL_LIMITS.title).map((e) => `${b.id} (título): ${e}`));
      for (const i of b.items) {
        const ip = texts[`${b.id}:${i.key}`];
        if (ip?.text !== undefined) {
          out.push(...textProblems(ip.text, EDITORIAL_LIMITS.text).map((e) => `${b.id}:${i.key}: ${e}`));
          if (marks(ip.text) !== marks(i.text)) out.push(`${b.id}:${i.key}: mantenha os marcadores ${marks(i.text) || "(nenhum)"}`);
        }
      }
    }
    return out;
  }, [texts, blocks]);

  const changed = Object.keys(texts).length;
  const exportFile = () => {
    const file: EditorialFile = {
      schema: 1,
      version: (current?.version ?? 0) + 1,
      status: "em_revisao",
      basedOn: methodologyVersion,
      updatedAt: null,
      approvedBy: null,
      texts,
    };
    const url = URL.createObjectURL(new Blob([`${JSON.stringify(file, null, 2)}\n`], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `scale-editorial-v${file.version}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Metodologia MVF SCALE"
        description={`Textos das tarefas (versão ${methodologyVersion}, editorial ${current?.version ?? 0} · ${current?.status ?? "—"}). Regras e IDs não mudam aqui. Nada é gravado: exporte e importe pelo CLI com revisão.`}
        actions={
          <button
            type="button"
            onClick={exportFile}
            disabled={changed === 0 || problems.length > 0}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-brand px-4 text-sm font-semibold text-paper hover:bg-brand-hover disabled:opacity-50"
          >
            <Download aria-hidden className="size-4" />
            Exportar para revisão ({changed})
          </button>
        }
      />
      {problems.length ? (
        <ul role="alert" className="space-y-1 rounded-xl border border-brand/40 bg-blush px-4 py-3 text-sm text-fg">
          {problems.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      ) : null}
      <div className="space-y-3">
        {blocks.map((b) => {
          const isOpen = open === b.id;
          return (
            <Card key={b.id} className="p-0">
              <button type="button" onClick={() => setOpen(isOpen ? null : b.id)} aria-expanded={isOpen} className="flex min-h-12 w-full items-center gap-3 px-4 text-left">
                <span className="font-mono text-xs text-muted">{b.id}</span>
                <span className="font-semibold text-fg">{texts[b.id]?.title ?? b.title}</span>
              </button>
              {isOpen ? (
                <div className="space-y-4 border-t border-line px-4 py-4">
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-muted">Título do bloco</span>
                    <input
                      value={texts[b.id]?.title ?? b.title}
                      maxLength={EDITORIAL_LIMITS.title + 20}
                      onChange={(e) => set(b.id, "title", e.target.value, b.title)}
                      className="min-h-11 w-full rounded-xl border border-line-strong bg-card px-3 text-sm text-fg"
                    />
                  </label>
                  {b.items.map((i) => {
                    const key = `${b.id}:${i.key}`;
                    const value = texts[key]?.text ?? i.text;
                    return (
                      <label key={key} className="block space-y-1">
                        <span className="font-mono text-xs text-muted">{i.key}</span>
                        <textarea
                          value={value}
                          rows={Math.min(6, Math.max(2, Math.ceil(value.length / 70)))}
                          maxLength={EDITORIAL_LIMITS.text + 50}
                          onChange={(e) => set(key, "text", e.target.value, i.text)}
                          className="w-full rounded-xl border border-line-strong bg-card px-3 py-2 text-sm text-fg"
                        />
                        {texts[key]?.text !== undefined ? <span className="text-xs text-muted">Original: {i.text}</span> : null}
                      </label>
                    );
                  })}
                </div>
              ) : null}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
