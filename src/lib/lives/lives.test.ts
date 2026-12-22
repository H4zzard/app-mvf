/** Lives da Tribo (D202): quem vê, quem entra, validação da Gestão e fronteiras de segurança. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  applyLiveInput,
  applyOfferInput,
  canEnterLives,
  checkThumb,
  liveNow,
  livesForViewer,
  liveWhen,
  newLive,
  parseLivesConfig,
  type LiveEntry,
  type LivesConfig,
} from "./rules.ts";

const read = (p: string) => readFileSync(fileURLToPath(new URL(`../../../${p}`, import.meta.url)), "utf8");
const thumb = (id: string) => ({ key: `lives/${id}-0123456789abcdef.jpg`, width: 1280, height: 720 });
const entry = (id: string, over: Partial<LiveEntry> = {}): LiveEntry => ({
  ...newLive(id),
  visible: true,
  title: `Live ${id}`,
  thumb: thumb(id),
  streamUrl: "https://meet.example.com/x",
  ...over,
});
const config = (lives: LiveEntry[]): LivesConfig => ({ schema: 1, revision: 3, updatedAt: null, offer: { url: "https://pay.example.com/scale", note: "" }, lives });

const A = "lv-aaaaaaaaaaaa";
const B = "lv-bbbbbbbbbbbb";
const C = "lv-cccccccccccc";

test("todas veem as lives; só a turma SCALE e a equipe recebem os links", () => {
  const c = config([entry(A, { status: "ao_vivo" }), entry(B, { status: "encerrada", replayUrl: "https://video.example.com/r" })]);
  const outside = livesForViewer(c, canEnterLives({ turma: "mvf", staff: false }));
  assert.equal(outside.length, 2);
  assert.ok(outside.every((l) => l.locked && l.enterUrl === null && l.replayUrl === null));
  assert.doesNotMatch(JSON.stringify(outside), /example\.com\/(x|r)/);
  const scale = livesForViewer(c, canEnterLives({ turma: "scale", staff: false }));
  assert.equal(scale[0].enterUrl, "https://meet.example.com/x");
  assert.equal(scale[1].replayUrl, "https://video.example.com/r");
  assert.equal(scale[1].enterUrl, null);
  assert.equal(canEnterLives({ turma: null, staff: true }), true);
  assert.equal(canEnterLives({ turma: null, staff: false }), false);
});

test("ordem: ao vivo, próximas (mais perto primeiro), encerradas (mais recente primeiro); escondida ou sem thumb não aparece", () => {
  const c = config([
    entry(A, { status: "agendada", date: "2027-01-20", time: "20:00" }),
    entry(B, { status: "agendada", date: "2027-01-10", time: "20:00" }),
    entry(C, { status: "ao_vivo" }),
    entry("lv-dddddddddddd", { status: "encerrada", date: "2026-12-01" }),
    entry("lv-eeeeeeeeeeee", { status: "encerrada", date: "2026-12-15" }),
    entry("lv-ffffffffffff", { visible: false }),
    entry("lv-000000000000", { thumb: null }),
  ]);
  assert.deepEqual(
    livesForViewer(c, true).map((l) => l.id),
    [C, B, A, "lv-eeeeeeeeeeee", "lv-dddddddddddd"],
  );
  assert.deepEqual(liveNow(c), { id: C, title: `Live ${C}` });
  assert.equal(liveNow(config([entry(A)])), null);
});

test("leitura falha fechada: visível sem thumb/título fica escondida; ao vivo sem link volta a agendada; link só https", () => {
  const c = parseLivesConfig({
    schema: 1,
    revision: 2,
    offer: { url: "javascript:alert(1)", note: "  Desconto  de aluna " },
    lives: [
      { id: A, visible: true, status: "ao_vivo", title: "Oi live", thumb: thumb(A), streamUrl: "http://inseguro.com" },
      { id: B, visible: true, status: "agendada", title: "Sem thumb" },
      { id: C, visible: true, status: "agendada", title: "Thumb de outra", thumb: thumb(A) },
      { id: "x", visible: true },
      { id: A, visible: true },
    ],
  });
  assert.equal(c.offer.url, null);
  assert.equal(c.offer.note, "Desconto de aluna");
  assert.equal(c.lives.length, 3);
  assert.equal(c.lives[0].status, "agendada");
  assert.equal(c.lives[0].streamUrl, null);
  assert.equal(c.lives[1].visible, false);
  assert.equal(c.lives[2].thumb, null);
  assert.equal(c.lives[2].visible, false);
  assert.deepEqual(parseLivesConfig("lixo").lives, []);
});

test("Gestão: mostrar exige título e thumb; ao vivo exige link; data/hora e links validados", () => {
  const base = { visible: false, status: "agendada", title: "", description: "", date: "", time: "", streamUrl: "", replayUrl: "" };
  const empty = newLive(A);
  assert.ok(applyLiveInput(empty, base).ok);
  const bad = applyLiveInput(empty, { ...base, visible: true, status: "ao_vivo", time: "25:00", replayUrl: "ftp://x" });
  assert.ok(!bad.ok);
  const msgs = bad.ok ? [] : bad.errors.join(" ");
  for (const m of [/título/, /miniatura/, /Ao vivo agora/, /Hora inválida/, /gravação/]) assert.match(String(msgs), m);
  const ok = applyLiveInput({ ...empty, thumb: thumb(A) }, { ...base, visible: true, status: "ao_vivo", title: "  Live   de quinta ", date: "2027-01-14", time: "20:00", streamUrl: "https://youtube.com/live/x" });
  assert.ok(ok.ok);
  if (ok.ok) {
    assert.equal(ok.live.title, "Live de quinta");
    assert.equal(ok.live.id, A);
  }
  assert.equal(liveWhen({ date: "2027-01-14", time: "20:00" }), "quinta, 14 jan · 20h00 (Brasília)");
  assert.equal(liveWhen({ date: null, time: null }), null);
});

test("convite do SCALE: link https ou vazio; texto curto sem HTML; thumb 16:9 conferida", () => {
  assert.deepEqual(applyOfferInput({ url: "", note: "" }), { ok: true, offer: { url: null, note: "" } });
  assert.equal(applyOfferInput({ url: "http://x.com", note: "" }).ok, false);
  assert.equal(applyOfferInput({ url: "https://pay.kiwify.com.br/abc", note: "<b>" }).ok, false);
  assert.equal(checkThumb(100_000, { mime: "image/jpeg", width: 1280, height: 720 }), null);
  assert.match(String(checkThumb(100_000, { mime: "image/jpeg", width: 1000, height: 1000 })), /16:9/);
  assert.match(String(checkThumb(100_000, { mime: "image/jpeg", width: 320, height: 180 })), /borrada/);
  assert.match(String(checkThumb(4 * 1024 * 1024, { mime: "image/jpeg", width: 1280, height: 720 })), /3 MB/);
});

test("fronteiras: Actions reautorizam no servidor; só admin altera o convite; tela da aluna não importa o servidor", () => {
  const actions = read("src/app/(gestao)/gestao/lives/actions.ts");
  const exported = [...actions.matchAll(/export async function (\w+)/g)].map((m) => m[1]);
  assert.ok(exported.length >= 6);
  for (const name of exported) {
    const body = actions.slice(actions.indexOf(`export async function ${name}`)).split(/\nexport async function /)[0];
    assert.match(body, /await staffWith\("content:(edit|publish)"\)/, name);
  }
  assert.match(actions.slice(actions.indexOf("liveOfferSaveAction")), /staffWith\("content:publish"\)/);
  for (const p of ["src/components/lives/lives-board.tsx", "src/components/lives/live-thumb.tsx"]) {
    const src = read(p);
    assert.doesNotMatch(src, /lives\/server|supabase|localStorage|streamUrl/, p);
  }
  // A página da Tribo só manda cards passados por livesForViewer (com a decisão de acesso do servidor).
  const page = read("src/app/(app)/comunidade/page.tsx");
  assert.match(page, /livesForViewer\(config, canEnterLives\(me\.me\)\)/);
  assert.doesNotMatch(page, /config\.lives/);
  assert.match(read("src/app/(app)/lives/page.tsx"), /redirect\("\/comunidade\?canal=lives"\)/);
  // Selo AO VIVO pisca só com movimento permitido (a regra global de “reduzir movimento” para a animação).
  assert.match(read("src/app/globals.css"), /@keyframes mvf-live-blink/);
});
