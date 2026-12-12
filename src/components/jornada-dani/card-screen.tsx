"use client";

import { useLayoutEffect, useRef } from "react";
import type { CardHtml } from "@/lib/jornada-dani/card-render";

/**
 * Card da etapa (spec §7, etapa 04 — D187) e telas do mesmo molde (Mudei de fase). O HTML vem PRONTO de
 * `renderCardHtml`/`faseHtml` (o mesmo do protótipo, conferido por teste) e os toques são tratados pelos
 * mesmos `data-act` do protótipo, num único ouvinte (`click` e `input`, como no protótipo). Esta tela
 * não decide nada: só repassa a ação para o mapa.
 *
 * O HTML é redesenhado a cada mudança (como o `renderCard` do protótipo): o controle tocado e o campo
 * em edição (com a posição do cursor) recebem o foco de volta.
 *
 * `welcomeExtra`: V1–V3 e PRES usam o player e a apresentação REAIS (nunca simulados).
 */
export type CardAction =
  | { act: "back" | "later" | "finish" | "rules" | "goalopen" | "fasesave" | "fasevolta" }
  | { act: "task" | "how" | "chk" | "qhow" | "at" | "bio" | "mult" | "goalpick" | "week" | "gdia" | "gac" | "sk" | "diag"; i: number }
  | { act: "sn"; i: number; v: "sim" | "nao" }
  | { act: "yn"; k: "foto" | "nome" | "arroba" | "bio"; v: "ok" | "fix" }
  | { act: "fasepick"; q: number; v: string }
  | { act: "criar" | "open"; id: string | undefined }
  | { act: "lesson-b18" }
  | { act: "estudio" }
  | { act: "navigate"; href: string }
  | { act: "copy"; text: string }
  | { act: "input"; k: "sob" | "biotxt" | "ctr" | "cv" | "cr" | "seg"; value: string };

const wrap = { display: "contents" } as const;
const INDEXED = new Set(["task", "how", "chk", "qhow", "at", "bio", "mult", "goalpick", "week", "gdia", "gac", "sk", "diag"]);
const SIMPLE = new Set(["back", "later", "finish", "rules", "goalopen", "fasesave", "fasevolta"]);
const YN = new Set(["foto", "nome", "arroba", "bio"]);
const TEXT_KEYS = new Set(["ctr", "cv", "cr", "seg"]);

export function CardScreen({ html, welcomeExtra, onAction }: { html: CardHtml; welcomeExtra?: React.ReactNode; onAction: (a: CardAction) => void }) {
  const root = useRef<HTMLDivElement>(null);
  /** Controle tocado: o HTML é redesenhado a cada toque (como no protótipo); o foco volta para ele. */
  const refocus = useRef<string | null>(null);
  /** Campo em edição (id + cursor): volta com o foco depois de redesenhar. */
  const editing = useRef<{ id: string; start: number | null; end: number | null } | null>(null);

  useLayoutEffect(() => {
    const ed = editing.current;
    if (ed && document.activeElement?.id !== ed.id) {
      const el = root.current?.querySelector<HTMLInputElement | HTMLTextAreaElement>(`#${CSS.escape(ed.id)}`);
      if (el) {
        el.focus({ preventScroll: true });
        if (ed.start !== null && ed.end !== null) el.setSelectionRange(ed.start, ed.end);
      }
    }
    const sel = refocus.current;
    refocus.current = null;
    if (sel) root.current?.querySelector<HTMLElement>(sel)?.focus({ preventScroll: true });
  });

  const onClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const t = e.target as Element;
    if (!(t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement)) editing.current = null;
    const tab = t.closest<HTMLElement>("[data-tab]");
    if (tab) {
      e.preventDefault();
      if (tab.dataset.tab === "ia") onAction({ act: "estudio" });
      return;
    }
    const el = t.closest<HTMLElement>("[data-act]");
    if (!el || !root.current?.contains(el)) return;
    if (el.hasAttribute("disabled") || el.getAttribute("aria-disabled") === "true") return;
    const act = el.dataset.act ?? "";
    const i = Number(el.dataset.i);
    if (INDEXED.has(act)) {
      refocus.current = `[data-act="${act}"][data-i="${i}"]`;
      onAction({ act: act as "task", i });
    } else if (SIMPLE.has(act)) {
      if (act !== "back" && act !== "later" && act !== "finish" && act !== "fasesave" && act !== "fasevolta") refocus.current = `[data-act="${act}"]`;
      onAction({ act: act as "back" });
    } else if (act === "sn" && (el.dataset.v === "sim" || el.dataset.v === "nao")) {
      refocus.current = `[data-act="sn"][data-i="${i}"][data-v="${el.dataset.v}"]`;
      onAction({ act: "sn", i, v: el.dataset.v });
    } else if (act === "yn" && YN.has(el.dataset.k ?? "") && (el.dataset.v === "ok" || el.dataset.v === "fix")) {
      refocus.current = `[data-act="yn"][data-k="${el.dataset.k}"][data-v="${el.dataset.v}"]`;
      onAction({ act: "yn", k: el.dataset.k as "foto", v: el.dataset.v });
    } else if (act === "fasepick" && el.dataset.v) {
      refocus.current = `[data-act="fasepick"][data-q="${el.dataset.q}"][data-v="${CSS.escape(el.dataset.v)}"]`;
      onAction({ act: "fasepick", q: Number(el.dataset.q), v: el.dataset.v });
    } else if (act === "criar" || act === "open") onAction({ act, id: el.dataset.id });
    else if (act === "lesson") onAction({ act: "lesson-b18" });
    else if (act === "lesson-link" || act === "support-link") {
      const href = el.getAttribute("href");
      if (href && !e.metaKey && !e.ctrlKey && !e.shiftKey) {
        e.preventDefault();
        onAction({ act: "navigate", href });
      }
    } else if (act === "copy") {
      const from = el.dataset.from;
      const src = from ? root.current.querySelector<HTMLElement>(`#${CSS.escape(from)}`) : null;
      if (src) onAction({ act: "copy", text: src instanceof HTMLTextAreaElement || src instanceof HTMLInputElement ? src.value : (src.textContent ?? "") });
    }
  };

  /** Protótipo (`input`): sobrenome do B05, bio do B06, campos `.num` (calculadora e seguidores do B37). */
  const onInput = (e: React.FormEvent<HTMLDivElement>) => {
    const t = e.target as HTMLInputElement | HTMLTextAreaElement;
    if (!root.current?.contains(t)) return;
    const k = t.id === "sob" ? "sob" : t.id === "biotxt" ? "biotxt" : t.classList.contains("num") && TEXT_KEYS.has(t.dataset.k ?? "") ? (t.dataset.k as "ctr") : null;
    if (!k) return;
    editing.current = { id: t.id, start: t.selectionStart, end: t.selectionEnd };
    onAction({ act: "input", k, value: t.value });
  };

  /** Foco foi para outro controle (teclado): o campo deixa de ser “em edição”. */
  const onFocus = (e: React.FocusEvent<HTMLDivElement>) => {
    if (editing.current && (e.target as Element).id !== editing.current.id) editing.current = null;
  };
  const onBlur = (e: React.FocusEvent<HTMLDivElement>) => {
    const next = e.relatedTarget as Node | null;
    if (editing.current && next && !root.current?.contains(next)) editing.current = null;
  };

  return (
    // Toques chegam por delegação (`data-act`), como no protótipo; cada controle é um <button>/<a>/campo real com foco e teclado.
    <div ref={root} onClick={onClick} onInput={onInput} onFocus={onFocus} onBlur={onBlur} style={wrap}>
      <div style={wrap} dangerouslySetInnerHTML={{ __html: html.before }} />
      {welcomeExtra ? <div className="block">{welcomeExtra}</div> : html.extra ? <div style={wrap} dangerouslySetInnerHTML={{ __html: html.extra }} /> : null}
      <div style={wrap} dangerouslySetInnerHTML={{ __html: html.after }} />
    </div>
  );
}
