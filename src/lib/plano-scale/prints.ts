/**
 * Prints do plano MVF SCALE (capturas REAIS fornecidas e revisadas pela equipe). PURO.
 *
 * Manifesto: `src/content/scale-prints.json`. Arquivos: `public/jornada/scale/<BLOCO>/<ID>.webp`.
 * Mesmo formato do manifesto da jornada anterior (`src/content/jornada-prints.json`), com a chave
 * pelo ID ESTÁVEL da tarefa (nunca pela posição) e status de aprovação. Sem print: o passo mostra a
 * pendência; nunca uma tela desenhada no lugar.
 */
import raw from "../../content/scale-prints.json" with { type: "json" };
import { BLOCKS, taskIdOf } from "./catalog.ts";
import type { BlockId } from "./types.ts";

export interface ScalePrint {
  /** ID da tarefa (`t-s-…`) ou da referência visual (`ref-s-…`). */
  itemId: string;
  blockId: BlockId;
  order: number;
  /** Caminho local em /jornada/scale/<BLOCO>/ (nunca URL externa). */
  src: string;
  alt: string;
  caption: string;
  /** Onde tocar, em % da imagem. */
  tapHint?: { x: number; y: number; label?: string };
  /** App/tela mostrada (ex.: “TikTok · Perfil”). */
  screen: string;
  /** AAAA-MM-DD da captura (as telas do TikTok mudam). */
  capturedAt: string;
  /** Versão do app do TikTok na captura, quando conhecida. */
  uiVersion: string | null;
  approval: "pendente" | "aprovado";
  /** Só nas referências visuais certo × errado. */
  example?: { verdict: "certo" | "errado"; profile: "imagem" | "ia" };
}

/* ------------------------- Inventário do que é necessário ------------------------- */

export interface PrintNeed {
  blockId: BlockId;
  itemId: string;
  /** O que a imagem precisa mostrar. */
  shows: string;
  file: string;
  required: "pdf" | "opcional";
  lesson: string | null;
  example?: ScalePrint["example"];
}

const EXAMPLE_NEEDS: readonly NonNullable<ScalePrint["example"]>[] = [
  { verdict: "certo", profile: "imagem" },
  { verdict: "errado", profile: "imagem" },
  { verdict: "certo", profile: "ia" },
  { verdict: "errado", profile: "ia" },
];

/** Tudo o que a equipe precisa fornecer, derivado do catálogo (nada escrito à mão). */
export function printInventory(): PrintNeed[] {
  const out: PrintNeed[] = [];
  for (const b of BLOCKS) {
    const lesson = b.items.find((it) => it.kind === "aula");
    for (const it of b.items) {
      const tracked = it.kind === "tarefa" || it.kind === "confirmacao";
      if (tracked && (it.printPending || b.id === "B02")) {
        const id = taskIdOf(b.id, it.key);
        out.push({
          blockId: b.id,
          itemId: id,
          shows: it.text,
          file: `public/jornada/scale/${b.id}/${id}.webp`,
          required: it.printPending ? "pdf" : "opcional",
          lesson: lesson?.text ?? null,
        });
      }
      if (it.kind === "referencia_visual" && b.id === "B04") {
        for (const ex of EXAMPLE_NEEDS) {
          const id = `ref-s-b04-${it.key}-${ex.profile}-${ex.verdict}`;
          out.push({
            blockId: b.id,
            itemId: id,
            shows: `Exemplo ${ex.verdict === "certo" ? "CERTO" : "ERRADO"} de foto ${ex.profile === "ia" ? "de personagem (100% IA)" : "com a própria imagem"} — imagem original ou autorizada, sem pessoa real identificável.`,
            file: `public/jornada/scale/${b.id}/${id}.webp`,
            required: "pdf",
            lesson: null,
            example: ex,
          });
        }
      } else if (it.kind === "referencia_visual" && it.printPending) {
        // Ex.: B29 “prints de onde ficam as métricas”. O PDF não diz quantos: um ID estável;
        // prints extras do mesmo item usam <ID>-2, <ID>-3… (quantidade definida pela equipe).
        const id = `ref-s-${b.id.toLowerCase()}-${it.key}`;
        out.push({
          blockId: b.id,
          itemId: id,
          shows: `${it.text} Telas REAIS do TikTok, sem dados pessoais nem números de outras pessoas.`,
          file: `public/jornada/scale/${b.id}/${id}.webp`,
          required: "pdf",
          lesson: lesson?.text ?? null,
        });
      }
    }
  }
  return out;
}

/* ---------------------------------- Validação ---------------------------------- */

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export function parseScalePrints(data: unknown): { ok: true; prints: ScalePrint[] } | { ok: false; errors: string[] } {
  const d = data as { version?: unknown; prints?: unknown };
  if (typeof d !== "object" || d === null || d.version !== 1 || !Array.isArray(d.prints)) return { ok: false, errors: ["Manifesto inválido: esperado { version: 1, prints: [] }."] };
  const known = new Map(printInventory().map((n) => [n.itemId, n]));
  const errors: string[] = [];
  const prints: ScalePrint[] = [];
  const seen = new Set<string>();
  (d.prints as unknown[]).forEach((x, i) => {
    const p = x as ScalePrint;
    const at = `prints[${i}]`;
    if (typeof p !== "object" || p === null) return errors.push(`${at}: objeto inválido.`);
    const need = known.get(p.itemId);
    if (!need) errors.push(`${at}: item sem print previsto: ${p.itemId}.`);
    else if (need.blockId !== p.blockId) errors.push(`${at}: bloco ${p.blockId} não confere com ${p.itemId}.`);
    if (!Number.isInteger(p.order) || p.order < 1) errors.push(`${at}: order inteiro ≥ 1.`);
    const expected = new RegExp(`^/jornada/scale/${p.blockId}/${p.itemId}(-\\d+)?\\.(webp|png|jpe?g)$`);
    if (typeof p.src !== "string" || !expected.test(p.src)) errors.push(`${at}: src deve ser /jornada/scale/${p.blockId}/${p.itemId}.webp (arquivo local, nome pelo ID).`);
    if (typeof p.alt !== "string" || p.alt.trim().length < 10) errors.push(`${at}: alt descritivo obrigatório.`);
    if (typeof p.caption !== "string") errors.push(`${at}: caption (pode ser vazia).`);
    if (typeof p.screen !== "string" || !p.screen.trim()) errors.push(`${at}: informe o app/tela mostrada.`);
    if (typeof p.capturedAt !== "string" || !DATE.test(p.capturedAt)) errors.push(`${at}: capturedAt AAAA-MM-DD.`);
    if (p.uiVersion !== null && typeof p.uiVersion !== "string") errors.push(`${at}: uiVersion texto ou null.`);
    if (p.approval !== "pendente" && p.approval !== "aprovado") errors.push(`${at}: approval "pendente" ou "aprovado".`);
    if (p.tapHint && !(p.tapHint.x >= 0 && p.tapHint.x <= 100 && p.tapHint.y >= 0 && p.tapHint.y <= 100)) errors.push(`${at}: tapHint em % (0–100).`);
    const key = `${p.itemId}#${p.order}`;
    if (seen.has(key)) errors.push(`${at}: ordem repetida para ${p.itemId}.`);
    seen.add(key);
    prints.push(p);
  });
  return errors.length ? { ok: false, errors } : { ok: true, prints };
}

let cache: ScalePrint[] | null = null;

function all(): ScalePrint[] {
  if (!cache) {
    const r = parseScalePrints(raw);
    if (!r.ok) throw new Error(`Manifesto de prints inválido (src/content/scale-prints.json):\n- ${r.errors.join("\n- ")}`);
    cache = r.prints;
  }
  return cache;
}

/** Prints APROVADOS de um item, na ordem. Pendentes de revisão nunca aparecem. */
export function scalePrintsFor(itemId: string): ScalePrint[] {
  return all()
    .filter((p) => p.itemId === itemId && p.approval === "aprovado")
    .sort((a, b) => a.order - b.order);
}
