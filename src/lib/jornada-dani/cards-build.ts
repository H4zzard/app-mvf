/**
 * Gera o catálogo dos 39 cards (`src/content/dani-cards.json`) executando o protótipo ORIGINAL (D187).
 * Só para o CLI `npm run dani-cards` e para os testes (usa `node:vm` via `prototipo-sandbox.ts`).
 *
 * Como:
 * 1. percorre TODAS as combinações de respostas que mudam o plano (as mesmas 5.184 do teste do motor),
 *    com e sem “Cheguei a 1.000”, e também como a tela de revisão (`fromAll`), variando as respostas
 *    livres (nome com/sem sobrenome, categorias, “o que tem em casa”, horas, dia, meta);
 * 2. para cada card produzido pelo `blocks()` do protótipo, serializa o estado INICIAL (nada tocado);
 * 3. descobre os eixos mínimos que explicam as diferenças (mesma chave ⇒ mesmo conteúdo, conferido em
 *    todas as execuções; senão falha);
 * 4. guarda a versão da tela de revisão (`allBlocks`) de cada card como reserva para botões-link.
 */
import { createHash } from "node:crypto";
import { AXES, AXIS_IDS, variantKey, withSentinels, type AxisId, type DaniCardModel, type DaniCardsFile, type DaniGuide, type DaniStep } from "./cards.ts";
import { CARD_IDS, WELCOME_CARD_IDS } from "./motor.ts";
import { loadPrototype, prototypeSource, resetState, type ProtoApi, type ProtoCard, type ProtoStep } from "./prototipo-sandbox.ts";
import type { DaniAnswers } from "./quiz.ts";

export const DANI_CARDS_VERSION = "dani-cards-1";

const CARD_KEYS = new Set(["id", "st", "t", "min", "steps", "check", "ord", "rule", "lessons", "extra", "extraTitle", "intro", "cab", "goal", "hot", "opt", "lesson"]);
const STEP_KEYS = new Set(["t", "d", "g", "rules", "ok", "fiz", "ent", "h", "exp", "go", "p"]);

function normGuide(g: NonNullable<ProtoStep["g"]>): DaniGuide {
  const out: DaniGuide = {
    t: Array.from(g.t, (f) => [f[0] ?? null, String(f[1]), f[2] ? Array.from(f[2], Number) : null, f[3] ?? null]),
  };
  if (g.cel) out.cel = true;
  if (g.link) out.link = [String(g.link[0]), String(g.link[1])];
  return out;
}

function normStep(s: ProtoStep, where: string): DaniStep {
  for (const k of Object.keys(s)) if (!STEP_KEYS.has(k)) throw new Error(`${where}: campo de passo desconhecido “${k}”`);
  if (s.p) throw new Error(`${where}: simulador (p) não previsto`);
  const task = !!(s.g || s.rules || s.ok || s.fiz);
  if (task && typeof s.d !== "string") throw new Error(`${where}: passo sem descrição`);
  const o: DaniStep = { t: String(s.t), d: s.d === undefined ? "" : String(s.d) };
  if (s.g) o.g = normGuide(s.g);
  if (s.rules) o.rules = true;
  if (s.ok) o.ok = true;
  if (s.fiz) o.fiz = true;
  if (s.ent) o.ent = true;
  if (s.h !== undefined) o.h = String(s.h);
  if (s.exp !== undefined) o.exp = String(s.exp);
  if (s.go) o.go = [String(s.go[0]), String(s.go[1])];
  return o;
}

/** Estado inicial do card, como o protótipo desenha (V1–V3/PRES sem o extra: player/composer reais). */
export function serializeCard(b: ProtoCard): DaniCardModel {
  for (const k of Object.keys(b)) if (!CARD_KEYS.has(k)) throw new Error(`${b.id}: campo desconhecido “${k}”`);
  const m: DaniCardModel = {
    id: b.id,
    t: String(b.t),
    min: Number(b.min),
    steps: Array.from(b.steps, (s, i) => normStep(s, `${b.id} passo ${i + 1}`)),
    check: Array.from(b.check, String),
    lessons: Array.from(b.lessons, (l) => [String(l[0]), String(l[1])] as [string, string]),
  };
  if (b.goal) m.goal = String(b.goal);
  if (b.intro) m.intro = String(b.intro);
  if (b.cab) m.cab = String(b.cab);
  if (b.extraTitle) m.extraTitle = String(b.extraTitle);
  if (b.extra && !(WELCOME_CARD_IDS as readonly string[]).includes(b.id)) m.extra = String(b.extra());
  return m;
}

/** Mesmas opções do teste do motor (todas as respostas que mudam o plano). */
export const PLAN_OPTS: Record<string, (string | undefined)[]> = {
  2: ["Sim", "Não"],
  7: ["Sim", "Não", undefined],
  8: ["0 a 999", "1.000 ou mais", undefined],
  9: ["Sim", "Ainda não", "Pedi e não fui aprovada", undefined],
  13: ["Sim", "Ainda não", undefined],
  10: ["Ainda não postei vídeo de produto", "Postei e não vendi", "Já vendi", undefined],
  11: ["Sim, quero aparecer", "Não quero aparecer"],
  15: ["Sim", "Não", undefined],
};
const NAMES = ["Ana", "Ana Souza"];
const CATS = [undefined, ["Beleza", "Casa"]];
const EM_CASA = [undefined, "Creme"];
const HORAS = [undefined, "3 horas"];
const DIAS = [undefined, "Sábado"];
const METAS = [undefined, "Tenho 1.000 seguidores e quero fazer minha primeira venda", "Vendi pouco e quero achar meu produto campeão", "Quero escalar mais ainda minhas vendas"];

/** Todas as combinações (respostas reais, sem sentinelas). As livres giram por um índice misturado. */
export function* allAnswerCombos(): Generator<{ a: Record<string, unknown>; k1: boolean; fromAll: boolean }> {
  const keys = Object.keys(PLAN_OPTS);
  let i = 0;
  function* walk(j: number, acc: Record<string, unknown>): Generator<Record<string, unknown>> {
    if (j === keys.length) {
      yield acc;
      return;
    }
    for (const v of PLAN_OPTS[keys[j]]) yield* walk(j + 1, v === undefined ? acc : { ...acc, [keys[j]]: v });
  }
  for (const base of walk(0, {})) {
    for (const k1 of [false, true])
      for (const fromAll of [false, true]) {
        const r = Math.imul(i++ + 1, 2654435761) >>> 7;
        const a: Record<string, unknown> = { ...base, 1: NAMES[r & 1] };
        const c = CATS[(r >> 1) & 1];
        if (c) a[17] = c;
        const x = EM_CASA[(r >> 2) & 1];
        if (x) a["15x"] = x;
        const h = HORAS[(r >> 3) & 1];
        if (h) a[18] = h;
        const d = DIAS[(r >> 4) & 1];
        if (d) a[19] = d;
        const g = METAS[(r >> 5) & 3];
        if (g) a[21] = g;
        yield { a, k1, fromAll };
      }
  }
}

const REMOVAL_ORDER: AxisId[] = ["g", "n", "m", "s", "ap", "nm", "c", "x", "h", "dd"];

function minimalAxes(id: string, recs: { vals: Record<AxisId, string>; json: string }[]): AxisId[] {
  const ok = (axes: AxisId[]) => {
    const seen = new Map<string, string>();
    for (const r of recs) {
      const k = axes.map((x) => `${x}=${r.vals[x]}`).join("|");
      const prev = seen.get(k);
      if (prev !== undefined && prev !== r.json) return false;
      seen.set(k, r.json);
    }
    return true;
  };
  let axes = [...AXIS_IDS];
  if (!ok(axes)) throw new Error(`${id}: os eixos não explicam as variações do protótipo`);
  // Tenta tirar primeiro os eixos mais “largos” (meta, caminho), para ficar com o mais simples que explica.
  for (const x of REMOVAL_ORDER) {
    const t = axes.filter((y) => y !== x);
    if (ok(t)) axes = t;
  }
  return axes;
}

export function buildDaniCards(): DaniCardsFile {
  const { api } = loadPrototype();
  const recs = new Map<string, { vals: Record<AxisId, string>; json: string }[]>();
  const memo = new Map<string, string>();
  for (const { a, k1, fromAll } of allAnswerCombos()) {
    const ans = withSentinels(a);
    resetState(api, ans as Record<string, string>, k1, fromAll);
    const vals = Object.fromEntries(AXIS_IDS.map((x) => [x, AXES[x](a as DaniAnswers, k1)])) as Record<AxisId, string>;
    for (const b of api.blocks()) {
      const json = JSON.stringify(serializeCard(b));
      const mk = `${b.id}:${json}`;
      const j = memo.get(mk) ?? json;
      memo.set(mk, j);
      let l = recs.get(b.id);
      if (!l) recs.set(b.id, (l = []));
      l.push({ vals, json: j });
    }
  }
  const missing = CARD_IDS.filter((id) => !recs.has(id));
  if (missing.length) throw new Error(`cards nunca gerados: ${missing.join(", ")}`);
  const extra = [...recs.keys()].filter((id) => !(CARD_IDS as readonly string[]).includes(id));
  if (extra.length) throw new Error(`cards fora do catálogo: ${extra.join(", ")}`);

  const file: DaniCardsFile = {
    version: DANI_CARDS_VERSION,
    prototypeSha256: createHash("sha256").update(prototypeSource()).digest("hex"),
    axes: {},
    variants: {},
    fallback: {},
    images: [],
    guides: { pessoal: normGuide(api.GUIAS.pessoal), publica: normGuide(api.GUIAS.publica), duas: normGuide(api.GUIAS.duas) },
  };
  for (const id of CARD_IDS) {
    const l = recs.get(id)!;
    const axes = minimalAxes(id, l);
    const vs: Record<string, DaniCardModel> = {};
    for (const r of l) {
      const k = axes.map((x) => `${x}=${r.vals[x]}`).join("|");
      if (!vs[k]) vs[k] = JSON.parse(r.json);
    }
    file.axes[id] = axes;
    file.variants[id] = Object.fromEntries(Object.entries(vs).sort(([x], [y]) => (x < y ? -1 : x > y ? 1 : 0)));
  }
  // Reserva: a versão da tela de revisão do protótipo (o que um botão-link abre lá).
  resetState(api, withSentinels({ 1: "Ana" }) as Record<string, string>, false, false);
  for (const b of reviewBlocks(api)) {
    const json = JSON.stringify(serializeCard(b));
    const hit = Object.entries(file.variants[b.id]).find(([, m]) => JSON.stringify(m) === json);
    // Sem correspondência = a revisão usa respostas de TESTE do protótipo (ex.: categorias “Beleza, Casa”):
    // nunca mostrar isso a uma aluna. Esses cards têm eixos sempre calculáveis (sem reserva).
    if (hit) file.fallback[b.id] = hit[0];
  }
  file.images = [...Object.keys(api.IMG), ...Object.keys(api.PRINTS)];
  return file;
}

export function reviewBlocks(api: ProtoApi): ProtoCard[] {
  return Array.from(api.allBlocks());
}

/** Conteúdo do protótipo para respostas reais (oráculo dos testes). */
export function protoCard(api: ProtoApi, a: Record<string, unknown>, k1: boolean, id: string): DaniCardModel | null {
  resetState(api, a as Record<string, string>, k1, true);
  const b = api.blocks().find((x) => x.id === id);
  return b ? serializeCard(b) : null;
}

export { variantKey };
