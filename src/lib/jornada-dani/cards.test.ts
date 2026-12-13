/**
 * Etapa 04 (D187): catálogo dos 39 cards conferido DIRETO contra o protótipo original da Dani.
 * - o arquivo gerado é exatamente o que o `blocks()` do protótipo produz (todas as combinações);
 * - o molde (`renderCardHtml`) gera o MESMO HTML do `renderCard` do protótipo, card a card, nos 10
 *   perfis × Q11, com e sem “Cheguei a 1.000”, nos estados inicial, passos feitos, passo a passo aberto,
 *   regras abertas, checklist marcado e card concluído;
 * - as 88 imagens são os bytes do protótipo; aulas só por título idêntico; ferramentas da etapa 05
 *   desabilitadas; nada de controle “só no protótipo”.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import raw from "../../content/dani-cards.json" with { type: "json" };
import rawCatalog from "../../content/catalogo-oficial.json" with { type: "json" };
import rawManifest from "../../content/aulas-midia.json" with { type: "json" };
import { CARD_LESSON_COMPLEMENTS, CARD_LESSON_IDS, CARD_LESSON_SEMANTIC, CARD_LESSON_SPELLING, CARD_PRINT_ADDITIONS, B18_LINK_LESSON } from "../../config/jornada-dani.ts";
import { POSTIQ } from "../../config/postiq.ts";
import { buildDaniCards } from "./cards-build.ts";
import { backLabel, cardPosition, imageUrl, linkTarget, prepareHtml, resolveCard, TOOL_ACTS, variantKey, type DaniCardsFile } from "./cards.ts";
import { cardHtmlString, EMPTY_MARKS, NAOPODE, renderCardHtml, type CardContext, type CardMarks } from "./card-render.ts";
import { buildDaniPlan, CARD_IDS, shopOpen, STAGES, WELCOME_CARD_IDS } from "./motor.ts";
import { PERFIS, profileAnswers, Q11_OPTIONS } from "./perfis.ts";
import { DANI_DIR, loadPrototype, prototypeSource, resetState } from "./prototipo-sandbox.ts";

const FILE = raw as unknown as DaniCardsFile;
const PROTO = prototypeSource();
const SPEC = readFileSync(join(DANI_DIR, "PROMPT-PARA-O-CLAUDE-DO-DEV.md"), "utf8");
const ROOT = join(import.meta.dirname, "..", "..", "..");
const { api, raw: rawImages } = loadPrototype();
const isWelcome = (id: string) => (WELCOME_CARD_IDS as readonly string[]).includes(id);
const norm = (s: string) => s.toLocaleLowerCase("pt-BR").trim();

test("arquivo gerado = blocks() do protótipo em todas as combinações (npm run dani-cards)", () => {
  const fresh = buildDaniCards();
  assert.deepEqual(fresh, JSON.parse(JSON.stringify(FILE)), "rode npm run dani-cards");
  assert.equal(FILE.prototypeSha256, createHash("sha256").update(PROTO).digest("hex"));
});

test("39 cards com os IDs originais (sem B08, B17, B20, B25, B27, B30, B34) e ao menos uma versão cada", () => {
  assert.deepEqual(Object.keys(FILE.variants).sort(), [...CARD_IDS].sort());
  for (const id of ["B08", "B17", "B20", "B25", "B27", "B30", "B34"]) assert.ok(!(id in FILE.variants), id);
  for (const id of CARD_IDS) {
    assert.ok(Object.keys(FILE.variants[id]).length >= 1, id);
    for (const [k, m] of Object.entries(FILE.variants[id])) {
      assert.equal(m.id, id);
      assert.ok(m.check.length >= 1, `${id} ${k}: checklist`);
    }
  }
});

test("88 imagens: chaves do protótipo = arquivos de assets/ = public/jornada-dani (bytes idênticos ao base64 embutido)", () => {
  const keys = [...Object.keys(rawImages.IMG), ...Object.keys(rawImages.PRINTS)];
  assert.equal(keys.length, 88);
  assert.deepEqual([...FILE.images].sort(), [...keys].sort());
  const pub = join(ROOT, "public", "jornada-dani");
  assert.deepEqual(readdirSync(pub).sort(), keys.map((k) => `${k}.jpg`).sort(), "nada a mais nem a menos em public/");
  for (const k of keys) {
    const dataUrl = rawImages.IMG[k] ?? rawImages.PRINTS[k];
    assert.match(dataUrl, /^data:image\/jpeg;base64,/, k);
    const embedded = Buffer.from(dataUrl.slice(dataUrl.indexOf(",") + 1), "base64");
    const asset = readFileSync(join(DANI_DIR, "assets", `${k}.jpg`));
    assert.ok(embedded.equals(asset), `${k}: assets/ = base64 do protótipo`);
    assert.ok(readFileSync(join(pub, `${k}.jpg`)).equals(asset), `${k}: public/ = assets/`);
  }
});

test("toda imagem citada nos cards existe (prints dos guias e imagens dentro do HTML)", () => {
  const json = JSON.stringify(FILE);
  const used = new Set<string>();
  for (const v of Object.values(FILE.variants))
    for (const m of Object.values(v))
      for (const s of m.steps) for (const f of s.g?.t ?? []) if (f[0]) used.add(f[0]);
  for (const m of json.matchAll(/\/jornada-dani\/([a-z0-9]+)\.jpg/g)) used.add(m[1]);
  assert.ok(used.size > 50);
  for (const k of used) assert.ok(existsSync(join(ROOT, "public", "jornada-dani", `${k}.jpg`)), k);
  assert.ok(!json.includes("data:image"), "nenhum base64 no catálogo");
});

/* ---------------- molde = renderCard do protótipo ---------------- */

const STATES: { name: string; marks: (n: number, steps: { g?: unknown; exp?: unknown }[], checks: number) => CardMarks; rules?: boolean; done?: boolean }[] = [
  { name: "inicial", marks: () => EMPTY_MARKS },
  { name: "passos feitos", marks: (n) => ({ task: Object.fromEntries(Array.from({ length: n }, (_, i) => [i, true])), how: {}, chk: [] }) },
  { name: "passo a passo aberto", marks: (_n, steps) => ({ task: {}, how: Object.fromEntries(steps.map((s, i) => [i, !!(s.g || s.exp)]).filter((x) => x[1])), chk: [] }) },
  { name: "regras abertas", marks: () => EMPTY_MARKS, rules: true },
  { name: "checklist marcado", marks: (_n, _s, c) => ({ task: {}, how: {}, chk: Array.from({ length: c }, () => true) }) },
  { name: "concluído", marks: () => EMPTY_MARKS, done: true },
];

test("molde: mesmo HTML do renderCard do protótipo (10 perfis × Q11 × Cheguei a 1.000 × 6 estados)", () => {
  let n = 0;
  for (const p of PERFIS)
    for (const q11 of Q11_OPTIONS)
      for (const k1 of [false, true]) {
        const a = profileAnswers(p.n, q11) as Record<string, string | string[]>;
        const list = buildDaniPlan(a, k1);
        for (const b of list)
          for (const s of STATES) {
            const card = resolveCard(FILE, b.id, a, k1);
            assert.ok(card?.exact, `${b.id}: versão exata para o perfil ${p.n}`);
            const m = s.marks(card.card.steps.length, card.card.steps, card.card.check.length);
            const done: Record<string, boolean> = s.done ? { [b.id]: true } : {};
            resetState(api, a, k1, false);
            Object.assign(api.state, {
              done: { ...done },
              rules: !!s.rules,
              task: Object.fromEntries(Object.entries(m.task).map(([i, v]) => [b.id + i, v])),
              how: Object.fromEntries(Object.entries(m.how).map(([i, v]) => [b.id + i, v])),
              chk: { [`c${b.id}`]: [...m.chk] },
              cur: `${b.st}${b.id}`,
            });
            api.renderCard();
            const want = api.view.innerHTML;
            const pos = cardPosition(list, b.id, b.st, done);
            const ctx: CardContext = {
              st: b.st,
              stageName: STAGES[b.st],
              pos: pos.pos,
              count: pos.count,
              backLabel: "Mapa",
              shop: shopOpen(a, k1),
              done: !!s.done,
              marks: m,
              rules: !!s.rules,
              nextTitle: pos.next?.t ?? null,
              img: imageUrl,
            };
            const h = renderCardHtml(card.card, ctx);
            const where = `perfil ${p.n} ${q11} k1=${k1} ${b.id} (${s.name})`;
            if (isWelcome(b.id)) {
              // V1–V3/PRES: o bloco extra é o player/composer REAIS; o resto é idêntico.
              assert.ok(want.startsWith(h.before), `${where}: topo`);
              assert.ok(want.endsWith(h.after), `${where}: rodapé`);
              assert.equal(h.extra, "");
            } else assert.equal(cardHtmlString(h), want, where);
            n++;
          }
      }
  assert.ok(n > 5000, `${n} telas comparadas`);
});

test("respostas livres (nome, categorias, horas, dia, “o que tem em casa”) entram como no protótipo", () => {
  const cases: Record<string, unknown>[] = [
    { 1: "Maria José da Silva", 17: ["Moda"], 18: "Mais de 10 horas", 19: "Domingo", 15: "Sim", "15x": "Panela & tampa <inox> \"top\"" },
    { 1: "  Zé  ", 17: ["Pet", "Bebê", "Saúde"], 18: "1 hora", 19: "Segunda" },
    { 1: "Ana 🌸", 15: "Sim", "15x": "" },
  ];
  for (const extra of cases)
    for (const q11 of Q11_OPTIONS) {
      const a = { ...profileAnswers(1, q11), ...extra } as Record<string, string | string[]>;
      for (const id of ["B05", "B13", "B14", "B23", "B41"]) {
        resetState(api, a, false, true);
        const b = api.blocks().find((x) => x.id === id);
        if (!b) continue;
        const r = resolveCard(FILE, id, a, false);
        assert.ok(r, id);
        const want = JSON.parse(JSON.stringify({ t: b.t, intro: b.intro || undefined, steps: b.steps.map((s) => s.d), h: b.steps.map((s) => s.h ?? null), extra: b.extra?.() }));
        const got = JSON.parse(JSON.stringify({ t: r.card.t, intro: r.card.intro, steps: r.card.steps.map((s) => s.d), h: r.card.steps.map((s) => s.h ?? null), extra: r.card.extra }));
        assert.deepEqual(got, want, `${id} ${JSON.stringify(extra)}`);
      }
    }
});

test("NAOPODE (resumo das regras) = protótipo", () => {
  assert.deepEqual(NAOPODE.map((r) => [...r]), Array.from(api.NAOPODE, (r) => Array.from(r)));
});

/* ---------------- adaptações do app ---------------- */

const allHtml = () => {
  const out: { id: string; html: string }[] = [];
  for (const [id, v] of Object.entries(FILE.variants))
    for (const m of Object.values(v)) {
      if (m.extra) out.push({ id, html: m.extra });
      for (const s of m.steps) for (const h of [s.h, s.exp]) if (h) out.push({ id, html: h });
    }
  return out;
};

/** Ações que a tela trata (CardScreen, etapa 05 — D188): ferramentas do Anexo A + navegação real. */
const SCREEN_ACTS = ["criar", "open", "lesson", "copy", "sn", "qhow", "yn", "at", "bio", "gdia", "gac", "sk", "mult", "diag", "goalopen", "goalpick", "week", "chk"];

test("ações do HTML: ferramentas tratadas pela tela (etapa 05) ou ações mortas do protótipo (desabilitadas)", () => {
  const handled = new Set([...SCREEN_ACTS, ...TOOL_ACTS, "ment"]);
  for (const { id, html } of allHtml()) for (const m of html.matchAll(/data-act="([a-z]+)"/g)) assert.ok(handled.has(m[1]), `${id}: ação “${m[1]}”`);
  for (const { id, html } of allHtml()) for (const m of html.matchAll(/data-act="criar"(?: data-id="([A-Z0-9]+)")?/g)) assert.ok(!m[1] || (CARD_IDS as readonly string[]).includes(m[1]), `${id} → ${m[1]}`);
});

test("prepareHtml: ferramentas ativas, ações mortas desabilitadas, PostIQ pendente, “só no protótipo” fora; resto intacto", () => {
  for (const { id, html } of allHtml()) {
    const r = prepareHtml(html, { postiqUrl: POSTIQ.url });
    assert.ok(!r.html.includes("Só no protótipo") && !r.html.includes('data-act="ment"'), id);
    if (!POSTIQ.url) assert.ok(!r.html.includes("postiq.com.br"), `${id}: sem link da PostIQ antes da aprovação`);
    for (const m of r.html.matchAll(/<button[^>]*data-act="([a-z]+)"[^>]*>/g)) {
      if ((TOOL_ACTS as readonly string[]).includes(m[1])) assert.match(m[0], / disabled aria-disabled="true"/, `${id}: ${m[1]}`);
      else assert.doesNotMatch(m[0], / disabled/, `${id}: ferramenta ${m[1]} funciona (etapa 05)`);
    }
    for (const m of r.html.matchAll(/<(?:input|textarea)\b[^>]*>/g)) assert.doesNotMatch(m[0], / disabled/, `${id}: campo editável`);
    if (!/data-act="(?:ment|dayk|watch|publish|sim)"|postiq\.com\.br|Só no protótipo/.test(html)) assert.equal(r.html, html, `${id}: HTML sem ação morta não muda`);
  }
  const b18 = FILE.variants.B18[Object.keys(FILE.variants.B18)[0]].steps[0].h ?? "";
  const r = prepareHtml(b18);
  assert.ok(r.mentorada && !r.tool && r.html.includes('data-from="cupom"') && !r.html.includes('data-act="ment"'));
  const b22 = FILE.variants.B22[""].steps[0].h ?? "";
  const pq = prepareHtml(b22);
  assert.ok(pq.postiq && pq.html.includes("Criar meu vídeo na PostIQ") && pq.html.includes("disabled"));
  assert.ok(prepareHtml(b22, { postiqUrl: "https://exemplo.invalid/x" }).html.includes('href="https://exemplo.invalid/x"'));
});

test("app: aulas com link só por título idêntico; sem link = “Em breve”; suporte = chat real", () => {
  const card = resolveCard(FILE, "B13", profileAnswers(1, Q11_OPTIONS[0]), false)!.card;
  const h = cardHtmlString(
    renderCardHtml(card, {
      st: 4,
      stageName: STAGES[4],
      pos: 0,
      count: 1,
      backLabel: "Mapa",
      shop: false,
      done: false,
      marks: EMPTY_MARKS,
      rules: false,
      nextTitle: null,
      img: imageUrl,
      app: { lessonHref: (t) => (CARD_LESSON_IDS[t] ? `/aulas/${CARD_LESSON_IDS[t]}` : null), supportHref: "/suporte/chat", postiqUrl: null },
    }),
  );
  assert.ok(h.includes('href="/aulas/l-como-buscar-produtos-campeoes"'));
  assert.match(h, /Critérios para escolher seu produto<\/b><span>Módulo 3 · assista se quiser<\/span><span class="tag" style="display:block">Em breve<\/span>/);
  assert.ok(h.includes('<a class="helpcard" href="/suporte/chat"'));
  assert.ok(!h.includes('data-act="support"'));
});

test("aulas dos cards: 30 vínculos com título IDÊNTICO no catálogo oficial e mídia no R2; as demais não têm título idêntico", () => {
  const lessons = (rawCatalog as { lessons: { id: string; title: string; availability: string; media: { assetId?: string } }[] }).lessons;
  const assets = (rawManifest as { assets: Record<string, unknown> }).assets;
  const titles = new Set<string>();
  for (const v of Object.values(FILE.variants)) for (const m of Object.values(v)) for (const l of m.lessons) titles.add(l[0]);
  assert.equal(Object.keys(CARD_LESSON_IDS).length, 30);
  for (const [title, id] of Object.entries(CARD_LESSON_IDS)) {
    assert.ok(titles.has(title), `“${title}” é aula de algum card`);
    const l = lessons.find((x) => x.id === id);
    assert.ok(l, id);
    assert.equal(norm(l.title), norm(title), `${id}: título idêntico`);
    assert.equal(l.availability, "disponivel", id);
    assert.ok(l.media.assetId && assets[l.media.assetId], `${id}: mídia no manifesto do R2`);
  }
  for (const t of titles) if (!(t in CARD_LESSON_IDS)) assert.ok(!lessons.some((l) => norm(l.title) === norm(t)), `“${t}” tem título idêntico no catálogo: vincular`);
  assert.ok(B18_LINK_LESSON in CARD_LESSON_IDS);
});

test("aulas com diferença SÓ de grafia/pontuação (D190): mesmas palavras, aula disponível com mídia; texto do card intacto", () => {
  const lessons = (rawCatalog as { lessons: { id: string; title: string; availability: string; media: { assetId?: string } }[] }).lessons;
  const assets = (rawManifest as { assets: Record<string, unknown> }).assets;
  const titles = new Set<string>();
  for (const v of Object.values(FILE.variants)) for (const m of Object.values(v)) for (const l of m.lessons) titles.add(l[0]);
  const words = (t: string) => t.toLocaleLowerCase("pt-BR").replace(/[^\p{L}\p{N} ]/gu, "").split(/\s+/).filter(Boolean);
  assert.deepEqual(Object.keys(CARD_LESSON_SPELLING).sort(), ["Amostras reembolsáveis e gratuita", "Quais métricas importam e por quê"]);
  for (const [title, m] of Object.entries(CARD_LESSON_SPELLING)) {
    assert.ok(titles.has(title), `“${title}” é aula de algum card (texto da Dani)`);
    assert.ok(!(title in CARD_LESSON_IDS));
    const l = lessons.find((x) => x.id === m.id);
    assert.ok(l, m.id);
    assert.equal(l.title, m.catalogTitle);
    assert.equal(l.availability, "disponivel");
    assert.ok(l.media.assetId && assets[l.media.assetId], `${m.id}: mídia no R2`);
    const a = words(title);
    const b = words(m.catalogTitle);
    assert.equal(a.length, b.length, `${title}: mesmo número de palavras`);
    const diff = a.filter((w, i) => w !== b[i] && !(b[i] === `${w}s` || w === `${b[i]}s`));
    assert.deepEqual(diff, [], `${title}: só grafia/pontuação`);
  }
  // O servidor só usa o vínculo se o título do catálogo for EXATAMENTE o declarado.
  assert.match(readFileSync(new URL("./cards-data.ts", import.meta.url), "utf8"), /if \(l && l\.title === m\.catalogTitle\) out\[title\] = l\.id;/);
  assert.ok(!("Critérios para escolher seu produto" in CARD_LESSON_SPELLING), "diferença de palavra não vincula");
});

test("aulas ligadas pelo conteúdo e complementares (D191): aula oficial disponível com mídia; texto do card intacto", () => {
  const lessons = (rawCatalog as { lessons: { id: string; title: string; availability: string; media: { assetId?: string } }[] }).lessons;
  const assets = (rawManifest as { assets: Record<string, unknown> }).assets;
  const titles = new Set<string>();
  for (const v of Object.values(FILE.variants)) for (const m of Object.values(v)) for (const l of m.lessons) titles.add(l[0]);
  const ok = (id: string) => {
    const l = lessons.find((x) => x.id === id);
    assert.ok(l, id);
    assert.equal(l.availability, "disponivel", id);
    assert.ok(l.media.assetId && assets[l.media.assetId], `${id}: mídia no R2`);
    return l;
  };
  assert.equal(Object.keys(CARD_LESSON_SEMANTIC).length, 9);
  for (const [title, m] of Object.entries(CARD_LESSON_SEMANTIC)) {
    assert.ok(titles.has(title), `“${title}” é aula de algum card (texto da Dani)`);
    assert.ok(!(title in CARD_LESSON_IDS) && !(title in CARD_LESSON_SPELLING), title);
    assert.equal(ok(m.id).title, m.catalogTitle);
    assert.ok(m.evidence.length > 10, `${title}: evidência registrada`);
  }
  assert.match(readFileSync(new URL("./cards-data.ts", import.meta.url), "utf8"), /for \(const \[title, m\] of Object\.entries\(CARD_LESSON_SEMANTIC\)\)/);
  // O que continua sem aula (pendência real): V1 e NUMI (materiais/desconto). PostIQ ligada desde a D193 (Sistema MVF).
  const linked = new Set([...Object.keys(CARD_LESSON_IDS), ...Object.keys(CARD_LESSON_SPELLING), ...Object.keys(CARD_LESSON_SEMANTIC)]);
  const pending = [...titles].filter((t) => !linked.has(t)).sort();
  assert.ok(pending.includes("Como o curso funciona") && pending.includes("Seu desconto exclusivo") && pending.includes("Materiais para parceiras NUMI"));
  assert.equal(pending.length, 3, pending.join(" | "));
  assert.ok(!pending.some((t) => t.startsWith("PostIQ")), "as 7 aulas PostIQ do B22 estão ligadas (D193)");
  for (const [card, list] of Object.entries(CARD_LESSON_COMPLEMENTS)) {
    assert.ok((CARD_IDS as readonly string[]).includes(card), card);
    for (const c of list) {
      ok(c.id);
      assert.ok(c.why.length > 5, `${card}/${c.id}: motivo`);
    }
  }
});

test("prints reaproveitados (D191): cópia literal de quadro/print da Dani, só em passo sem imagem", () => {
  const json = JSON.stringify(FILE);
  for (const add of CARD_PRINT_ADDITIONS) {
    const variants = Object.values(FILE.variants[add.card] ?? {});
    assert.ok(variants.length, add.card);
    for (const m of variants) {
      const st = m.steps.find((x) => x.t === add.step);
      assert.ok(st, `${add.card}: passo “${add.step}”`);
      assert.ok(!st.g && !/<img/.test(`${st.h ?? ""}${st.exp ?? ""}`), `${add.card}: passo já tinha print`);
    }
    if ("guide" in add) {
      for (const f of add.guide) {
        assert.ok(json.includes(JSON.stringify(f)), `${add.card}: quadro copiado literalmente do protótipo`);
        assert.ok(existsSync(join(ROOT, "public", "jornada-dani", `${f[0]}.jpg`)) && FILE.images.includes(f[0]));
      }
    } else {
      assert.ok(json.includes(JSON.stringify(add.html).slice(1, -1)), `${add.card}: print copiado literalmente do protótipo`);
    }
  }
});

/* ---------------- navegação entre cards (A.12) ---------------- */

test("botões-link: destino e “Voltar {origem}” = código do protótipo (ação criar)", () => {
  assert.ok(
    PROTO.includes(
      "const to=a.dataset.id==='B19'&&naoAp()?'B21':a.dataset.id||'B02';state.ret={prev:state.ret,cur:state.cur,fromAll:state.fromAll,label:state.cur.endsWith('B10')?'Cadastro negado':state.cur.endsWith('B39')?'Linkshare':state.cur.endsWith('B11')?'Vitrine':state.cur.endsWith('B14')?'Em casa':state.cur.endsWith('B32')||state.cur.endsWith('B33')?'Auditoria':to==='B23'?'1.000 seguidores':state.cur.endsWith('B35')?'O que você sabe':state.cur.endsWith('B09')?'Cadastro':'Conferir conta'}",
    ),
    "regra do protótipo mudou: rever backLabel/linkTarget",
  );
  const sim = profileAnswers(1, Q11_OPTIONS[0]);
  const nao = profileAnswers(1, Q11_OPTIONS[1]);
  assert.equal(linkTarget("B19", nao), "B21");
  assert.equal(linkTarget("B19", sim), "B19");
  assert.equal(linkTarget(undefined, sim), "B02");
  assert.equal(backLabel("B10", "B02"), "Cadastro negado");
  assert.equal(backLabel("B39", "B13"), "Linkshare");
  assert.equal(backLabel("B11", "B13"), "Vitrine");
  assert.equal(backLabel("B14", "B13"), "Em casa");
  assert.equal(backLabel("B32", "B29"), "Auditoria");
  assert.equal(backLabel("B33", "B19"), "Auditoria");
  assert.equal(backLabel("B07", "B23"), "1.000 seguidores");
  assert.equal(backLabel("B35", "B31"), "O que você sabe");
  assert.equal(backLabel("B09", "B10"), "Cadastro");
  assert.equal(backLabel("B03", "B02"), "Conferir conta");
  assert.equal(backLabel("B26", "B13"), "Conferir conta");
});

test("versões: a chave da aluna sempre existe para as respostas do quiz (sem cair na reserva)", () => {
  for (const p of PERFIS)
    for (const q11 of Q11_OPTIONS)
      for (const k1 of [false, true]) {
        const a = profileAnswers(p.n, q11, { 15: "Sim", "15x": "x" });
        for (const id of CARD_IDS) assert.ok(FILE.variants[id][variantKey(FILE.axes[id], a, k1)], `${id} perfil ${p.n}`);
      }
});

/**
 * Variações que só existem no protótipo (a §11 transcreve a versão padrão de cada card; a §9.3 só as
 * descreve): B04 da foto feita com IA (“Não quero aparecer”) e B16 com menos de 1.000 seguidores.
 */
const ONLY_IN_PROTOTYPE = ["B04 checklist “A foto parece uma pessoa real”", "B16 checklist “Comprei o produto”"];

test("textos: título e checklist de cada card aparecem na especificação da Dani (§11)", () => {
  const missing: string[] = [];
  for (const id of CARD_IDS)
    for (const m of Object.values(FILE.variants[id])) {
      if (!SPEC.includes(m.t)) missing.push(`${id} título “${m.t}”`);
      for (const c of m.check) if (!SPEC.includes(c)) missing.push(`${id} checklist “${c}”`);
    }
  assert.deepEqual([...new Set(missing)].filter((x) => !ONLY_IN_PROTOTYPE.includes(x)), []);
});
