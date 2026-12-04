/**
 * Filtros, busca e ordenação dos módulos da demonstração. Funções puras.
 */
import type { Lesson } from "@/types";
import type { DemoProduct, ProductCategory } from "../../demo/products.ts";
import type { CommunityPost, SpaceId } from "../../demo/community.ts";
import type { LibraryCategoryId } from "../../demo/library.ts";
import { LIBRARY_CATEGORIES } from "../../demo/library.ts";

/** Normaliza para busca: minúsculas e sem acentos. */
export function normalizeSearch(text: string): string {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

export function matchesQuery(query: string, ...fields: string[]): boolean {
  const q = normalizeSearch(query);
  if (!q) return true;
  const haystack = normalizeSearch(fields.join(" "));
  return q.split(/\s+/).every((term) => haystack.includes(term));
}

/* --------------------------------- Aulas --------------------------------- */

export type LessonStatusFilter = "todas" | "pendentes" | "concluidas";

export function filterLessons(
  lessons: Lesson[],
  opts: { query: string; category: LibraryCategoryId | "todas"; status: LessonStatusFilter; isDone: (id: string) => boolean },
): Lesson[] {
  const modules = opts.category === "todas" ? null : LIBRARY_CATEGORIES.find((c) => c.id === opts.category)?.modules ?? [];
  return lessons.filter(
    (l) =>
      (!modules || modules.includes(l.module)) &&
      (opts.status === "todas" || (opts.status === "concluidas") === opts.isDone(l.id)) &&
      matchesQuery(opts.query, l.title, l.module, l.tags.join(" ")),
  );
}

/* ------------------------------- Marketplace ------------------------------- */

export function filterProducts(
  items: DemoProduct[],
  opts: { query: string; category: ProductCategory | "todas"; onlyMine: boolean; mine: string[] },
): DemoProduct[] {
  return items.filter(
    (p) =>
      (opts.category === "todas" || p.category === opts.category) &&
      (!opts.onlyMine || opts.mine.includes(p.id)) &&
      matchesQuery(opts.query, p.name, p.description),
  );
}

/* -------------------------------- Comunidade -------------------------------- */

export function filterPosts(posts: CommunityPost[], space: SpaceId | "todos"): CommunityPost[] {
  return space === "todos" ? posts.filter((p) => p.spaceId !== "elite" && p.spaceId !== "icon") : posts.filter((p) => p.spaceId === space);
}
