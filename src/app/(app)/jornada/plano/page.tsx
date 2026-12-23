import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import PageLoading from "@/app/(app)/loading";
import { DaniMap } from "@/components/jornada-dani/map-screen";
import { TestModeNote } from "@/components/jornada-dani/test-mode-note";
import { DaniEpoch } from "@/components/jornada-dani/epoch";
import { cardAxes, cardsFor, cardsOtherK1, contaGuides, lessonComplements, lessonLinks } from "@/lib/jornada-dani/cards-data";
import { faseAnswersOf } from "@/lib/jornada-dani/fase";
import { EMPTY_TOOLS } from "@/lib/jornada-dani/ferramentas";
import { variantKey } from "@/lib/jornada-dani/cards";
import { buildDaniPlan, CARD_IDS, CARD_META, WELCOME_CARD_IDS } from "@/lib/jornada-dani/motor";
import { PERFIS, profileAnswers, Q11_OPTIONS } from "@/lib/jornada-dani/perfis";
import { nameOf, type DaniAnswers } from "@/lib/jornada-dani/quiz";
import { EMPTY_JOURNEY, effectiveDone, EMPTY_PROGRESS, hasPrivacyAck, welcomeDone, type DaniProgress } from "@/lib/jornada-dani/registro";
import { DANI_PRIVACY_NOTICE } from "@/config/jornada-dani";
import { getDaniContext } from "@/lib/jornada-dani/server";
import { effectiveCardOverlayForViewer, effectiveCatalogForViewer } from "@/lib/gestao-conteudo/published";

export const metadata: Metadata = { title: "Meu Plano" };

/**
 * Mapa do plano da Dani (etapa 03, D186). Portão NO SERVIDOR (`getDaniContext`):
 * - conta real (`persistido`): só com o plano gerado E as boas-vindas concluídas (3 vídeos assistidos e
 *   apresentação publicada); senão volta para `/jornada`. Não há como pular vídeo ou apresentação;
 * - `memoria` (só desenvolvimento local): PRÉVIA dos 10 perfis (`?perfil=1..10&q11=sim|nao`, opcionais
 *   `q2=nao`, `q15=sim`, `k1=1`, `feitos=B04,B05`, `depois=B06`, `card=B13` para abrir um card) e índice
 *   dos 39 cards com todas as variações. Ferramentas, “Mudei de fase”, “Mudar minha meta” e “Cheguei a
 *   1.000” funcionam com o MESMO redutor da conta real, só na memória da tela. Nada é gravado, vídeos e
 *   apresentação NUNCA são marcados e nada disso existe na conta real;
 * - qualquer outro caso: 404.
 */
export default function PlanoDaniPage({ searchParams }: PageProps<"/jornada/plano">) {
  return (
    <Suspense fallback={<PageLoading />}>
      <Gate searchParams={searchParams} />
    </Suspense>
  );
}

const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);
/** Prévia: só IDs de card do plano (V1–V3/PRES ficam de fora: dependem do vídeo/publicação reais). */
const ids = (v: string | undefined) =>
  (v ?? "")
    .split(",")
    .map((x) => x.trim().toUpperCase())
    .filter((x) => (CARD_IDS as readonly string[]).includes(x) && !(WELCOME_CARD_IDS as readonly string[]).includes(x));

async function Gate({ searchParams }: { searchParams: PageProps<"/jornada/plano">["searchParams"] }) {
  const ctx = await getDaniContext();
  if (!ctx) notFound();

  if (ctx.mode === "persistido") {
    const s = ctx.state;
    if (s.generation.status !== "concluida" || !s.planInput || !welcomeDone(s, ctx.skip) || !hasPrivacyAck(s, DANI_PRIVACY_NOTICE.version)) redirect("/jornada");
    const done = effectiveDone(s, ctx.skip);
    const welcome = Object.fromEntries(WELCOME_CARD_IDS.filter((id) => done[id]).map((id) => [id, done[id]]));
    const a = s.planInput.answers;
    const k1 = !!s.progress.k1At;
    // Catálogo e associações EFETIVOS (base + publicado na Gestão, D192/D193).
    const [catalogFile, cardOverlay] = await Promise.all([effectiveCatalogForViewer(), effectiveCardOverlayForViewer()]);
    return (
      <>
      <DaniEpoch value={s.resets} />
      {ctx.test ? <TestModeNote /> : null}
      <DaniMap
        mode="persistido"
        nome={nameOf(a)}
        answers={a}
        progress={s.progress}
        welcomeDone={welcome}
        cards={cardsFor(a, k1, cardOverlay)}
        cardsOther={cardsOtherK1(a, k1, cardOverlay)}
        tools={s.tools}
        faseAnswers={faseAnswersOf(s.answers)}
        guides={contaGuides()}
        lessonLinks={lessonLinks(catalogFile)}
        lessonComplements={lessonComplements(catalogFile, cardOverlay)}
        presentation={s.presentation}
        objetivo={objetivoOf(s.answers)}
      />
      </>
    );
  }

  // Memória do desenvolvimento: prévia dos 10 perfis.
  const sp = await searchParams;
  const n = Number(one(sp.perfil));
  const perfil = PERFIS.find((p) => p.n === n);
  if (!perfil) return <PreviewIndex />;
  const q11 = one(sp.q11) === "nao" ? Q11_OPTIONS[1] : Q11_OPTIONS[0];
  const extra: Record<string, string> = {};
  if (one(sp.q2) === "nao") extra[2] = "Não";
  if (one(sp.q15) === "sim") Object.assign(extra, { 15: "Sim", "15x": "Exemplo" });
  const answers = { ...profileAnswers(perfil.n, q11, extra) } as Record<string, string | string[]>;
  const stamp = "1970-01-01T00:00:00.000Z";
  const progress: DaniProgress = {
    ...EMPTY_PROGRESS,
    k1At: one(sp.k1) === "1" ? stamp : null,
    done: Object.fromEntries(ids(one(sp.feitos)).map((id) => [id, stamp])),
    later: Object.fromEntries(ids(one(sp.depois)).map((id) => [id, stamp])),
  };
  if (progress.k1At) progress.done.B07 = stamp;
  const label = `Prévia local (desenvolvimento) · perfil ${perfil.n}: ${perfil.nome} · ${q11}${extra[2] ? " · fora do Brasil" : ""}${extra[15] ? " · produtos em casa" : ""}${progress.k1At ? " · cheguei a 1.000" : ""}`;
  const card = one(sp.card)?.toUpperCase();
  return (
    <DaniMap
      key={JSON.stringify(sp)}
      mode="memoria"
      nome={nameOf(answers)}
      answers={answers}
      progress={progress}
      welcomeDone={{}}
      previewLabel={label}
      cards={cardsFor(answers, !!progress.k1At)}
      cardsOther={cardsOtherK1(answers, !!progress.k1At)}
      tools={EMPTY_TOOLS}
      faseAnswers={faseAnswersOf(answers)}
      previewAnswers={answers}
      guides={contaGuides()}
      lessonLinks={lessonLinks()}
      lessonComplements={lessonComplements()}
      presentation={EMPTY_JOURNEY.presentation}
      objetivo=""
      initialCard={card && (CARD_IDS as readonly string[]).includes(card) ? card : undefined}
    />
  );
}

const objetivoOf = (a: DaniAnswers) => (typeof a[6] === "string" ? a[6] : "");

/** Prévia: cada versão de cada card (eixos do catálogo) com um perfil em que ela aparece. */
function previewCardLinks() {
  const configs: { href: string; label: string; a: DaniAnswers; k1: boolean }[] = [];
  for (const k1 of [false, true])
    for (const ex of [{}, { q2: "nao" }, { q15: "sim" }] as Record<string, string>[])
      for (const p of PERFIS)
        for (const [qi, q11] of Q11_OPTIONS.entries()) {
          const extra: Record<string, string> = {};
          if (ex.q2) extra[2] = "Não";
          if (ex.q15) Object.assign(extra, { 15: "Sim", "15x": "Exemplo" });
          const qs = new URLSearchParams({ perfil: String(p.n), q11: qi ? "nao" : "sim", ...ex, ...(k1 ? { k1: "1" } : {}) });
          const label = `perfil ${p.n} · ${qi ? "não quer aparecer" : "quer aparecer"}${ex.q2 ? " · fora do Brasil" : ""}${ex.q15 ? " · produtos em casa" : ""}${k1 ? " · cheguei a 1.000" : ""}`;
          configs.push({ href: `/jornada/plano?${qs}`, label, a: profileAnswers(p.n, q11, extra), k1 });
        }
  return CARD_IDS.map((id) => {
    const seen = new Set<string>();
    const links: { href: string; label: string }[] = [];
    for (const c of configs) {
      if (!buildDaniPlan(c.a, c.k1).some((b) => b.id === id)) continue;
      const key = variantKey(cardAxes(id), c.a, c.k1);
      if (seen.has(key)) continue;
      seen.add(key);
      links.push({ href: `${c.href}&card=${id}`, label: c.label });
    }
    return { id, links };
  });
}

/** Índice da prévia (só desenvolvimento): os 10 perfis × as duas respostas da Q11. */
function PreviewIndex() {
  return (
    <div className="dani mx-auto w-full max-w-[400px] pb-6">
      <div className="head">
        <div>
          <div className="eyebrow">Prévia local (desenvolvimento)</div>
          <h1>Mapa dos 10 perfis</h1>
        </div>
      </div>
      <p className="small muted">Nada é gravado. Os vídeos e a apresentação não são marcados como feitos.</p>
      <h2 className="mt-4">Os 39 cards</h2>
      <p className="small muted">Cada link abre uma versão diferente do card, com um perfil em que ela aparece no plano.</p>
      <div className="trail">
        {previewCardLinks().map(({ id, links }) => (
          <section key={id} className="phase">
            <div className="ph-head">
              <span className="badge">{id}</span>
              <span className="t">
                <b>{CARD_META[id].title}</b>
                <span>
                  {links.map((l, i) => (
                    <span key={l.href}>
                      {i ? " · " : ""}
                      <Link className="lnk" href={l.href}>
                        {l.label}
                      </Link>
                    </span>
                  ))}
                </span>
              </span>
            </div>
          </section>
        ))}
      </div>
      <h2 className="mt-4">Mapa dos 10 perfis</h2>
      <div className="trail">
        {PERFIS.map((p) => (
          <section key={p.n} className="phase">
            <div className="ph-head">
              <span className="badge">{p.n}</span>
              <span className="t">
                <b>{p.nome}</b>
                <span>
                  <Link className="lnk" href={`/jornada/plano?perfil=${p.n}&q11=sim`}>
                    Quer aparecer
                  </Link>
                  {" · "}
                  <Link className="lnk" href={`/jornada/plano?perfil=${p.n}&q11=nao`}>
                    Não quer aparecer
                  </Link>
                </span>
              </span>
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
