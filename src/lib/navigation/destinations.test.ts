import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import {
  DESTINATIONS,
  DESTINATION_IDS,
  EVOLUTION_LINKS,
  FOCUS_ROUTE_PREFIXES,
  HELP_LINKS,
  PROFILE_AREA_LINKS,
  destinationForPath,
  isAppNavHidden,
} from "./destinations.ts";

const APP = "src/app/(app)";
const read = (p: string) => readFileSync(p, "utf8");

/** Rotas de primeiro nível da área da aluna (uma pasta com page.tsx por rota). */
function appRoutes(): string[] {
  return readdirSync(APP)
    .filter((d) => statSync(join(APP, d)).isDirectory() && existsSync(join(APP, d, "page.tsx")))
    .map((d) => `/${d}`);
}

/** Converte um href (com query) no arquivo de página do App Router. */
function pageFileFor(href: string): string {
  const path = href.split(/[?#]/)[0];
  return join(APP, path, "page.tsx");
}

test("menu com exatamente as sete abas, na ordem autorizada (D190; Tribo no lugar de Aulas, D202)", () => {
  assert.deepEqual(DESTINATION_IDS, ["inicio", "plano", "tribo", "estudio", "produtos", "virais", "perfil"]);
  assert.deepEqual(
    DESTINATIONS.map((d) => d.fullLabel),
    ["Início", "Meu Plano", "Tribo", "Estúdio IA", "Produtos", "Vídeos Virais", "Perfil"],
  );
  assert.deepEqual(DESTINATIONS.map((d) => d.href), ["/inicio", "/meu-plano", "/comunidade", "/estudio-ia", "/marketplace", "/videos-virais", "/perfil"]);
  // As abas do protótipo da Dani continuam na mesma ordem relativa; a 3ª (Aulas) virou Tribo por pedido do operador (D202).
  const proto = readFileSync("MVF_REDESIGN_DANI/prototipo-plano-mvf.html", "utf8");
  const nav = proto.slice(proto.indexOf('<nav class="tabs"'), proto.indexOf("</nav>", proto.indexOf('<nav class="tabs"')));
  const protoLabels = [...nav.matchAll(/<\/span>([^<]+)<\/button>/g)].map((m) => m[1].trim());
  assert.deepEqual(
    protoLabels.map((l) => (l === "Aulas" ? "Tribo" : l)),
    DESTINATIONS.filter((d) => d.id !== "produtos" && d.id !== "virais").map((d) => d.label),
  );
});

test("sete abas cabem sem rolagem: grade de 7 colunas iguais e rótulo compacto abaixo de 400 px", () => {
  const css = read("src/app/globals.css");
  assert.match(css, /\.dani \.tabs\.tabs-7 \{[^}]*grid-template-columns: repeat\(7, minmax\(0, 1fr\)\);/);
  assert.match(read("src/components/layout/bottom-nav.tsx"), /className="tabs tabs-7 /);
  assert.equal(DESTINATIONS.find((d) => d.id === "estudio")?.compactLabel, "Estúdio");
  assert.equal(DESTINATIONS.find((d) => d.id === "virais")?.label, "Virais");
});

test("não existe menu Mais (nem destino, nem folha, nem botão)", () => {
  assert.ok(!DESTINATIONS.some((d) => /mais|more/i.test(d.id) || /^mais$/i.test(d.label)));
  const nav = read("src/components/layout/bottom-nav.tsx");
  const shell = read("src/components/layout/app-shell.tsx");
  assert.doesNotMatch(nav, /MoreSheet|onOpenMore|>\s*Mais\s*</);
  assert.doesNotMatch(shell, /MoreSheet|moreOpen/);
  assert.doesNotMatch(read("src/config/navigation.ts"), /MOBILE_PRIMARY_IDS/);
  assert.match(nav, /className="tabs/);
});

test("cada destino abre uma página real e fica ativo na própria página", () => {
  for (const d of DESTINATIONS) {
    assert.ok(existsSync(pageFileFor(d.href)), `${d.id}: página ${d.href} não existe`);
    assert.equal(destinationForPath(d.href)?.id, d.id);
  }
});

test("estado ativo nas subrotas", () => {
  const cases: Record<string, string> = {
    "/aulas/l-roteiro": "perfil",
    "/aulas": "perfil",
    "/meu-plano/etapa/t-j-perfil-abrir": "plano",
    "/onboarding": "plano",
    "/estudio-ia/personagem": "estudio",
    "/estudio-ia/animar": "estudio",
    "/estudio-ia/roteiros": "estudio",
    "/videos-virais": "virais",
    "/marketplace": "produtos",
    "/marketplace/p-serum": "produtos",
    "/minhas-vendas": "produtos",
    "/comunidade": "tribo",
    "/lives": "tribo",
    "/ranking": "perfil",
    "/recompensas": "perfil",
    "/desafios": "perfil",
    "/conquistas": "perfil",
    "/suporte": "perfil",
    "/regras-faq": "perfil",
    "/admin": "perfil",
    "/materiais": "perfil",
    "/inicio?x=1": "inicio",
  };
  for (const [path, id] of Object.entries(cases)) assert.equal(destinationForPath(path)?.id, id, path);
  // Prefixo parecido não conta como subrota.
  assert.equal(destinationForPath("/aulas-extra"), undefined);
  assert.equal(destinationForPath("/login"), undefined);
  assert.equal(destinationForPath("/gestao"), undefined);
});

test("nenhuma rota da aluna fica sem destino (nada escondido sem entrada)", () => {
  for (const route of appRoutes()) assert.ok(destinationForPath(route), `rota sem destino: ${route}`);
});

test("Perfil leva a Desafios, Ranking, Conquistas e Recompensas", () => {
  assert.deepEqual(EVOLUTION_LINKS.map((l) => l.href), ["/desafios", "/ranking", "/conquistas", "/recompensas"]);
  for (const l of EVOLUTION_LINKS) {
    assert.ok(existsSync(pageFileFor(l.href)), l.href);
    assert.equal(destinationForPath(l.href)?.id, "perfil");
  }
  const profile = read("src/components/extras/profile-view.tsx");
  assert.match(profile, /EVOLUTION_LINKS/);
  assert.match(profile, /HELP_LINKS/);
});

test("Tribo virou aba e Aulas foi para o Perfil (D202), com as mesmas rotas", () => {
  assert.deepEqual(PROFILE_AREA_LINKS.map((l) => [l.label, l.href]), [["Aulas", "/aulas"]]);
  for (const l of PROFILE_AREA_LINKS) {
    assert.ok(existsSync(pageFileFor(l.href)), l.href);
    assert.equal(destinationForPath(l.href)?.id, "perfil");
  }
  for (const r of ["/minhas-vendas", "/lives", "/marketplace", "/videos-virais"]) assert.ok(existsSync(pageFileFor(r)), r);
  assert.match(read("src/components/extras/profile-view.tsx"), /PROFILE_AREA_LINKS\.map/);
});

test("Produtos e Vídeos Virais abrem sem modo demo: telas reais com portão no servidor (catálogo oficial)", () => {
  const nav = read("src/config/navigation.ts");
  assert.match(nav, /id: "marketplace",[\s\S]*?status: "available"/);
  assert.match(nav, /id: "videos-virais",[\s\S]*?status: "available"/);
  assert.match(read("src/app/(app)/marketplace/layout.tsx"), /marketplaceAccess\(\)/);
  assert.match(read("src/app/(app)/videos-virais/page.tsx"), /viralCardsFor\(viewer\.kind\)/);
  assert.doesNotMatch(read("src/app/(app)/videos-virais/page.tsx"), /DemoModule/);
});

test("Suporte, FAQ e Regras: links para páginas existentes e seções válidas", () => {
  const labels = HELP_LINKS.map((l) => l.label);
  assert.deepEqual(labels, ["Central de ajuda", "Perguntas frequentes", "Regras da plataforma", "Orientações de acesso"]);
  for (const l of HELP_LINKS) assert.ok(existsSync(pageFileFor(l.href)), l.href);
  const rules = read("src/components/extras/rules-faq-view.tsx");
  for (const l of HELP_LINKS) {
    const secao = new URL(l.href, "http://x").searchParams.get("secao");
    if (secao && secao !== "regras" && secao !== "faq") assert.match(read("src/demo/rules.ts"), new RegExp(`\\b${secao}:`), secao);
  }
  assert.match(rules, /useSearchParams\(\)\.get\("secao"\)/);
});

test("Vídeos Virais: atalho direto no Início e no Estúdio (sem 4º gerador)", () => {
  assert.match(read("src/components/dashboard/quick-access.tsx"), /navId: "videos-virais"/);
  assert.match(read("src/components/dashboard/dashboard-view.tsx"), /<ToolShortcuts \/>/);
  const hub = read("src/components/estudio/studio-hub.tsx");
  assert.match(hub, /href="\/videos-virais"/);
  assert.match(hub, /Explorar vídeos virais/);
  assert.equal((hub.match(/href: "\/estudio-ia\//g) ?? []).length, 3, "o Estúdio continua com exatamente três ferramentas");
});

test("rodapés de ajuda no Início e nas Aulas", () => {
  assert.match(read("src/components/dashboard/dashboard-view.tsx"), /<HelpFooter \/>/);
  assert.match(read("src/components/aulas/catalog-view.tsx"), /<HelpFooter title="Dúvidas para começar\?" \/>/);
});

test("compatibilidade: /mais redireciona para o Perfil", () => {
  assert.match(read("next.config.ts"), /\{ source: "\/mais", destination: "\/perfil", permanent: false \}/);
  assert.equal(destinationForPath("/mais")?.id, "perfil");
});

test("barra oculta no onboarding não concluído e nas rotas de foco", () => {
  assert.equal(isAppNavHidden("/onboarding", { hasProfile: false }), true);
  assert.equal(isAppNavHidden("/onboarding", { hasProfile: true }), false, "ajustar plano mantém a navegação");
  assert.equal(isAppNavHidden("/inicio", { hasProfile: false }), false);
  assert.equal(isAppNavHidden("/meu-plano/etapa/t-j-x", { hasProfile: true }), false);
  assert.ok(Array.isArray(FOCUS_ROUTE_PREFIXES));
  assert.match(read("src/components/layout/app-shell.tsx"), /isAppNavHidden\(/);
});

test("login, confirmação e /gestao ficam fora do App Shell (sem barra da aluna)", () => {
  const files = [
    ...readdirSync("src/app/(public)", { recursive: true }).map((f) => join("src/app/(public)", String(f))),
    ...readdirSync("src/app/(gestao)", { recursive: true }).map((f) => join("src/app/(gestao)", String(f))),
    ...readdirSync("src/app/auth", { recursive: true }).map((f) => join("src/app/auth", String(f))),
  ].filter((f) => f.endsWith(".tsx") && statSync(f).isFile());
  assert.ok(files.length > 0);
  for (const f of files) assert.doesNotMatch(read(f), /AppShell|BottomNav|SidebarNav/, f);
});

test("acessibilidade do menu: rótulo visível = nome, aba atual marcada, alvo ≥ 44 px, safe area", () => {
  const norm = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  for (const d of DESTINATIONS) assert.ok(norm(d.a11yLabel).includes(norm(d.label)), `${d.id}: “${d.a11yLabel}” não contém “${d.label}”`);
  const nav = read("src/components/layout/bottom-nav.tsx");
  assert.match(nav, /aria-current=\{item\.id === activeId \? "page" : undefined\}/);
  assert.match(nav, /\{item\.label\}/, "o texto visível é o nome da aba");
  assert.match(nav, /aria-label=\{item\.a11yLabel === item\.label \? undefined : item\.a11yLabel\}/);
  assert.match(nav, /env\(safe-area-inset-bottom\)/);
  // .tab da Dani: padding 6px + pílula 28px + gap 3px + rótulo 11px + 6px ≈ 57 px de altura (alvo ≥ 44 px);
  // em 320 px cada uma das 7 colunas tem ≈ 45 px de largura. Ícone 22 px; foco global 3 px em --accent-text.
  const css = read("src/app/dani.css");
  assert.match(css, /:where\(\.dani\) \.tab \{[^}]*padding:6px 2px;[^}]*font-size:11px;/);
  assert.match(css, /:where\(\.dani\) \.tab \.ico \{[^}]*width:44px;[^}]*height:28px;/);
});

test("botões fixos do Plano e do Estúdio ficam acima do menu inferior (≈ 75 px + safe area)", () => {
  // Menu da Dani: padding 6px + aba ≈ 59px + padding 10px ≈ 75 px acima da área segura; as barras fixas ficam a 5.25rem (84 px) + safe area.
  for (const f of ["src/components/plan/journey-step.tsx", "src/components/estudio/studio-ui.tsx", "src/components/comunidade/community-view.tsx"]) {
    assert.match(read(f), /bottom-\[calc\(5\.25rem\+env\(safe-area-inset-bottom\)\)\]/, f);
  }
});

test("jornada da Dani: quiz/vídeos em tela cheia; o mapa (/jornada/plano) mostra as abas e é do destino Plano", () => {
  assert.equal(isAppNavHidden("/jornada", { hasProfile: false }), true);
  assert.equal(isAppNavHidden("/jornada?passo=video-2", { hasProfile: true }), true);
  assert.equal(isAppNavHidden("/jornada/plano", { hasProfile: false }), false);
  assert.equal(isAppNavHidden("/jornada/plano?perfil=3&q11=nao", { hasProfile: false }), false);
  assert.equal(destinationForPath("/jornada/plano")?.id, "plano");
});
