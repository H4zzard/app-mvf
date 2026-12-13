"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { DaniIcon } from "@/components/dani/icon";
import { B18_LINK_LESSON, ESTUDIO_IA_HREF, SUPORTE_CHAT_HREF } from "@/config/jornada-dani";
import { POSTIQ } from "@/config/postiq";
import { whileBusy } from "@/lib/app-update/busy";
import { EMPTY_MARKS, renderCardHtml, type CardMarks } from "@/lib/jornada-dani/card-render";
import { effectiveHow, effectiveQhow } from "@/lib/jornada-dani/prints-visiveis";
import { backLabel, cardPosition, imageUrl, linkTarget, type DaniCardModel } from "@/lib/jornada-dani/cards";
import { buildDaniPlan, CARD_IDS, CARD_META, nextStep, phaseViews, progressPct, rowSub, shopOpen, STAGES, WELCOME_CARD_IDS, type DaniPlanCard } from "@/lib/jornada-dani/motor";
import {
  applyProgressCommand,
  applyToolCommand,
  progressDone,
  type DaniJourneyState,
  type DaniProgress,
  type DaniProgressCommand,
} from "@/lib/jornada-dani/registro";
import { checksOf, EMPTY_VIEW, tasksOf, TEXT_MAX, type ContaGuides, type DaniTools, type TextKey, type ToolAction, type ToolView } from "@/lib/jornada-dani/ferramentas";
import { faseAnswersOf, faseHtml, faseQuestions, faseResult, type FaseResult } from "@/lib/jornada-dani/fase";
import { SLOTS } from "@/lib/jornada-dani/boas-vindas";
import { changePhase, updatePlanProgress, updateTools } from "@/app/(app)/jornada/actions";
import { daniEpoch } from "@/components/jornada-dani/epoch";
import { CardScreen, type CardAction } from "./card-screen";
import { Composer, Player } from "./welcome-screen";

/**
 * Mapa do plano da Dani (spec §6; protótipo `renderMap`). Tudo vem do MOTOR (`motor.ts`) a partir das
 * respostas validadas + progresso; nada é decidido aqui.
 *
 * - `persistido`: conta real. Só chega aqui depois dos 3 vídeos e da apresentação (portão no servidor).
 *   “Cheguei a 1.000” vai ao servidor e só muda a tela com a confirmação do banco.
 * - `memoria`: prévia LOCAL do desenvolvimento (perfis 1–10). Nada é gravado; vídeos não são marcados.
 *
 * Cards (etapa 04, D187): molde único do protótipo (`renderCardHtml`), com o conteúdo dos 39 cards já
 * resolvido NO SERVIDOR para as respostas desta aluna (`cards`). “Já fiz ✓” e “Fazer depois” usam os
 * contratos de progresso da etapa 03 (conta real: só mudam com a confirmação do banco). Botões-link
 * abrem o card de destino com “Voltar {origem}” (A.12).
 *
 * Etapa 05 (D188): ferramentas, passos e checklists (Anexo A) gravados no servidor numa FILA única
 * (uma gravação por vez, na ordem dos toques): a tela mostra o toque na hora e acerta com o estado que
 * o banco devolve; recusa = volta ao último estado confirmado + aviso. Campos de texto gravam depois de
 * uma pausa na digitação, com o valor anterior conhecido (nada antigo sobrescreve o novo). “Mudei de
 * fase” recalcula pelo servidor (nunca apaga progresso). Prévia local: o mesmo redutor, só na memória.
 */
export interface DaniMapProps {
  mode: "memoria" | "persistido";
  nome: string;
  answers: Record<string, string | string[]>;
  progress: DaniProgress;
  /** V1–V3 assistidos e PRES publicada (data do servidor). */
  welcomeDone: Record<string, string>;
  /** Só na prévia local: rótulo do perfil exibido. */
  previewLabel?: string;
  /** Os 39 cards na versão desta aluna (servidor) e os que mudam se o “Cheguei a 1.000” trocar. */
  cards: Record<string, DaniCardModel>;
  cardsOther: Record<string, DaniCardModel>;
  /** Valores das ferramentas (Anexo A.1) gravados. */
  tools: DaniTools;
  /** Respostas guardadas das perguntas da tela “Mudei de fase” (Q7, Q8, Q9, Q13, Q10, Q21, Q11). */
  faseAnswers: Record<string, string>;
  /** Prévia local: todas as respostas do perfil (o servidor refaz o plano a partir delas). */
  previewAnswers?: Record<string, string | string[]>;
  /** Guias do B03 (prints do protótipo). */
  guides: ContaGuides;
  /** Título da aula (spec §12.1) → ID da aula oficial (só títulos idênticos). */
  lessonLinks: Record<string, string>;
  lessonComplements?: Record<string, { id: string; title: string; minutes: number | null }[]>;
  /** Apresentação (PRES) e objetivo (Q6) para o card PRES. */
  presentation: DaniJourneyState["presentation"];
  objetivo: string;
  /** Prévia local: abrir direto este card. */
  initialCard?: string;
}

type CardView = { kind: "card"; id: string; st: number; ret?: { label: string; prev: CardView } };
type FaseView = { kind: "fase"; draft: Record<string, string>; result: FaseResult | null; busy: boolean };
type View = { kind: "map" } | CardView | FaseView;

/** Item da fila de gravação (conta real): ferramenta (mostrada na hora) ou progresso (espera o banco). */
type QueueItem =
  | { kind: "tool"; action: ToolAction }
  | { kind: "progress"; cmd: DaniProgressCommand; done: (r: { ok: true; progress: DaniProgress; tools: DaniTools } | { ok: false; message: string }) => void };

/** Estado da tela de um card que não vai ao banco (protótipo: `how`, `chk.dia`, `chk.diag`, `chk.goalOpen`). */
interface CardUi {
  how: Record<number, boolean>;
  view: ToolView;
  /** V1–V3/PRES: marcas só desta tela (o feito vem do vídeo/publicação reais). */
  marks?: CardMarks;
}
const EMPTY_UI: CardUi = { how: {}, view: EMPTY_VIEW };
const TEXT_DEBOUNCE_MS = 700;
const SAVE_FAIL = "Não conseguimos salvar agora. Tente de novo.";

const TOAST_MS = 2200;

function Ring({ p }: { p: number }) {
  const r = 22;
  const c = 2 * Math.PI * r;
  return (
    <div className="pring" role="img" aria-label={`${p}% do plano concluído`}>
      <svg width="54" height="54" viewBox="0 0 54 54" aria-hidden>
        <circle cx="27" cy="27" r={r} fill="none" stroke="var(--surface2)" strokeWidth="6" />
        <circle cx="27" cy="27" r={r} fill="none" stroke="var(--brand)" strokeWidth="6" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - p / 100)} />
      </svg>
      <b aria-hidden>{p}%</b>
    </div>
  );
}

export function DaniMap(props: DaniMapProps) {
  const { mode, nome } = props;
  const router = useRouter();
  /** Respostas do plano (mudam só com “Mudei de fase”) e cards na versão delas. */
  const [answers, setAnswers] = useState(props.answers);
  const [faseAnswers, setFaseAnswers] = useState(props.faseAnswers);
  const [previewAnswers, setPreviewAnswers] = useState(props.previewAnswers);
  const [cardSet, setCardSet] = useState({ cards: props.cards, other: props.cardsOther, k1: !!props.progress.k1At });
  /** Último estado confirmado (banco na conta real; memória na prévia) + toques ainda na fila. */
  const [confirmed, setConfirmed] = useState({ progress: props.progress, tools: props.tools });
  const [queued, setQueued] = useState<ToolAction[]>([]);
  /** Campos de texto em edição (antes de gravar). */
  const [drafts, setDrafts] = useState<Partial<Record<TextKey, string>>>({});
  const draftsRef = useRef(drafts);
  const [open, setOpen] = useState<Record<number, boolean>>({});
  const [view, setView] = useState<View>(() => initialView(props.initialCard, props.answers, props.progress));
  const [ui, setUi] = useState<Record<string, CardUi>>({});
  const [rules, setRules] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [dirty, setDirty] = useState(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const textTimers = useRef<Partial<Record<TextKey, ReturnType<typeof setTimeout>>>>({});
  const queue = useRef<QueueItem[]>([]);
  const pumping = useRef(false);
  const mapScroll = useRef(0);

  // Limites de cada card (passos/checklist) para validar a ação também na tela (o servidor revalida).
  const limits = useCallback(
    (card: string) => {
      const c = cardSet.cards[card] ?? cardSet.other[card];
      return c ? { steps: c.steps.length, check: c.check.length } : null;
    },
    [cardSet],
  );

  /** O que a tela mostra: confirmado + toques na fila (mesmo redutor do servidor). */
  const shown = useMemo(() => {
    let st = confirmed;
    for (const a of queued) {
      const r = applyToolCommand(st.tools, st.progress, a, { answers, now: new Date(0).toISOString(), limits });
      if (r.ok) st = { tools: r.tools, progress: r.progress };
    }
    return st;
  }, [confirmed, queued, answers, limits]);
  const { progress, tools } = shown;
  const toolsView = useMemo<DaniTools>(() => {
    const keys = Object.keys(drafts) as TextKey[];
    if (!keys.length) return tools;
    const chk = { ...tools.chk };
    for (const k of keys) {
      const v = drafts[k];
      if (v === undefined) continue;
      if (v === "") delete chk[k];
      else chk[k] = v;
    }
    return { ...tools, chk };
  }, [tools, drafts]);

  const k1 = !!progress.k1At;
  const shop = shopOpen(answers, k1);
  const list = useMemo(() => buildDaniPlan(answers, k1), [answers, k1]);
  const done = useMemo(() => ({ ...progressDone(progress), ...props.welcomeDone }), [progress, props.welcomeDone]);
  const mp = { done, later: progress.later };
  const n = nextStep(list, mp, shop);
  const p = progressPct(list, mp);
  const phases = phaseViews(list, mp, n);
  const cards = useMemo(() => (k1 === cardSet.k1 ? cardSet.cards : { ...cardSet.cards, ...cardSet.other }), [k1, cardSet]);

  useEffect(
    () => () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
      for (const t of Object.values(textTimers.current)) if (t) clearTimeout(t);
    },
    [],
  );

  // Volta de uma aula (`/jornada/plano#<card>`): reabre o card de onde ela saiu.
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (!(CARD_IDS as readonly string[]).includes(id)) return;
    history.replaceState(null, "", window.location.pathname + window.location.search);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- só no retorno de uma aula (hash lido no navegador)
    setView(initialView(id, props.answers, props.progress));
  }, [props.answers, props.progress]);

  const say = useCallback((m: string) => {
    setToast(m);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), TOAST_MS);
  }, []);

  // Mapa ↔ card: o protótipo zera a rolagem ao trocar de tela e mantém a do mapa ao voltar.
  const viewKey = view.kind === "card" ? `${view.st}${view.id}` : view.kind === "fase" ? `fase${view.result ? "-r" : ""}` : "map";
  useLayoutEffect(() => {
    if (viewKey === "map") window.scrollTo({ top: mapScroll.current });
    else window.scrollTo({ top: 0 });
  }, [viewKey]);

  const openCard = (b: Pick<DaniPlanCard, "id" | "st">) => {
    mapScroll.current = window.scrollY;
    setView({ kind: "card", id: b.id, st: b.st });
  };

  /** Fila única da conta real: uma gravação por vez, na ordem dos toques. */
  const pump = useCallback(async () => {
    if (pumping.current) return;
    pumping.current = true;
    while (queue.current.length) {
      const item = queue.current[0];
      if (item.kind === "tool") {
        const r = await whileBusy("jornada-ferramentas", () => updateTools(item.action, daniEpoch())).catch(() => null);
        queue.current.shift();
        if (r && r.ok) {
          setConfirmed({ progress: r.state.progress, tools: r.state.tools });
          setQueued((q) => q.slice(1));
        } else {
          // Recusa: descarta os toques ainda na fila (podem depender deste) e mostra o estado do banco.
          const rest = queue.current;
          queue.current = rest.filter((x) => x.kind === "progress");
          setQueued([]);
          draftsRef.current = {};
          setDrafts({});
          if (r && !r.ok && r.state) setConfirmed({ progress: r.state.progress, tools: r.state.tools });
          say(r && !r.ok ? r.message : SAVE_FAIL);
        }
      } else {
        const r = await whileBusy("jornada-plano", () => updatePlanProgress(item.cmd, daniEpoch())).catch(() => null);
        queue.current.shift();
        if (r && r.ok) {
          setConfirmed({ progress: r.state.progress, tools: r.state.tools });
          item.done({ ok: true, progress: r.state.progress, tools: r.state.tools });
        } else item.done({ ok: false, message: r && !r.ok ? r.message : SAVE_FAIL });
      }
    }
    pumping.current = false;
  }, [say]);

  /** Ferramenta: prévia = só memória; conta real = mostra na hora e grava pela fila. */
  const dispatch = useCallback(
    (action: ToolAction) => {
      const local = applyToolCommand(shown.tools, shown.progress, action, { answers, now: new Date().toISOString(), limits });
      if (!local.ok) return;
      if (local.toast) say(local.toast);
      if (mode === "memoria") {
        setConfirmed({ progress: local.progress, tools: local.tools });
        setDirty(true);
        return;
      }
      queue.current.push({ kind: "tool", action });
      setQueued((q) => [...q, action]);
      void pump();
    },
    [shown, answers, limits, mode, say, pump],
  );

  /** Progresso (Já fiz, Fazer depois, Cheguei a 1.000): espera a confirmação do banco. */
  const saveProgress = useCallback(
    (cmd: DaniProgressCommand): Promise<{ ok: true; progress: DaniProgress } | { ok: false; message: string }> => {
      if (mode === "memoria") {
        const r = applyProgressCommand(shown.progress, cmd, { answers, now: new Date().toISOString() });
        if (!r.ok) return Promise.resolve({ ok: false, message: "Não foi possível marcar este card." });
        setConfirmed((c) => ({ ...c, progress: r.progress }));
        setDirty(true);
        return Promise.resolve({ ok: true, progress: r.progress });
      }
      return new Promise((resolve) => {
        queue.current.push({ kind: "progress", cmd, done: (r) => resolve(r.ok ? { ok: true, progress: r.progress } : r) });
        void pump();
      });
    },
    [mode, shown.progress, answers, pump],
  );

  /** Último estado visto pela tela (os temporizadores dos campos de texto leem daqui). */
  const latest = useRef({ shown, dispatch });
  useEffect(() => {
    latest.current = { shown, dispatch };
  });
  const setDraftsNow = (d: Partial<Record<TextKey, string>>) => {
    draftsRef.current = d;
    setDrafts(d);
  };

  /** Grava o texto com o valor anterior conhecido (fila + confirmado no momento do envio). */
  const commitText = (k: TextKey, value: string) => {
    const cur = latest.current.shown.tools.chk[k];
    const prev = typeof cur === "string" ? cur : "";
    if (prev !== value) latest.current.dispatch({ a: "texto", k, prev, value });
    if (draftsRef.current[k] === value) {
      const rest = { ...draftsRef.current };
      delete rest[k];
      setDraftsNow(rest);
    }
  };

  /** Campo de texto: mostra na hora; grava depois de uma pausa na digitação. */
  const onText = (k: TextKey, raw: string) => {
    const value = raw.slice(0, TEXT_MAX[k]);
    setDraftsNow({ ...draftsRef.current, [k]: value });
    const t = textTimers.current[k];
    if (t) clearTimeout(t);
    textTimers.current[k] = setTimeout(() => {
      textTimers.current[k] = undefined;
      const v = draftsRef.current[k];
      if (v !== undefined) commitText(k, v);
    }, TEXT_DEBOUNCE_MS);
  };

  const chegueiMil = async () => {
    if (pending) return;
    setPending(true);
    const r = await saveProgress({ type: "cheguei-1000" });
    setPending(false);
    if (!r.ok) {
      say(r.message);
      return;
    }
    setOpen({});
    say("🎉 Vitrine liberada no seu plano");
  };

  const openFase = () => {
    mapScroll.current = window.scrollY;
    setView({ kind: "fase", draft: { ...faseAnswers }, result: null, busy: false });
  };

  /** “Recalcular meu plano”: o servidor refaz o plano (motor) e devolve os cards das novas respostas. */
  const recalcular = async (v: FaseView) => {
    if (v.busy) return;
    const changes: Record<string, string> = {};
    for (const q of faseQuestions(v.draft)) if (typeof v.draft[q.id] === "string") changes[q.id] = v.draft[q.id];
    setView({ ...v, busy: true });
    const r = await whileBusy("jornada-plano", () => changePhase(changes, mode === "memoria" ? { answers: previewAnswers, k1 } : undefined, daniEpoch())).catch(() => null);
    if (!r || !r.ok) {
      setView({ ...v, busy: false });
      say(r && !r.ok ? r.message : SAVE_FAIL);
      return;
    }
    const before = list;
    const after = buildDaniPlan(r.answers, k1);
    setAnswers(r.answers);
    setFaseAnswers(faseAnswersOf(r.full));
    if (mode === "memoria") {
      setPreviewAnswers(r.full);
      setDirty(true);
    }
    if (r.state) setConfirmed({ progress: r.state.progress, tools: r.state.tools });
    setCardSet({ cards: r.cards, other: r.cardsOther, k1 });
    setOpen({});
    setView({ kind: "fase", draft: v.draft, result: faseResult(before, after), busy: false });
  };

  const busyAny = queued.length > 0 || Object.keys(drafts).length > 0;

  let body: React.ReactNode;
  if (view.kind === "card") {
    body = (
      <CardView
        key={`${view.st}${view.id}`}
        view={view}
        nome={nome}
        answers={answers}
        k1={k1}
        list={list}
        cards={cards}
        done={done}
        progress={progress}
        tools={toolsView}
        guides={props.guides}
        shop={shop}
        ui={ui[view.id] ?? EMPTY_UI}
        rules={rules}
        pending={pending}
        lessonLinks={props.lessonLinks}
        lessonComplements={props.lessonComplements}
        presentation={props.presentation}
        objetivo={props.objetivo}
        onUi={(u) => setUi((x) => ({ ...x, [view.id]: u }))}
        onRules={() => setRules((r) => !r)}
        onView={setView}
        onTool={dispatch}
        onText={onText}
        onSave={saveProgress}
        onPending={setPending}
        onToast={say}
        onNavigate={(href) => router.push(href)}
      />
    );
  } else if (view.kind === "fase") {
    const v = view;
    body = (
      <CardScreen
        html={{ before: faseHtml(v.result ? {} : v.draft, v.result), extra: "", after: "" }}
        onAction={(a) => {
          if (a.act === "fasepick") {
            if (v.busy || v.result) return;
            setView({ ...v, draft: { ...v.draft, [a.q]: a.v } });
          } else if (a.act === "fasesave") void recalcular(v);
          // “Cancelar” descarta o que foi tocado (ver divergência “fase-cancelar”); “Ver meu plano” volta ao mapa.
          else if (a.act === "fasevolta" && !v.busy) setView({ kind: "map" });
        }}
      />
    );
  } else {
    body = (
      <>
        <div className="head">
          <div>
            <div className="eyebrow">Meu plano</div>
            <h1>{nome ? `${nome}, esse é o seu plano` : "Esse é o seu plano"}</h1>
          </div>
          <Ring p={p} />
        </div>
        <div className="why" style={{ margin: "0 0 14px" }}>
          <DaniIcon name="heart" size={20} />
          <div className="small">Porque foi feito personalizado, levando em consideração exatamente em qual momento você está.</div>
        </div>
        {n ? (
          <div className="now">
            <div className="eyebrow">Sua próxima etapa</div>
            <h2>{n.t}</h2>
            <div className="meta">
              <span>
                {STAGES[n.st]} · {n.min} min
              </span>
            </div>
            <button type="button" className="btn light" onClick={() => openCard(n)}>
              Começar agora <DaniIcon name="chev" size={18} />
            </button>
          </div>
        ) : (
          <div className="now">
            <h2>Você concluiu o plano 🎉</h2>
          </div>
        )}
        {/* Protótipo: borda em `var(--accent, …)` com uma cor que não existe no design-escuro.css (D184) → token da marca. Pendência registrada para a Dani. */}
        <div className="goal" style={{ borderColor: "var(--brand)" }}>
          <b>📅 Revisão de métricas da semana</b>
          <div className="small muted">{done.B36 ? "Feita. Na semana que vem, faça de novo e compare com esta." : "Uma vez por semana, compare com a semana anterior e saia com o que testar."}</div>
          <button type="button" className="btn" style={{ marginTop: 10 }} onClick={() => openCard({ id: "B36", st: 7 })}>
            {done.B36 ? "Rever minha revisão" : "Fazer minha revisão"}
          </button>
        </div>
        <div className="goal">
          <b>🔄 Mudou alguma coisa para você?</b>
          <div className="small muted">
            Toque em “Mudei de fase” para recalcular o seu plano e personalizar para o momento em que você está. O que você já fez continua marcado.
          </div>
          <button type="button" className="btn ghost" style={{ marginTop: 10 }} onClick={openFase}>
            Mudei de fase
          </button>
        </div>
        {!shop ? (
          <div className="goal">
            <b>Meta da semana</b>
            <div className="small muted">Aquecimento, live de crescimento e b-roll todos os dias até chegar a 1.000 seguidores.</div>
            <button type="button" className="btn" style={{ marginTop: 10 }} onClick={() => openCard({ id: "B37", st: 2 })}>
              Marcar o que fiz hoje
            </button>
            <button type="button" className="btn ghost" style={{ marginTop: 10 }} onClick={chegueiMil} disabled={pending} aria-busy={pending || undefined}>
              🎉 Cheguei a 1.000 seguidores
            </button>
          </div>
        ) : null}
        <div className="trail">
          {phases.map((f) => {
            const isOpen = open[f.index] ?? f.current;
            return (
              <section key={f.index} className={`phase ${f.current ? "current" : ""} ${f.complete ? "done" : ""}`}>
                <button type="button" className="ph-head" aria-expanded={isOpen} onClick={() => setOpen((o) => ({ ...o, [f.index]: !isOpen }))}>
                  <span className="badge">{f.complete ? <DaniIcon name="check" size={20} /> : f.index}</span>
                  <span className="t">
                    <b>{f.name}</b>
                    <span>
                      {f.done} de {f.cards.length} etapas
                    </span>
                  </span>
                  <span style={{ transform: `rotate(${isOpen ? 90 : 0}deg)`, color: "var(--muted)" }}>
                    <DaniIcon name="chev" size={20} />
                  </span>
                </button>
                {isOpen ? (
                  <div className="steps">
                    {f.cards.map((b) => {
                      const isD = !!done[b.id];
                      const isC = !!n && n.st === b.st && n.id === b.id;
                      return (
                        <button key={b.st + b.id} type="button" className={`step ${isD ? "done" : isC ? "cur" : "locked"}`} onClick={() => openCard(b)}>
                          <span className="dot">{isD ? <DaniIcon name="check" size={18} /> : <DaniIcon name="play" size={14} />}</span>
                          <span className="txt">
                            <b>{b.t}</b>
                            <span>{rowSub(b, mp)}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : null}
              </section>
            );
          })}
        </div>
      </>
    );
  }

  return (
    // No protótipo o card rola ACIMA do menu de abas; aqui a página rola atrás do menu fixo (< 1024 px),
    // então o rodapé “Fazer depois / Já fiz” (.dock, sticky) para logo acima dele (altura do menu: 76 px).
    // `a.lnk` sublinhado: no protótipo vem do padrão do navegador (o reset do Tailwind tira).
    // `.mm` (B41): o protótipo tem largura fixa (~366 px); em telas de 375 px a palavra “Desenvolvimento”
    // não cabe na coluna e empurrava a página para o lado → a coluna pode encolher e a palavra hifeniza.
    <div
      className="dani mx-auto w-full max-w-[400px] pb-6 [&_.dock]:bottom-[calc(76px+env(safe-area-inset-bottom))] lg:[&_.dock]:bottom-0 [&_a.lnk]:underline [&_.mm>div]:min-w-0 [&_.mm_b]:[hyphens:auto] [&_.mm_b]:[overflow-wrap:anywhere]"
      data-mvf-unsaved={busyAny || (mode === "memoria" && dirty) ? "" : undefined}
      aria-busy={view.kind === "fase" && view.busy ? true : undefined}
    >
      {props.previewLabel ? (
        <p className="small muted" role="note" style={{ margin: "4px 0 6px" }}>
          {props.previewLabel}
        </p>
      ) : null}
      {body}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 mx-auto h-0 max-w-[400px]">
        <div className={`toast ${toast ? "show" : ""}`} role="status">
          {toast}
        </div>
      </div>
    </div>
  );
}

/** Ordem da tela de revisão do protótipo (`allBlocks`): fase e número do card. Usada só para card fora do plano. */
const catalogOrder = (id: string) => (id === "PRES" ? 3.5 : id[0] === "V" ? Number(id[1]) : 10 + Number(id.slice(1)));
const CATALOG: { id: string; st: number }[] = [...CARD_IDS]
  .map((id) => ({ id, st: CARD_META[id].phase }))
  .sort((x, y) => x.st - y.st || catalogOrder(x.id) - catalogOrder(y.id));

/** Prévia local `?card=`: abre o card (com a fase do plano, se estiver nele). */
function initialView(id: string | undefined, answers: Record<string, string | string[]>, progress: DaniProgress): View {
  if (!id || !(CARD_IDS as readonly string[]).includes(id)) return { kind: "map" };
  const b = buildDaniPlan(answers, !!progress.k1At).find((x) => x.id === id);
  return { kind: "card", id, st: b?.st ?? CARD_META[id as (typeof CARD_IDS)[number]].phase };
}

interface CardViewProps {
  view: CardView;
  nome: string;
  answers: Record<string, string | string[]>;
  k1: boolean;
  list: DaniPlanCard[];
  cards: Record<string, DaniCardModel>;
  done: Record<string, string>;
  progress: DaniProgress;
  tools: DaniTools;
  guides: ContaGuides;
  shop: boolean;
  ui: CardUi;
  rules: boolean;
  pending: boolean;
  lessonLinks: Record<string, string>;
  lessonComplements?: Record<string, { id: string; title: string; minutes: number | null }[]>;
  presentation: DaniJourneyState["presentation"];
  objetivo: string;
  onUi: (u: CardUi) => void;
  onRules: () => void;
  onView: (v: View) => void;
  onTool: (a: ToolAction) => void;
  onText: (k: TextKey, value: string) => void;
  onSave: (cmd: DaniProgressCommand) => Promise<{ ok: true; progress: DaniProgress } | { ok: false; message: string }>;
  onPending: (b: boolean) => void;
  onToast: (m: string) => void;
  onNavigate: (href: string) => void;
}

/** Card da etapa (spec §7; protótipo `renderCard` + ações do `click`/`input`, inclusive as ferramentas do Anexo A). */
function CardView(p: CardViewProps) {
  const { view, list, cards, done, tools, ui } = p;
  const card = cards[view.id];
  const inPlan = list.some((x) => x.id === view.id && x.st === view.st);
  const ctxList = inPlan ? list : CATALOG.map((x) => ({ ...x, t: cards[x.id]?.t ?? "" }));
  const pos = cardPosition(ctxList, view.id, view.st, done);
  const isWelcome = (WELCOME_CARD_IDS as readonly string[]).includes(view.id);
  const isDone = !!done[view.id];
  // Passos e checklist: gravados por aluna (A.1). V1–V3/PRES: o checklist não substitui o término real do
  // vídeo nem a publicação (nunca autodeclarado); marcas só desta tela.
  // D195: prints visíveis na atividade — passo com prints e não feito começa aberto (só o estado inicial muda).
  const taskMarks = isWelcome ? (ui.marks ?? EMPTY_MARKS).task : tasksOf(tools, view.id);
  const how = effectiveHow(card?.steps ?? [], ui.how, taskMarks);
  const marks: CardMarks = isWelcome
    ? { ...(ui.marks ?? EMPTY_MARKS), how, ...(isDone ? {} : { chk: [] }) }
    : { task: taskMarks, how, chk: checksOf(tools, view.id) };
  const toolView = { ...ui.view, qhow: effectiveQhow(ui.view.qhow) };
  if (!card) return null;
  const html = renderCardHtml(card, {
    st: view.st,
    stageName: STAGES[view.st],
    pos: pos.pos,
    count: pos.count,
    backLabel: view.ret?.label ?? "Mapa",
    shop: p.shop,
    done: isDone,
    marks,
    rules: p.rules,
    nextTitle: pos.next?.t ?? null,
    img: imageUrl,
    tools: { tools, view: toolView, answers: p.answers, k1: p.k1, guides: p.guides },
    app: {
      lessonHref: (title) => (p.lessonLinks[title] ? `/aulas/${p.lessonLinks[title]}?voltar=${encodeURIComponent(`/jornada/plano#${view.id}`)}` : null),
      complements: (cardId) =>
        (p.lessonComplements?.[cardId] ?? []).map((c) => ({ title: c.title, minutes: c.minutes, href: `/aulas/${c.id}?voltar=${encodeURIComponent(`/jornada/plano#${view.id}`)}` })),
      supportHref: SUPORTE_CHAT_HREF,
      postiqUrl: POSTIQ.url,
    },
  });
  const welcomeHtml = isWelcome && !isDone ? lockChecklist(html) : html;

  /** `advance()` do protótipo: volta à origem; senão o próximo não feito do plano; senão o mapa. */
  const advance = (doneNow: Record<string, unknown>) => {
    if (view.ret) {
      p.onView(view.ret.prev);
      return;
    }
    const i = list.findIndex((x) => x.id === view.id && x.st === view.st);
    const n = list.slice(i + 1).find((x) => !doneNow[x.id]) ?? nextStep(list, { done: doneNow, later: p.progress.later }, p.shop);
    p.onView(n ? { kind: "card", id: n.id, st: n.st } : { kind: "map" });
  };

  const save = async (type: "concluir" | "fazer-depois") => {
    // Card fora do plano (aberto por botão-link) ou de boas-vindas: nada a gravar (contrato da etapa 03).
    if (!inPlan || isWelcome) return { ok: true as const, progress: null };
    p.onPending(true);
    const r = await p.onSave({ type, card: view.id as (typeof CARD_IDS)[number] });
    p.onPending(false);
    return r;
  };

  const setView = (v: Partial<ToolView>) => p.onUi({ ...ui, view: { ...ui.view, ...v } });
  const chk = tools.chk;
  const id = view.id;

  const onAction = async (a: CardAction) => {
    switch (a.act) {
      case "back":
        p.onView(view.ret ? view.ret.prev : { kind: "map" });
        return;
      case "task": {
        if (isWelcome) {
          const m = ui.marks ?? EMPTY_MARKS;
          p.onUi({ ...ui, marks: { ...m, task: { ...m.task, [a.i]: !m.task[a.i] } } });
          return;
        }
        const on = !marks.task[a.i];
        // Protótipo: marcar o passo fecha o passo a passo dele (D195: fechado explícito, já que o padrão é aberto).
        if (on && how[a.i]) p.onUi({ ...ui, how: { ...ui.how, [a.i]: false } });
        p.onTool({ a: "task", card: id, i: a.i, on });
        return;
      }
      case "how":
        p.onUi({ ...ui, how: { ...ui.how, [a.i]: !how[a.i] } });
        return;
      case "chk": {
        if (isWelcome) {
          if (!isDone) return;
          const m = ui.marks ?? EMPTY_MARKS;
          const c = [...m.chk];
          c[a.i] = !c[a.i];
          p.onUi({ ...ui, marks: { ...m, chk: c } });
          return;
        }
        p.onTool({ a: "chk", card: id, i: a.i, on: !marks.chk[a.i] });
        return;
      }
      case "rules":
        p.onRules();
        return;
      /* ---- ferramentas do Anexo A ---- */
      case "sn":
        p.onTool({ a: "sn", i: a.i, v: a.v });
        return;
      case "qhow":
        setView({ qhow: { ...ui.view.qhow, [a.i]: !toolView.qhow[a.i] } });
        return;
      case "yn":
        p.onTool({ a: "yn", k: a.k, v: a.v });
        return;
      case "at":
        p.onTool({ a: "at", i: a.i });
        return;
      case "bio":
        p.onTool({ a: "bio", i: a.i });
        return;
      case "mult":
        p.onTool({ a: "mult", i: a.i });
        return;
      case "goalopen":
        setView({ goalOpen: !ui.view.goalOpen });
        return;
      case "goalpick":
        setView({ goalOpen: false });
        p.onTool({ a: "goal", i: a.i });
        return;
      case "week":
        p.onTool({ a: "week", i: a.i, on: !chk[`w${a.i}`] });
        return;
      case "gdia":
        setView({ dia: a.i });
        return;
      case "gac":
        p.onTool({ a: "gac", d: ui.view.dia, i: a.i, on: !chk[`g${ui.view.dia}-${a.i}`] });
        return;
      case "sk":
        p.onTool({ a: "sk", i: a.i, on: !chk[`sk${a.i}`] });
        return;
      case "diag":
        setView({ diag: a.i });
        return;
      case "input":
        p.onText(a.k, a.value);
        return;
      /* ---- navegação ---- */
      case "criar": {
        const to = linkTarget(a.id, p.answers);
        if (!cards[to]) return;
        const b = list.find((x) => x.id === to);
        p.onView({ kind: "card", id: to, st: b?.st ?? CARD_META[to as (typeof CARD_IDS)[number]].phase, ret: { label: backLabel(view.id, to), prev: view } });
        return;
      }
      case "open": {
        if (!a.id || !cards[a.id]) return;
        const b = list.find((x) => x.id === a.id);
        p.onView({ kind: "card", id: a.id, st: b?.st ?? CARD_META[a.id as (typeof CARD_IDS)[number]].phase, ret: view.ret });
        return;
      }
      case "lesson-b18": {
        const lid = p.lessonLinks[B18_LINK_LESSON];
        if (lid) p.onNavigate(`/aulas/${lid}?voltar=${encodeURIComponent(`/jornada/plano#${view.id}`)}`);
        return;
      }
      case "estudio":
        p.onNavigate(ESTUDIO_IA_HREF);
        return;
      case "navigate":
        p.onNavigate(a.href);
        return;
      case "copy":
        try {
          await navigator.clipboard.writeText(a.text);
          p.onToast("Copiado");
        } catch {
          p.onToast("Selecione o texto e copie");
        }
        return;
      case "finish": {
        if (p.pending) return;
        if (isDone) {
          advance(done);
          return;
        }
        const r = await save("concluir");
        if (!r.ok) {
          p.onToast(r.message);
          return;
        }
        if (r.progress) {
          p.onToast("Etapa concluída 🎉");
          advance({ ...done, ...progressDone(r.progress) });
        } else advance(done);
        return;
      }
      case "later": {
        if (p.pending) return;
        const r = await save("fazer-depois");
        if (!r.ok) {
          p.onToast(r.message);
          return;
        }
        if (r.progress) p.onToast("Guardado para depois");
        advance(done);
        return;
      }
      default:
        return;
    }
  };

  let welcomeExtra: React.ReactNode;
  if (isWelcome) {
    const i = SLOTS.indexOf(view.id as (typeof SLOTS)[number]);
    welcomeExtra =
      view.id === "PRES" ? (
        <Composer nome={p.nome} objetivo={p.objetivo} presentation={p.presentation} draft={null} onDraft={() => undefined} />
      ) : (
        // Rever o vídeo daqui nunca marca nada (o “assistido” é das boas-vindas, pelo término real).
        <Player i={i} seen={isDone} onEnded={() => undefined} onVideoState={() => undefined} onToast={p.onToast} />
      );
  }
  return <CardScreen html={welcomeHtml} welcomeExtra={welcomeExtra} onAction={onAction} />;
}

/** V1–V3/PRES ainda não feitos (só na prévia local): checklist desabilitado — não é autodeclaração. */
function lockChecklist(h: ReturnType<typeof renderCardHtml>) {
  return { ...h, after: h.after.replace(/<button class="chk ([^"]*)" data-act="chk"/g, '<button class="chk $1" data-act="chk" disabled aria-disabled="true"') };
}
