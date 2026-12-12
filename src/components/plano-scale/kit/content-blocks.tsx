"use client";

import { Camera, Clapperboard, ExternalLink, Hand, Info, Mic, MessageCircleHeart, Sparkles, Tags, Video } from "lucide-react";
import type { ItemView, PlacedBlock } from "@/lib/plano-scale/types";
import { activeProduct, type VideoStructure } from "@/lib/plano-scale/workspace";
import { categoriesWithoutRow, formatChips, numiProducts, postIqLink, productsForCategories } from "@/lib/plano-scale/content-kit";
import { POSTIQ } from "@/config/postiq";
import { cn } from "@/lib/cn";
import { LessonRefCard } from "./lesson-ref";
import { nowIso, usePlanUi, type StudioHandoff } from "./plan-context";
import { Chip } from "./profile-editors";
import { EmptyNote, Panel, TaskCard, ToolLink } from "./workbench";

const tasksOf = (b: PlacedBlock) => b.items.filter((i) => i.taskId);
const itemOf = (b: PlacedBlock, key: string) => b.items.find((i) => i.key === key);

function Chips({ items }: { items: string[] }) {
  return (
    <ul className="flex flex-wrap gap-1.5">
      {items.map((c) => (
        <li key={c} className="rounded-full border border-line bg-card px-2.5 py-1 text-xs font-medium text-fg">
          {c}
        </li>
      ))}
    </ul>
  );
}

/** Envio do produto escolhido ao Estúdio (só o que está cadastrado / o nome que ela escreveu). */
export function useStudioHandoff(from: string): StudioHandoff {
  const { workspace, aiProfile, env } = usePlanUi();
  const chosen = activeProduct(workspace, aiProfile);
  const target = aiProfile ? "animar" : "roteiros";
  if (chosen?.source === "marketplace" && env.studioSeeds[chosen.productId]) return { target, from, product: env.studioSeeds[chosen.productId] };
  return { target, from, ...(chosen ? { productName: chosen.name.slice(0, 60) } : {}) };
}

/* ---------------------------------- B17 Categorias ---------------------------------- */

export function CategoriesBlock({ block }: { block: PlacedBlock }) {
  const { input, env } = usePlanUi();
  const groups = block.items.filter((i) => i.group);
  const tip = itemOf(block, "dica");
  const missing = categoriesWithoutRow(input);
  const related = productsForCategories(input, env.products);
  const viralMatch = (input.categorias ?? []).some((c) => env.viralCategories.includes(c));
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">{itemOf(block, "intro")?.text}: o que funciona em vídeo nas categorias que você escolheu.</p>
      <div className="grid gap-2.5 sm:grid-cols-2">
        {groups.map((g) => (
          <Panel key={g.key} title={g.group!} icon={<Tags aria-hidden className="size-4 text-accent" />}>
            <Chips items={formatChips(g.text)} />
          </Panel>
        ))}
      </div>
      {missing.length ? <EmptyNote>{`${missing.join(" e ")}: o método ainda não tem uma linha própria nesta tabela. A equipe vai completar.`}</EmptyNote> : null}
      {tip ? <p className="rounded-xl bg-blush px-3 py-2.5 text-sm text-fg">{tip.text}</p> : null}

      {env.tools.marketplace || env.tools.virais ? (
        <Panel title="Explorar no app">
          {related.length ? (
            <ul className="space-y-1.5">
              {related.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span className="min-w-0 break-words text-fg">
                    {p.name}
                    {p.origin === "demonstrativo" ? <span className="ml-1.5 text-xs text-muted">(demonstrativo)</span> : null}
                  </span>
                  <ToolLink href={`/marketplace/${p.id}`} fromBlock={block.blockId}>
                    Ver produto
                  </ToolLink>
                </li>
              ))}
            </ul>
          ) : env.tools.marketplace ? (
            <EmptyNote>Ainda não há produtos do Marketplace cadastrados com essas categorias.</EmptyNote>
          ) : null}
          {env.tools.virais ? (
            <div className="space-y-1.5">
              {viralMatch ? null : <EmptyNote>Os Vídeos Virais ainda não estão separados por categoria. Veja a biblioteca completa.</EmptyNote>}
              <ToolLink href="/videos-virais" fromBlock={block.blockId}>
                Ver Vídeos Virais
              </ToolLink>
            </div>
          ) : null}
        </Panel>
      ) : null}
    </div>
  );
}

/* ------------------------------------- B18 NUMI ------------------------------------- */

export function NumiBlock({ block }: { block: PlacedBlock }) {
  const { env } = usePlanUi();
  const text = itemOf(block, "texto")?.text;
  const lesson = itemOf(block, "aula")?.lesson;
  const products = numiProducts(env.products);
  return (
    <div className="space-y-3">
      {text ? <p className="text-[0.95rem] leading-relaxed text-fg">{text}</p> : null}
      {lesson ? <LessonRefCard lesson={lesson} returnAnchor={`bloco-${block.blockId}`} /> : null}
      {products.length ? (
        <div className="flex flex-wrap gap-2">
          {products.map((p) => (
            <ToolLink key={p.id} href={`/marketplace/${p.id}`} fromBlock={block.blockId}>
              {p.name}
            </ToolLink>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/* ------------------------------ B19 Estrutura do vídeo ------------------------------ */

const STRUCTURES: { id: VideoStructure; title: string; icon: React.ReactNode; taskKey: string; parts: { label: string; detail: string }[] }[] = [
  {
    id: "falado",
    title: "Vídeo falado",
    icon: <Mic aria-hidden className="size-4 text-accent" />,
    taskKey: "1",
    parts: [
      { label: "Gancho", detail: "Ação + frase nos primeiros 3 segundos" },
      { label: "Conteúdo", detail: "Como amiga indicando" },
      { label: "Chamada", detail: "Natural, para o carrinho laranja" },
    ],
  },
  {
    id: "broll_pov",
    title: "B-roll ou POV",
    icon: <Clapperboard aria-hidden className="size-4 text-accent" />,
    taskKey: "2",
    parts: [
      { label: "Gancho", detail: "Na tela ou visual" },
      { label: "Música", detail: "Com música" },
      { label: "Fala", detail: "Não precisa falar" },
    ],
  },
];

export function VideoStructureBlock({ block }: { block: PlacedBlock }) {
  const { workspace, updateWorkspace, aiProfile } = usePlanUi();
  const extra = itemOf(block, "extra");
  const caption = itemOf(block, "3");
  const start = workspace.content.startWith;
  const studio = useStudioHandoff("Seu plano · Estrutura do vídeo (B19)");
  return (
    <div className="space-y-4">
      {extra?.taskId ? (
        <TaskCard item={extra} label="Comece por aqui · tarefa extra" returnTo={block.blockId}>
          <p className="text-xs text-muted">É um treino: não precisa postar.</p>
          {aiProfile ? <p className="text-xs text-muted">No perfil 100% IA, a forma de fazer este treino ainda vai ser validada pela equipe.</p> : null}
        </TaskCard>
      ) : null}

      <div role="group" aria-label="Por qual estrutura você quer começar?" className="space-y-1.5">
        <p className="text-sm font-medium text-fg">Por qual você quer começar?</p>
        <div className="flex flex-wrap gap-2">
          {STRUCTURES.map((s) => (
            <Chip key={s.id} active={start === s.id} onClick={() => void updateWorkspace({ type: "content-start", startWith: start === s.id ? null : s.id, at: nowIso() })}>
              {s.title}
            </Chip>
          ))}
        </div>
        <p className="text-xs text-muted">É só para destacar. Os dois continuam no seu plano.</p>
      </div>

      <div className="grid gap-2.5 md:grid-cols-2">
        {STRUCTURES.map((s) => {
          const task = itemOf(block, s.taskKey);
          return (
            <section key={s.id} aria-label={s.title} className={cn("min-w-0 space-y-3 rounded-2xl border p-3.5", start === s.id ? "border-brand bg-blush/50" : "border-line bg-card")}>
              <h3 className="flex items-center gap-2 text-sm font-semibold text-fg">
                {s.icon}
                {s.title}
              </h3>
              <ol className="grid gap-1.5" aria-label={`Partes do ${s.title}`}>
                {s.parts.map((p, k) => (
                  <li key={p.label} className="flex items-start gap-2.5 rounded-xl bg-card px-2.5 py-2">
                    <span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-full border border-brand text-xs font-semibold text-accent">
                      {k + 1}
                    </span>
                    <span className="min-w-0 text-sm">
                      <span className="font-semibold text-fg">{p.label}: </span>
                      <span className="text-fg">{p.detail}</span>
                    </span>
                  </li>
                ))}
              </ol>
              {task ? <TaskCard item={task} returnTo={block.blockId} /> : null}
            </section>
          );
        })}
      </div>

      {caption ? (
        <Panel title="Legenda" icon={<MessageCircleHeart aria-hidden className="size-4 text-accent" />}>
          <TaskCard item={caption} returnTo={block.blockId} />
        </Panel>
      ) : null}

      <ContentShortcuts block={block} studio={studio} />
    </div>
  );
}

/** Atalhos de conteúdo (Virais e Estúdio), só quando existem para esta pessoa. */
export function ContentShortcuts({ block, studio }: { block: PlacedBlock; studio: StudioHandoff }) {
  const { canGo, workspace, aiProfile } = usePlanUi();
  const studioHref = studio.target === "animar" ? "/estudio-ia/animar" : "/estudio-ia/roteiros";
  if (!canGo("/videos-virais") && !canGo(studioHref)) return null;
  const chosen = activeProduct(workspace, aiProfile);
  return (
    <Panel title="Ferramentas do app" icon={<Sparkles aria-hidden className="size-4 text-accent" />}>
      <div className="flex flex-wrap gap-2">
        <ToolLink href="/videos-virais" fromBlock={block.blockId}>
          Ver vídeos que já venderam
        </ToolLink>
        <ToolLink href={studioHref} fromBlock={block.blockId} studio={studio}>
          {studio.target === "animar" ? "Abrir o Animador no Estúdio" : "Montar um roteiro no Estúdio"}
        </ToolLink>
      </div>
      <p className="text-xs text-muted">
        {chosen ? `Leva o produto “${chosen.name}” (só o nome e a ficha cadastrada). ` : "Escolha um produto no B14 ou B15 para levar junto. "}
        Usar as ferramentas não marca nenhuma tarefa. Modele, não copie.
      </p>
    </Panel>
  );
}

/* --------------------------------- B21 Jeito de aparecer --------------------------------- */

const FORMAT_META: Record<string, { icon: React.ReactNode; chips: string[] }> = {
  rosto: { icon: <Camera aria-hidden className="size-4 text-accent" />, chips: ["Olhe para a câmera", "Perto de uma janela", "Produto visível"] },
  "terceira-pessoa": { icon: <Hand aria-hidden className="size-4 text-accent" />, chips: ["Estrutura do vídeo falado", "Mãos, textura e produto", "Sua voz conduz"] },
  "broll-pov": { icon: <Video aria-hidden className="size-4 text-accent" />, chips: ["Takes de 5 a 7 segundos", "Você com o produto", "Dor ou desejo", "Uso", "Texto na tela", "Música"] },
};

export function AppearBlock({ block }: { block: PlacedBlock }) {
  const tasks = tasksOf(block);
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">{tasks.length === 1 ? "O formato que você escolheu na triagem:" : `Os ${tasks.length} formatos que você escolheu na triagem:`}</p>
      <div className="grid gap-2.5 md:grid-cols-2">
        {tasks.map((t) => (
          <Panel key={t.taskId} title={t.group ?? ""} icon={FORMAT_META[t.key]?.icon}>
            <Chips items={FORMAT_META[t.key]?.chips ?? []} />
            <TaskCard item={t} returnTo={block.blockId} />
          </Panel>
        ))}
      </div>
    </div>
  );
}

/* ---------------------------------- B22 Perfil 100% IA ---------------------------------- */

export function AiProfileBlock({ block }: { block: PlacedBlock }) {
  const tasks = tasksOf(block);
  const tutorial = itemOf(block, "postiq-tutorial")?.lesson;
  const link = postIqLink(POSTIQ);
  return (
    <div className="space-y-4">
      <Panel title="PostIQ" icon={<Sparkles aria-hidden className="size-4 text-accent" />}>
        {link ? (
          <a href={link} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-brand px-4 text-sm font-semibold text-paper hover:bg-brand-hover">
            Abrir a PostIQ
            <ExternalLink aria-hidden className="size-4" />
          </a>
        ) : (
          <EmptyNote>O link oficial e o passo a passo da PostIQ ainda vão ser cadastrados pela equipe.</EmptyNote>
        )}
        <p className="text-xs text-muted">A PostIQ é uma ferramenta de fora do app. O app não envia nada para ela e não publica por você.</p>
        {tutorial ? <LessonRefCard lesson={tutorial} returnAnchor={`bloco-${block.blockId}`} /> : null}
      </Panel>
      <ol className="space-y-2.5">
        {tasks.map((t: ItemView, k) => (
          <li key={t.taskId}>
            <TaskCard item={t} label={`Passo ${k + 1} de ${tasks.length}`} returnTo={block.blockId}>
              {t.key === "5" ? (
                <p className="flex items-start gap-2 text-xs text-muted">
                  <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
                  Todo vídeo gerado por IA precisa do aviso ligado.
                </p>
              ) : null}
            </TaskCard>
          </li>
        ))}
      </ol>
    </div>
  );
}

