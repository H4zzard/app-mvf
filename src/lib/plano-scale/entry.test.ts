/**
 * Porta de entrada das telas do plano (D170): regra pura + ausência de laços. O teste integrado
 * (sessão, matrícula, portão, banco) está em supabase/tests/scale-entry.test.ts.
 */
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { daniEntryBlockers } from "../jornada-dani/liberacao.ts";
import { PRESENTATION_CHANNEL, WELCOME_VIDEO_LESSONS } from "../../config/jornada-dani.ts";
import { decideEntry, ROUTE_OF_HREF, TERMINAL_HREFS, type EntryFacts, type EntryRoute } from "./entry.ts";
import { entryFactsOf, type ScaleContext } from "./context.ts";

const ROUTES: EntryRoute[] = ["inicio", "meu-plano", "meu-plano-etapa", "onboarding"];
const base: EntryFacts = { viewer: "member", scale: "persistido", hasOldProfile: false, hasOldPlan: false, scaleTriage: "nenhuma", scaleRecord: false };
const go = (to: string) => ({ kind: "ir", to });
const OPEN = { kind: "abrir" };

describe("porta de entrada com o SCALE liberado (D170)", () => {
  test("aluna nova nunca é mandada ao questionário antigo: vai ao primeiro acesso", () => {
    for (const r of ROUTES) assert.deepEqual(decideEntry(r, base), go("/primeiro-acesso"), r);
  });

  test("triagem incompleta (rascunho ou entregue sem plano): volta ao primeiro acesso, que retoma de onde parou", () => {
    for (const scaleTriage of ["rascunho", "entregue"] as const) {
      for (const r of ROUTES) assert.deepEqual(decideEntry(r, { ...base, scaleTriage }), go("/primeiro-acesso"), `${scaleTriage}/${r}`);
    }
  });

  test("plano SCALE montado: Início personalizado abre; telas antigas levam ao plano novo", () => {
    const f = { ...base, scaleTriage: "entregue" as const, scaleRecord: true };
    assert.deepEqual(decideEntry("inicio", f), OPEN);
    assert.deepEqual(decideEntry("meu-plano", f), go("/meu-plano/scale"));
    assert.deepEqual(decideEntry("meu-plano-etapa", f), go("/meu-plano/scale"));
    assert.deepEqual(decideEntry("onboarding", f), go("/inicio"));
  });

  test("aluna antiga: nada é redirecionado (convite voluntário, plano anterior sempre acessível)", () => {
    const states: Partial<EntryFacts>[] = [
      { scaleTriage: "nenhuma" },
      { scaleTriage: "rascunho" },
      { scaleTriage: "entregue" },
      { scaleTriage: "entregue", scaleRecord: true },
    ];
    for (const s of states) {
      for (const r of ROUTES) assert.deepEqual(decideEntry(r, { ...base, hasOldProfile: true, hasOldPlan: true, ...s }), OPEN, `${JSON.stringify(s)}/${r}`);
    }
  });

  test("plano antigo sem questionário válido (versão antiga): mantém o comportamento anterior", () => {
    const f = { ...base, hasOldPlan: true };
    assert.deepEqual(decideEntry("inicio", f), go("/onboarding"));
    assert.deepEqual(decideEntry("onboarding", f), OPEN);
  });
});

describe("classificação das alunas com o SCALE liberado e A7 = manter (D176)", () => {
  test("plano anterior válido: permanece no plano anterior (nada redirecionado)", () => {
    for (const r of ROUTES) assert.deepEqual(decideEntry(r, { ...base, hasOldProfile: true, hasOldPlan: true }), OPEN, r);
  });
  test("plano SCALE: continua no SCALE (com ou sem plano anterior)", () => {
    assert.deepEqual(decideEntry("meu-plano", { ...base, scaleTriage: "entregue", scaleRecord: true }), go("/meu-plano/scale"));
    assert.deepEqual(decideEntry("inicio", { ...base, hasOldProfile: true, hasOldPlan: true, scaleTriage: "entregue", scaleRecord: true }), OPEN, "Início mostra o plano novo");
  });
  test("triagem SCALE incompleta: retoma no primeiro acesso", () => {
    for (const r of ROUTES) assert.deepEqual(decideEntry(r, { ...base, hasOldProfile: true, scaleTriage: "rascunho" }), go("/primeiro-acesso"), r);
  });
  test("questionário antigo SEM plano: inicia o SCALE (não é aluna antiga); nunca volta ao questionário antigo", () => {
    for (const r of ROUTES) assert.deepEqual(decideEntry(r, { ...base, hasOldProfile: true }), go("/primeiro-acesso"), r);
    const done = { ...base, hasOldProfile: true, scaleTriage: "entregue" as const, scaleRecord: true };
    assert.deepEqual(decideEntry("inicio", done), OPEN);
    assert.deepEqual(decideEntry("meu-plano", done), go("/meu-plano/scale"));
    assert.deepEqual(decideEntry("onboarding", done), go("/inicio"));
  });
  test("aluna nova: direto ao primeiro acesso", () => {
    for (const r of ROUTES) assert.deepEqual(decideEntry(r, base), go("/primeiro-acesso"), r);
  });
});

describe("porta de entrada sem SCALE (comportamento anterior intacto)", () => {
  for (const scale of ["desligado", "memoria"] as const) {
    test(`${scale}: sem questionário antigo → /onboarding; com questionário → abre`, () => {
      for (const r of ["inicio", "meu-plano", "meu-plano-etapa"] as const) {
        assert.deepEqual(decideEntry(r, { ...base, scale }), go("/onboarding"), r);
        assert.deepEqual(decideEntry(r, { ...base, scale, hasOldProfile: true }), OPEN, r);
      }
      assert.deepEqual(decideEntry("onboarding", { ...base, scale }), OPEN);
    });
  }

  test("sem sessão de aluna com matrícula (anônima, sem matrícula, revogada, demo): a regra não age; o layout decide", () => {
    for (const r of ROUTES) assert.deepEqual(decideEntry(r, { ...base, viewer: "outro" }), OPEN);
  });
});

describe("sem laços de redirecionamento", () => {
  test("todo estado chega a uma tela que abre em no máximo 2 saltos", () => {
    const bools = [false, true];
    for (const dani of [undefined, "fora", "pendente", "pronta"] as const)
    for (const scale of ["persistido", "memoria", "desligado"] as const)
      for (const hasOldProfile of bools)
        for (const hasOldPlan of bools)
          for (const scaleTriage of ["nenhuma", "rascunho", "entregue"] as const)
            for (const scaleRecord of bools)
              for (const start of ROUTES) {
                const f: EntryFacts = { viewer: "member", scale, hasOldProfile, hasOldPlan, scaleTriage, scaleRecord, dani };
                let route: EntryRoute | null = start;
                let hops = 0;
                const seen = new Set<string>();
                while (route) {
                  const d = decideEntry(route, f);
                  if (d.kind === "abrir") break;
                  hops++;
                  assert.ok(!seen.has(d.to), `laço em ${JSON.stringify(f)} a partir de ${start}`);
                  seen.add(d.to);
                  if (TERMINAL_HREFS.includes(d.to)) break;
                  route = ROUTE_OF_HREF[d.to] ?? null;
                  assert.ok(route, `destino desconhecido ${d.to}`);
                }
                assert.ok(hops <= 2, `${hops} saltos`);
              }
  });

  test("os destinos terminais não passam pela porta (senão haveria laço)", () => {
    for (const file of ["src/app/(app)/primeiro-acesso/page.tsx", "src/app/(app)/meu-plano/scale/page.tsx", "src/app/(app)/jornada/page.tsx", "src/app/(app)/jornada/plano/page.tsx"]) {
      assert.doesNotMatch(readFileSync(file, "utf8"), /OnboardingGate|guardPlanEntry/, file);
    }
  });

  test("todas as telas do plano antigo passam pela porta com a rota certa", () => {
    const pages: Record<string, EntryRoute> = {
      "src/app/(app)/inicio/page.tsx": "inicio",
      "src/app/(app)/meu-plano/page.tsx": "meu-plano",
      "src/app/(app)/meu-plano/etapa/[stepId]/page.tsx": "meu-plano-etapa",
      "src/app/(app)/onboarding/page.tsx": "onboarding",
    };
    for (const [file, route] of Object.entries(pages)) assert.match(readFileSync(file, "utf8"), new RegExp(`<OnboardingGate route="${route}">`), file);
  });
});

describe("fatos da porta a partir do contexto", () => {
  test("persistido sem estado lido é erro, nunca “sem plano”", () => {
    const gate: ScaleContext["gate"] = { mode: "persistido", envMode: "lancamento", allowVideoSimulation: false, invite: false, pending: [] };
    const ctx: ScaleContext = { gate, member: null, dani: { gate, member: null } };
    assert.throws(() => entryFactsOf(ctx, { hasOldProfile: false, hasOldPlan: false }));
  });
});

describe("jornada da Dani como porta de entrada (D190)", () => {
  const base: EntryFacts = { viewer: "member", scale: "desligado", hasOldProfile: true, hasOldPlan: true, scaleTriage: "nenhuma", scaleRecord: false };
  test("liberada e concluível: TODAS as alunas (novas e antigas) vão para a jornada até concluí-la", () => {
    for (const old of [true, false])
      for (const scale of ["persistido", "desligado"] as const)
        for (const route of ROUTES) {
          const f = { ...base, scale, hasOldProfile: old, hasOldPlan: old, dani: "pendente" as const };
          assert.deepEqual(decideEntry(route, f), { kind: "ir", to: "/jornada" }, `${route} old=${old} scale=${scale}`);
        }
  });
  test("concluída: Início abre; Meu Plano/etapa → mapa; questionário antigo → Início", () => {
    const f = { ...base, dani: "pronta" as const };
    assert.deepEqual(decideEntry("inicio", f), { kind: "abrir" });
    assert.deepEqual(decideEntry("meu-plano", f), { kind: "ir", to: "/jornada/plano" });
    assert.deepEqual(decideEntry("meu-plano-etapa", f), { kind: "ir", to: "/jornada/plano" });
    assert.deepEqual(decideEntry("onboarding", f), { kind: "ir", to: "/inicio" });
  });
  test("“fora” (bloqueada ou não concluível) = regra anterior intacta", () => {
    for (const route of ROUTES) assert.deepEqual(decideEntry(route, { ...base, dani: "fora" }), decideEntry(route, base));
  });
  test("bloqueios da porta: sem V1 ou sem canal da apresentação a jornada não vira entrada", () => {
    assert.deepEqual(daniEntryBlockers({ v1Lesson: null, presentationChannel: null }).length, 2);
    assert.deepEqual(daniEntryBlockers({ v1Lesson: "l-x", presentationChannel: null }).length, 1);
    assert.deepEqual(daniEntryBlockers({ v1Lesson: "l-x", presentationChannel: { id: "c", label: "Canal" } }), []);
    // Estado atual do repositório: V1 e canal ausentes → entrada atual mantida (documentado em D190).
    assert.ok(daniEntryBlockers({ v1Lesson: WELCOME_VIDEO_LESSONS.V1, presentationChannel: PRESENTATION_CHANNEL }).length > 0);
  });
  test("o servidor só manda para a jornada com o portão da Dani persistido e sem bloqueios", () => {
    const guard = readFileSync("src/lib/data/onboarding-guard.ts", "utf8");
    assert.match(guard, /daniEntryBlockers\(\{ v1Lesson: WELCOME_VIDEO_LESSONS\.V1, presentationChannel: PRESENTATION_CHANNEL \}\)\.length > 0\) return "fora"/);
    assert.match(guard, /if \(!ctx \|\| ctx\.mode !== "persistido"\) return "fora"/);
  });
});
