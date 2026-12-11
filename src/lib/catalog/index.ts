/**
 * Instância do catálogo usada pelo app: arquivo OFICIAL validado + camada de
 * EXEMPLO. Ponto único de acesso a conteúdo (o painel admin/banco substituirá a
 * origem dos dados depois, mantendo esta API).
 *
 * Se o arquivo oficial tiver erro, o build/testes falham (não sobe catálogo inválido).
 */
import raw from "../../content/catalogo-oficial.json" with { type: "json" };
import { parseCatalogFile } from "./schema.ts";
import { buildCatalog, createCatalogApi } from "./build.ts";
import { DEMO_OVERLAY } from "../../demo/catalog-demo.ts";

const parsed = parseCatalogFile(raw);
if (!parsed.ok) {
  throw new Error(`Catálogo oficial inválido (src/content/catalogo-oficial.json):\n- ${parsed.errors.join("\n- ")}`);
}

/** Enquanto não houver aulas oficiais suficientes, as de exemplo preenchem os módulos vazios. */
export const INCLUDE_DEMO_LESSONS = true;

export const officialCatalogFile = parsed.file;
/**
 * Catálogo da DEMONSTRAÇÃO (e das telas de exemplo que citam aulas): módulos e capas oficiais + aulas
 * de EXEMPLO, como sempre foi. As aulas oficiais do R2 NÃO entram aqui: elas só tocam com conta real
 * (ver `officialCatalog`), e misturá-las quebraria os vínculos de exemplo da demo.
 */
export const catalog = createCatalogApi(
  buildCatalog({ ...parsed.file, lessons: [], lessonAliases: {} }, INCLUDE_DEMO_LESSONS ? DEMO_OVERLAY : null),
);
/**
 * Só o conteúdo OFICIAL (sem aulas de exemplo): é o que alunas reais veem na área de aulas e o
 * único catálogo aceito pelo servidor para reproduzir vídeo e salvar progresso.
 */
export const officialCatalog = createCatalogApi(buildCatalog(parsed.file, null));
