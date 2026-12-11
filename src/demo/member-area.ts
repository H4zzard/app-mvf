/**
 * Fachada de COMPATIBILIDADE da área de membros sobre o catálogo central
 * (`src/lib/catalog`). Mantém os nomes usados pelas telas e testes anteriores;
 * os dados vêm de `src/content/catalogo-oficial.json` + aulas de exemplo.
 * Código novo deve usar `catalog` de `src/lib/catalog/index.ts` diretamente.
 */
import type { OnboardingProfile } from "@/types";
import { catalog } from "../lib/catalog/index.ts";
import type { CatalogApi } from "../lib/catalog/build.ts";

export const MEMBER_ASSETS = {
  banner: "/area-membros/banner-area-membros.jpg",
  logo: "/area-membros/logo-numi.jpg",
} as const;

export type RailId = string;

export interface MemberRail {
  id: RailId;
  title: string;
  subtitle: string;
}

export interface MemberModule {
  id: string;
  title: string;
  tagline: string;
  cover: string;
  railId: RailId;
  /** Aulas visíveis do módulo, na ordem do catálogo (oficiais ou de exemplo). */
  lessonIds: string[];
  href?: string;
}

/**
 * Visão da área de membros sobre UM catálogo. `onlyWithLessons`: área REAL (alunas) mostra só módulos
 * com aula oficial; módulo sem aula não aparece (nada de vitrine vazia nem aula de exemplo).
 */
export function memberArea(api: CatalogApi, opts: { onlyWithLessons?: boolean } = {}) {
  const toMember = (m: ReturnType<CatalogApi["modules"]>[number]): MemberModule => ({
    id: m.id,
    title: m.title,
    tagline: m.tagline,
    cover: m.cover,
    railId: m.railId,
    lessonIds: api.lessonsOfModule(m.id).map((l) => l.id),
    ...(m.href ? { href: m.href } : {}),
  });
  const modules: MemberModule[] = api
    .modules()
    .map(toMember)
    .filter((m) => !opts.onlyWithLessons || m.lessonIds.length > 0);
  const getModule = (id: string) => modules.find((m) => m.id === id);
  const modulesOfRail = (railId: RailId) => modules.filter((m) => m.railId === railId);
  const rails: MemberRail[] = api
    .rails()
    .filter((r) => modulesOfRail(r.id).length > 0)
    .map(({ id, title, subtitle }) => ({ id, title, subtitle }));
  return {
    rails,
    modules,
    getModule,
    modulesOfRail,
    moduleOfLesson(lessonId: string): MemberModule | undefined {
      const m = api.moduleOfLesson(lessonId);
      return m ? getModule(m.id) : undefined;
    },
    recommendModules(profile: OnboardingProfile | null | undefined, limit = 6): { modules: MemberModule[]; reason: string } {
      const r = api.recommendModules(profile, 99);
      return {
        modules: r.modules.map((m) => getModule(m.id)).filter((m): m is MemberModule => m !== undefined).slice(0, limit),
        reason: r.reason,
      };
    },
  };
}

export type MemberArea = ReturnType<typeof memberArea>;

const DEMO_AREA = memberArea(catalog);

export const MEMBER_RAILS: MemberRail[] = DEMO_AREA.rails;
export const MEMBER_MODULES: MemberModule[] = DEMO_AREA.modules;
export const getModule = DEMO_AREA.getModule;
export const moduleOfLesson = DEMO_AREA.moduleOfLesson;
export const modulesOfRail = DEMO_AREA.modulesOfRail;
export const recommendModules = DEMO_AREA.recommendModules;
