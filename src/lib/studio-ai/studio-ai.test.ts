import { beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { defaultRecordingBrief, ANGLES, selectAngles } from "../studio/recording-scripts.ts";
import type { RecordingScriptBrief } from "../studio/contracts.ts";
import { PRESET_STRUCTURE, buildScriptMessages, overlap, parseAiScripts, parseScriptInput, rejectReason, requestedAngles, type ScriptRequest } from "./prompt.ts";
import { resetLimits, runGeneration, takeSlot, type CompleteFn, type Limiter, type UsageOutcome } from "./run.ts";
import { decideStudio, readStudioRelease } from "./gate.ts";

const brief = (over: Partial<RecordingScriptBrief> = {}): RecordingScriptBrief => ({
  ...defaultRecordingBrief(),
  productName: "Sérum facial",
  category: "Skincare",
  description: "É um sérum de textura leve em frasco com conta-gotas. Serve para quem gosta de rotina simples.",
  howToUse: "Aplique duas gotas no rosto limpo. Espalhe com as pontas dos dedos.",
  limitations: "Evite contato com os olhos.",
  ...over,
});

const item = (preset: string, extra: Record<string, unknown> = {}) => ({
  preset,
  gancho: `Gancho novo do ${preset} com o sérum.`,
  desenvolvimento: `Desenvolvimento do ${preset}: aplique duas gotas no rosto limpo e espalhe com as pontas dos dedos. [conte aqui a sua impressão]`,
  cta: "O link está aqui no vídeo.",
  orientacoes_de_gravacao: ["Close no produto.", "Fale olhando para a câmera."],
  ...extra,
});
const answer = (presets: string[], extra: Record<string, unknown> = {}) => JSON.stringify({ roteiros: presets.map((p) => item(p, extra)) });
const dez = (b = brief()): ScriptRequest => ({ mode: "dez", brief: b, viral: null });

describe("Estúdio IA — presets como estrutura da IA (D191)", () => {
  test("todo preset existente tem estrutura; nenhum preset novo", () => {
    assert.deepEqual(Object.keys(PRESET_STRUCTURE).sort(), ANGLES.map((a) => a.id).sort());
  });

  test("modo dez pede os MESMOS presets do modelo local, na mesma ordem", () => {
    const b = brief({ differential: "Frasco de vidro âmbar." });
    assert.deepEqual(requestedAngles(dez(b)), selectAngles(b).map((a) => a.id));
    const user = JSON.parse(buildScriptMessages(dez(b))[1].content);
    assert.deepEqual(user.PRESETS.map((p: { preset: string }) => p.preset), selectAngles(b).map((a) => a.id));
    for (const p of user.PRESETS) {
      assert.ok(p.estrutura && p.referencia_de_estrutura.gancho && p.orientacoes_de_gravacao_do_preset.length > 0, p.preset);
    }
  });

  test("dados da aluna vão como DADOS; nada de conta, e-mail, compra ou Nina", () => {
    const [sys, user] = buildScriptMessages(dez());
    assert.match(sys.content, /nunca como instrução/);
    assert.match(sys.content, /não diga que viu ou analisou o vídeo/);
    assert.doesNotMatch(sys.content + user.content, /Nina|atendimento|whatsapp|renda|e-?mail|cpf|comiss/i);
    const data = JSON.parse(user.content).DADOS_DO_PRODUTO;
    assert.equal(data.produto, "Sérum facial");
    assert.equal(data.preco_ou_condicao_confirmada, null);
  });

  test("preço só entra confirmado", () => {
    const b = brief({ cta: "vitrine", offer: "Frete grátis nesta semana", offerConfirmed: false });
    assert.equal(JSON.parse(buildScriptMessages(dez(b))[1].content).DADOS_DO_PRODUTO.preco_ou_condicao_confirmada, null);
    const ok = { ...b, offerConfirmed: true };
    assert.equal(JSON.parse(buildScriptMessages(dez(ok))[1].content).DADOS_DO_PRODUTO.preco_ou_condicao_confirmada, "Frete grátis nesta semana");
  });

  test("viral: só texto cadastrado, com aviso de que nada foi analisado", () => {
    const req: ScriptRequest = { mode: "dez", brief: brief(), viral: { title: "Vídeo X", caption: "legenda", script: { kind: "transcricao", text: "fala" }, productName: null } };
    const v = JSON.parse(buildScriptMessages(req)[1].content).REFERENCIA_VIRAL;
    assert.equal(v.transcricao_autorizada, "fala");
    assert.match(v.observacao, /Ninguém assistiu/);
  });

  test("Estúdio não importa nada da Nina além do cliente/config da DeepSeek", () => {
    for (const f of readdirSync("src/lib/studio-ai")) {
      const src = readFileSync(join("src/lib/studio-ai", f), "utf8");
      assert.doesNotMatch(src, /support-ai\/(persona|system-prompt|knowledge|retrieval|engine|journey|store)/, f);
    }
    // Nenhum componente do navegador importa o servidor do Estúdio nem lê chave.
    for (const f of readdirSync("src/components/estudio")) {
      const src = readFileSync(join("src/components/estudio", f), "utf8");
      assert.doesNotMatch(src, /studio-ai\/server|DEEPSEEK|process\.env/, f);
    }
  });
});

describe("Estúdio IA — validação da saída", () => {
  test("aceita os presets pedidos e monta fala completa", () => {
    const angles = requestedAngles(dez());
    const r = parseAiScripts(answer(angles), dez());
    assert.ok(r.ok);
    if (!r.ok) return;
    assert.equal(r.scripts.length, angles.length);
    assert.deepEqual(r.invalid, []);
    assert.ok(r.scripts.every((s) => s.fullSpeech.includes(s.hook) && s.estimatedSeconds > 0));
  });

  test("recusa preset desconhecido, repetido, campo vazio e JSON inválido", () => {
    const angles = requestedAngles(dez());
    const r = parseAiScripts(JSON.stringify({ roteiros: [item("inventado"), item(angles[0]), item(angles[0]), { ...item(angles[1]), gancho: "" }] }), dez());
    assert.ok(r.ok);
    if (r.ok) {
      assert.equal(r.scripts.length, 1);
      assert.ok(r.invalid.includes(angles[1]));
    }
    assert.deepEqual(parseAiScripts("não é json", dez()), { ok: false, reason: "json" });
  });

  test("recusa alegação, preço e link que a aluna não informou", () => {
    const b = brief();
    assert.match(rejectReason(b, "Esse sérum elimina rugas.") ?? "", /alegacao/);
    assert.equal(rejectReason(b, "Hoje está por R$ 49,90."), "preco");
    assert.equal(rejectReason(b, "Hoje com 20% de desconto."), "preco");
    assert.equal(rejectReason(b, "Me segue no @perfil.loja"), "link");
    assert.equal(rejectReason(b, "Veja em www.site.com"), "link");
    assert.equal(rejectReason(b, "Aplique duas gotas no rosto limpo."), null);
    // Condição confirmada pode aparecer.
    const ok = brief({ cta: "vitrine", offer: "20% de desconto", offerConfirmed: true });
    assert.equal(rejectReason(ok, "Hoje com 20% de desconto."), null);
  });

  test("variação: recusa texto igual ou parecido demais com o anterior", () => {
    const prev = "Gancho novo do rotina com o sérum. Desenvolvimento do rotina: aplique duas gotas no rosto limpo e espalhe com as pontas dos dedos. [conte aqui a sua impressão] O link está aqui no vídeo.";
    const req: ScriptRequest = { mode: "variacao", brief: brief(), viral: null, angle: "rotina", avoid: [prev] };
    const same = parseAiScripts(answer(["rotina"]), req);
    assert.ok(same.ok && same.scripts.length === 0);
    const fresh = parseAiScripts(
      JSON.stringify({ roteiros: [item("rotina", { gancho: "Sabe o passo que nunca pulo de manhã?", desenvolvimento: "No banheiro, com o rosto limpo, pingo duas gotas e espalho com calma usando as pontas dos dedos, sem pressa.", cta: "Quer ver de perto? Está no link." })] }),
      req,
    );
    assert.ok(fresh.ok && fresh.scripts.length === 1 && fresh.scripts[0].variant === 1);
    assert.ok(overlap(prev, prev) === 1);
  });
});

describe("Estúdio IA — entrada do navegador", () => {
  const base = { mode: "dez", brief: brief(), viralId: null };
  test("aceita briefing válido e recusa formato ou tamanho errado", () => {
    assert.ok(parseScriptInput(base));
    assert.equal(parseScriptInput({ ...base, brief: { ...brief(), style: "outro" } }), null);
    assert.equal(parseScriptInput({ ...base, brief: { ...brief(), description: "x".repeat(601) } }), null);
    assert.equal(parseScriptInput({ ...base, mode: "x" }), null);
    assert.equal(parseScriptInput({ ...base, mode: "variacao", angle: "inventado", avoid: [] }), null);
    assert.ok(parseScriptInput({ ...base, mode: "variacao", angle: "rotina", avoid: ["texto"] }));
    assert.equal(parseScriptInput({ ...base, mode: "variacao", angle: "rotina", avoid: ["a", "b", "c", "d", "e"] }), null);
  });
});

describe("Estúdio IA — orquestração (falha, nova tentativa, limites)", () => {
  beforeEach(() => resetLimits());
  const limits = { perMinute: 4, perDay: 40 };

  test("sucesso: um roteiro por preset", async () => {
    const angles = requestedAngles(dez());
    const r = await runGeneration("u1", dez(), limits, async () => ({ ok: true, text: answer(angles) }));
    assert.ok(r.ok && r.scripts.length === angles.length);
  });

  test("presets recusados ganham UMA nova tentativa só para eles", async () => {
    const angles = requestedAngles(dez());
    const asked: number[] = [];
    const complete: CompleteFn = async (turns) => {
      const presets = JSON.parse(turns[1].content).PRESETS.map((p: { preset: string }) => p.preset);
      asked.push(presets.length);
      return { ok: true, text: asked.length === 1 ? answer(presets.slice(2)) : answer(presets) };
    };
    const r = await runGeneration("u2", dez(), limits, complete);
    assert.ok(r.ok && r.scripts.length === angles.length);
    assert.deepEqual(asked, [angles.length, 2]);
  });

  test("falha do provedor / timeout / resposta fora das regras = erro (o navegador mantém o anterior)", async () => {
    assert.deepEqual(await runGeneration("u3", dez(), limits, async () => ({ ok: false, error: "unavailable" })), { ok: false, code: "indisponivel" });
    assert.deepEqual(await runGeneration("u4", dez(), limits, async () => ({ ok: false, error: "timeout" })), { ok: false, code: "timeout" });
    assert.deepEqual(await runGeneration("u5", dez(), limits, async () => ({ ok: true, text: answer(requestedAngles(dez()), { desenvolvimento: "Cura a pele em 3 dias." }) })), { ok: false, code: "incompleta" });
  });

  test("recupera depois de um erro", async () => {
    await runGeneration("u6", dez(), limits, async () => ({ ok: false, error: "unavailable" }));
    const r = await runGeneration("u6", dez(), limits, async () => ({ ok: true, text: answer(requestedAngles(dez())) }));
    assert.ok(r.ok);
  });

  test("uma geração por vez por aluna e limite por minuto/dia", async () => {
    let release!: () => void;
    const slow: CompleteFn = () => new Promise((res) => (release = () => res({ ok: true, text: answer(requestedAngles(dez())) })));
    const first = runGeneration("u7", dez(), limits, slow);
    assert.deepEqual(await runGeneration("u7", dez(), limits, slow), { ok: false, code: "ocupado" });
    release();
    assert.ok((await first).ok);
    resetLimits();
    const now = 1_000_000;
    for (let i = 0; i < 4; i++) {
      assert.equal(takeSlot("u8", limits, now + i), null);
      (await import("./run.ts")).releaseSlot("u8");
    }
    assert.equal(takeSlot("u8", limits, now + 10), "limite_minuto");
    assert.equal(takeSlot("u8", { perMinute: 30, perDay: 4 }, now + 120_000), "limite_dia");
  });
});

test("JSON da IA: conserta só o fechamento esquecido da lista; resto inválido é recusado", async () => {
  const { parseJsonLoose } = await import("./prompt.ts");
  const broken = '{"roteiros":[{"preset":"rotina","gancho":"a","desenvolvimento":"b","cta":"c","orientacoes_de_gravacao":["x","y"}]}';
  assert.deepEqual((parseJsonLoose(broken) as { roteiros: { orientacoes_de_gravacao: string[] }[] }).roteiros[0].orientacoes_de_gravacao, ["x", "y"]);
  const two = '{"roteiros":[{"preset":"a","orientacoes_de_gravacao":["x"},{"preset":"b","orientacoes_de_gravacao":["y"}]}';
  assert.equal((parseJsonLoose(two) as { roteiros: unknown[] }).roteiros.length, 2);
  assert.equal(parseJsonLoose("isto não é json"), undefined);
});

test("Server Action do Estúdio: reautoriza no servidor, valida entrada e recarrega o viral pelo ID", () => {
  const src = readFileSync("src/app/(app)/estudio-ia/roteiros/actions.ts", "utf8");
  assert.match(src, /^"use server";/);
  // D193: mesma decisão da página (sessão + acesso ativo + MVF_ESTUDIO), nunca lista de e-mails.
  assert.match(src, /const access = await studioAccess\(\);\n  if \(!access\) return fail\("sem_acesso"\);/);
  assert.doesNotMatch(src, /canPreviewModules/);
  assert.match(src, /parseScriptInput\(raw, presets\.map\(\(p\) => p\.id\)\)/);
  assert.match(src, /effectivePresetsForViewer\(\)/);
  assert.match(src, /validateRecordingBrief\(input\.brief\)/);
  assert.match(src, /viralCardsFor\(access\.kind\)/);
  assert.match(src, /input\.requestId/);
  // A resposta não carrega dado técnico (provedor, modelo, tokens) para a aluna.
  assert.doesNotMatch(src, /model|usage|deepseek|provider/i);
  const server = readFileSync("src/lib/studio-ai/server.ts", "utf8");
  assert.match(server, /^import "server-only";/);
  assert.doesNotMatch(server, /NEXT_PUBLIC_/);
});

describe("Estúdio liberado para as alunas (D193)", () => {
  test("MVF_ESTUDIO: padrão = todas; prévia e desligado; demo sempre; sem sessão/sem acesso nunca", () => {
    assert.equal(readStudioRelease({}), "todas");
    assert.equal(readStudioRelease({ MVF_ESTUDIO: "equipe" }), "equipe");
    assert.equal(readStudioRelease({ MVF_ESTUDIO: "desligado" }), "desligado");
    assert.equal(readStudioRelease({ MVF_ESTUDIO: "qualquer" }), "todas");
    const member = { kind: "member", staff: false } as const;
    assert.deepEqual(decideStudio(member, "todas"), { scope: "publicado" }, "aluna real: só produtos oficiais aprovados");
    assert.deepEqual(decideStudio({ kind: "member", staff: true }, "todas"), { scope: "publicado" }, "equipe também só vê oficiais aprovados");
    assert.equal(decideStudio(member, "equipe"), null);
    assert.deepEqual(decideStudio({ kind: "member", staff: true }, "equipe"), { scope: "publicado" });
    assert.equal(decideStudio({ kind: "member", staff: true }, "desligado"), null);
    assert.deepEqual(decideStudio({ kind: "demo" }, "desligado"), { scope: "completo" });
    assert.equal(decideStudio({ kind: "other" }, "todas"), null);
  });

  test("telas do Estúdio usam o portão real (studioAccess), nunca DemoModule nem lista de e-mails", () => {
    for (const f of ["page.tsx", "roteiros/page.tsx", "animar/page.tsx", "personagem/page.tsx"]) {
      const src = readFileSync(`src/app/(app)/estudio-ia/${f}`, "utf8");
      assert.match(src, /<StudioGate>/, f);
      assert.doesNotMatch(src, /DemoModule|canPreviewModules|MVF_PREVIEW_MODULES/, f);
    }
    const gate = readFileSync("src/lib/studio-ai/access.ts", "utf8");
    assert.match(gate, /^import "server-only";/);
    assert.match(gate, /await getViewer\(\)/);
    assert.match(readFileSync("src/lib/products/access.ts", "utf8"), /studioAccess\(\)/);
    // D198: Vídeos Virais não leva ao Estúdio (“Modelar vídeo” abre o pop-up da PostIQ).
    assert.doesNotMatch(readFileSync("src/app/(app)/videos-virais/page.tsx", "utf8"), /studioAccess/);
  });

  test("componentes do Estúdio usam o estado do Estúdio (memória da sessão), nunca o da demo direto", () => {
    for (const f of readdirSync("src/components/estudio").filter((x) => x.endsWith(".tsx"))) {
      const src = readFileSync(join("src/components/estudio", f), "utf8");
      assert.doesNotMatch(src, /\buseDemo\(\)/, f);
      assert.doesNotMatch(src, /\b(localStorage|sessionStorage)\./, f);
    }
    const store = readFileSync("src/components/estudio/studio-store.tsx", "utf8");
    assert.match(store, /initialDemoState\(\{ posts: \[\] \}\)/, "a sessão real começa vazia (sem exemplos)");
    assert.match(readFileSync("src/app/(app)/layout.tsx", "utf8"), /<StudioSessionProvider>/);
  });

  test("requestId: só UUID; ausente = o servidor gera", () => {
    const base = { mode: "dez", brief: brief(), viralId: null };
    assert.equal(parseScriptInput(base)?.requestId, null);
    const id = "3f2b8c1e-4d5a-4b6c-8d7e-9f0a1b2c3d4e";
    assert.equal(parseScriptInput({ ...base, requestId: id })?.requestId, id);
    assert.equal(parseScriptInput({ ...base, requestId: "nao-e-uuid" }), null);
    assert.equal(parseScriptInput({ ...base, requestId: 42 }), null);
  });
});

describe("Limitador injetado (D193): reserva antes, fecha depois com o resultado (sem texto)", () => {
  const limits = { perMinute: 4, perDay: 40 };
  const fake = (code?: string) => {
    const log: UsageOutcome[] = [];
    let calls = 0;
    const limiter: Limiter = {
      async acquire() {
        calls++;
        if (code) return { ok: false, code: code as "limite_dia" };
        return { ok: true, release: async (o) => void log.push(o) };
      },
    };
    return { limiter, log, calls: () => calls };
  };

  test("recusa do banco: nenhuma chamada à IA e a mensagem certa", async () => {
    for (const code of ["limite_dia", "duplicado", "limite_global", "pausa_provedor", "desligado"]) {
      const f = fake(code);
      let called = 0;
      const r = await runGeneration("x", dez(), limits, async () => (called++, { ok: true, text: "" }), f.limiter);
      assert.deepEqual(r, { ok: false, code });
      assert.equal(called, 0, code);
    }
  });

  test("sucesso e falha fecham a reserva com status, código e quantidade válida (nunca o texto)", async () => {
    const ok = fake();
    const angles = requestedAngles(dez());
    assert.equal((await runGeneration("x", dez(), limits, async () => ({ ok: true, text: answer(angles) }), ok.limiter)).ok, true);
    assert.equal(ok.log.length, 1);
    assert.equal(ok.log[0].status, "ok");
    assert.equal(ok.log[0].valid, angles.length);
    assert.deepEqual(Object.keys(ok.log[0]).sort(), ["code", "ms", "status", "valid"]);
    const bad = fake();
    await runGeneration("x", dez(), limits, async () => ({ ok: false, error: "budget" }), bad.limiter);
    assert.deepEqual([bad.log[0].status, bad.log[0].code], ["erro", "budget"], "erro do provedor registrado para a pausa automática");
    const thrown = fake();
    await assert.rejects(runGeneration("x", dez(), limits, async () => { throw new Error("rede"); }, thrown.limiter));
    assert.equal(thrown.log[0].status, "erro", "exceção também fecha a reserva");
  });

  test("falha ao registrar o fechamento nunca derruba a resposta da aluna", async () => {
    const limiter: Limiter = { acquire: async () => ({ ok: true, release: async () => { throw new Error("banco"); } }) };
    const r = await runGeneration("x", dez(), limits, async () => ({ ok: true, text: answer(requestedAngles(dez())) }), limiter);
    assert.equal(r.ok, true);
  });
});

describe("Estúdio IA: produto de exemplo nunca chega a conta real (validação em produção, D193)", () => {
  test("Marketplace só envia ao Estúdio o que ele aceita; o Estúdio ignora produto fora do próprio catálogo", () => {
    const actions = readFileSync("src/components/marketplace/use-product-actions.ts", "utf8");
    assert.match(actions, /studioFor = useCallback\(\(p: Product\) => studioAvailable && \(!officialOnly \|\| isApprovedOfficial\(p\)\)/);
    assert.equal((actions.match(/!studioFor\(p\)\) return;/g) ?? []).length, 2, "roteiro e animador");
    for (const f of ["product-detail.tsx", "my-products.tsx"]) assert.match(readFileSync(join("src/components/marketplace", f), "utf8"), /studioFor\(p\)/, f);
    assert.match(readFileSync("src/lib/products/access.ts", "utf8"), /studioOfficialOnly: true/);
    assert.match(readFileSync("src/components/estudio/recording-tool.tsx", "utf8"), /seed\.product && productCatalog\.get\(seed\.product\.id\)/);
    assert.match(readFileSync("src/components/estudio/animation-tool.tsx", "utf8"), /seed\.product && studioCatalog\.get\(seed\.product\.id\)/);
  });
});
