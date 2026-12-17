/**
 * Campos do editor da Gestão por tipo de conteúdo (D192). Só a FORMA do formulário: a validação de verdade é a
 * do servidor (mesmos validadores do app). Campos compostos raros (imagens, preço conferido, mídia do viral)
 * são editados como JSON, com o formato explicado na ajuda.
 */
import type { ContentKind } from "@/lib/gestao-conteudo/kinds";

export type FieldType = "text" | "textarea" | "number" | "nullableNumber" | "select" | "bool" | "list" | "json" | "date" | "time" | "lessonMedia" | "mediaProbe";

export interface FieldSpec {
  key: string;
  label: string;
  type: FieldType;
  help?: string;
  /** Lista fixa ou chave de `options` vinda do servidor. */
  options?: { value: string; label: string }[] | string;
  /** Permite “não informado” (null) em selects. */
  nullable?: boolean;
  rows?: number;
}

const yesNo = (key: string, label: string, help?: string): FieldSpec => ({ key, label, type: "bool", help });

export const FIELDS: Record<ContentKind, FieldSpec[]> = {
  modulo: [
    { key: "title", label: "Título", type: "text" },
    { key: "tagline", label: "Chamada", type: "text" },
    { key: "railId", label: "Trilho", type: "select", options: "rails" },
    { key: "cover", label: "Capa", type: "select", options: "covers", help: "Só capas oficiais já existentes em /public/area-membros (não há envio de imagem pelo painel)." },
    { key: "order", label: "Ordem", type: "number" },
    {
      key: "availability",
      label: "Disponibilidade",
      type: "select",
      options: [
        { value: "disponivel", label: "Disponível" },
        { value: "em_breve", label: "Em breve" },
        { value: "oculto", label: "Oculto" },
      ],
    },
    { key: "recommendedFor", label: "Recomendado para (marcadores de perfil)", type: "list", help: "Um por linha: todos, iniciante, experiente, aparecer, sem_aparecer, avatar_ia…" },
  ],
  aula: [
    { key: "moduleId", label: "Módulo", type: "select", options: "modules" },
    { key: "title", label: "Título", type: "text" },
    { key: "order", label: "Ordem no módulo", type: "number" },
    { key: "durationMinutes", label: "Duração (minutos)", type: "nullableNumber" },
    {
      key: "level",
      label: "Nível",
      type: "select",
      nullable: true,
      options: [
        { value: "fundamento", label: "Fundamento" },
        { value: "intermediario", label: "Intermediário" },
        { value: "avancado", label: "Avançado" },
      ],
    },
    { key: "media", label: "Vídeo (arquivo do bucket privado)", type: "lessonMedia", options: "assets", help: "Só arquivos já registrados. Para um vídeo novo, registre o arquivo na aba “Arquivos de vídeo”." },
    { key: "summary", label: "Resumo", type: "textarea", help: "Vazio = omitido (nunca inventado)." },
    { key: "practice", label: "Prática", type: "textarea" },
    { key: "tags", label: "Marcadores", type: "list" },
    { key: "prerequisites", label: "Pré-requisitos (IDs de aula)", type: "list" },
    { key: "materialIds", label: "Materiais (IDs)", type: "list" },
    {
      key: "availability",
      label: "Disponibilidade",
      type: "select",
      options: [
        { value: "disponivel", label: "Disponível" },
        { value: "em_breve", label: "Em breve" },
        { value: "oculto", label: "Oculto" },
      ],
    },
  ],
  midia: [{ key: "key", label: "Caminho exato no bucket privado (mvf-aulas)", type: "mediaProbe", help: "O arquivo precisa já estar no bucket (enviado pela equipe fora do app). O painel só confere: nunca envia, move ou apaga." }],
  produto: [
    { key: "brand", label: "Marca", type: "text" },
    { key: "name", label: "Nome", type: "text" },
    {
      key: "category",
      label: "Categoria",
      type: "select",
      nullable: true,
      options: [
        { value: "skincare", label: "Skincare" },
        { value: "maquiagem", label: "Maquiagem" },
        { value: "cabelos", label: "Cabelos" },
        { value: "corpo", label: "Corpo" },
      ],
    },
    {
      key: "availability",
      label: "Disponibilidade",
      type: "select",
      options: [
        { value: "disponivel", label: "Disponível" },
        { value: "em_breve", label: "Em breve" },
        { value: "indisponivel", label: "Indisponível" },
        { value: "a_confirmar", label: "A confirmar" },
      ],
    },
    yesNo("isNew", "Novidade"),
    { key: "shortDescription", label: "Descrição curta", type: "textarea", rows: 2 },
    { key: "description", label: "Descrição", type: "textarea" },
    { key: "howToUse", label: "Modo de uso", type: "textarea" },
    { key: "characteristics", label: "Características (uma por linha)", type: "list" },
    { key: "approvedBenefits", label: "Benefícios aprovados (uma por linha)", type: "list", help: "Só alegações aprovadas pela marca. Nunca inventar." },
    { key: "restrictions", label: "Restrições e cuidados", type: "list" },
    { key: "images", label: "Imagens", type: "json", help: '[{"src":"/caminho/em/public.png","alt":"descrição","kind":"foto"}] — kind: foto ou capa-oficial.' },
    { key: "price", label: "Preço conferido", type: "json", help: '{"amountCents":4990,"currency":"BRL","verifiedAt":"AAAA-MM-DD"} ou null (aparece “A confirmar”). Faixa de preço: acrescente "maxAmountCents":5499 (maior valor).' },
    { key: "commission", label: "Comissão conferida (não aparece para as alunas)", type: "json", help: '{"value":10,"type":"percentual","source":"…","verifiedAt":"AAAA-MM-DD"} ou null.' },
    { key: "affiliation", label: "Afiliação", type: "json", help: '{"status":"a_confirmar","conditions":"","affiliateUrl":null}' },
    { key: "productUrl", label: "Link do produto (https)", type: "json", help: '"https://…" ou null.' },
    { key: "lessonIds", label: "Aulas relacionadas (IDs)", type: "list" },
    { key: "materialIds", label: "Materiais (IDs)", type: "list" },
    { key: "contentTags", label: "Ideias de conteúdo (marcadores)", type: "list" },
    { key: "formats", label: "Formatos", type: "list", help: "aparecendo, avatar_ia, maos_produto, narracao_imagens" },
    { key: "collections", label: "Seções (ex.: selecionados)", type: "list" },
    { key: "order", label: "Ordem de exibição", type: "nullableNumber" },
    { key: "dataSource", label: "Origem das informações", type: "text" },
    { key: "infoUpdatedAt", label: "Informações conferidas em", type: "json", help: '"AAAA-MM-DD" ou null.' },
  ],
  viral: [
    { key: "title", label: "Título interno", type: "text" },
    { key: "order", label: "Ordem", type: "number" },
    { key: "addedAt", label: "Adicionado em", type: "date" },
    { key: "caption", label: "Legenda original", type: "json", help: '"texto" ou null. Nunca inventar.' },
    { key: "category", label: "Categoria", type: "json", help: '"texto" ou null.' },
    { key: "format", label: "Formato", type: "json", help: '"aparecendo" | "avatar_ia" | "maos_produto" | "narracao_imagens" ou null.' },
    { key: "script", label: "Transcrição / roteiro", type: "json", help: '{"kind":"transcricao","text":"…"} ou null. Só texto autorizado.' },
    { key: "product", label: "Produto do vídeo", type: "json", help: '{"name":"…","image":null,"priceCents":null,"priceVerifiedAt":null,"marketplaceId":"id-do-produto-ou-null"}' },
    { key: "gmv", label: "GMV (faturamento bruto, nunca lucro)", type: "json", help: '{"amountCents":…,"currency":"BRL","approximate":true,"referenceDate":"AAAA-MM-DD","source":"…"} ou null.' },
    { key: "video", label: "Arquivo de vídeo (já enviado ao bucket privado)", type: "json", help: "Gerado por “npm run virais -- prepare/upload”: provider, bucket, key, bytes, sha256, width, height, durationSec." },
    { key: "thumbnail", label: "Capa", type: "json", help: '{"provider":"local","bucket":null,"key":"virais/thumbs/x.webp","origin":"quadro-do-video"}' },
    { key: "rights", label: "Autorização de uso", type: "json", help: '{"authorized":true,"credit":null,"note":"…"} — publicar exige authorized: true.' },
  ],
  preset: [
    { key: "title", label: "Nome do preset", type: "text" },
    { key: "category", label: "Categoria", type: "select", options: "presetCategories" },
    { key: "structure", label: "Estrutura obrigatória (instrução para a IA)", type: "textarea", rows: 5 },
    { key: "instructions", label: "Instruções extras da equipe", type: "textarea", rows: 4 },
    { key: "example", label: "Exemplo de estilo (a IA não copia frases)", type: "textarea", rows: 4 },
    yesNo("firstPerson", "Fala em primeira pessoa"),
    { key: "warning", label: "Aviso mostrado à aluna", type: "text" },
    { key: "order", label: "Ordem", type: "number" },
  ],
  live: [
    { key: "title", label: "Título", type: "text" },
    {
      key: "kind",
      label: "Tipo",
      type: "select",
      options: [
        { value: "live", label: "Live" },
        { value: "plantao", label: "Plantão de dúvidas" },
        { value: "encontro", label: "Encontro" },
      ],
    },
    { key: "host", label: "Quem apresenta", type: "text" },
    { key: "description", label: "Descrição", type: "textarea" },
    { key: "date", label: "Data (horário de Brasília)", type: "date" },
    { key: "time", label: "Hora", type: "time" },
    { key: "durationMin", label: "Duração (minutos)", type: "number" },
    { key: "streamUrl", label: "Link da transmissão (https)", type: "json", help: '"https://…" ou null.' },
    { key: "replayUrl", label: "Link da gravação (https)", type: "json", help: '"https://…" ou null.' },
    yesNo("replayAuthorized", "Gravação autorizada para as alunas"),
    yesNo("cancelled", "Cancelada"),
    yesNo("ended", "Encerrada antes do horário previsto"),
  ],
  dani: [
    { key: "title", label: "Título da proposta", type: "text" },
    { key: "target", label: "O que muda (ex.: card B07 · título, pergunta Q2 · opção 3)", type: "text" },
    { key: "current", label: "Texto atual (copie do inspetor)", type: "textarea" },
    { key: "proposed", label: "Texto proposto", type: "textarea" },
    { key: "reason", label: "Motivo", type: "textarea", rows: 3 },
  ],
  card: [
    {
      key: "aulas",
      label: "Aulas complementares (uma por linha)",
      type: "list",
      help: "IDs de aulas do catálogo oficial (ex.: l-como-criar-videos-usando-ia). Aparecem depois das aulas da Dani, como “Aula complementar”. Publicar substitui a lista deste card.",
    },
    {
      key: "prints",
      label: "Prints reaproveitados da Dani",
      type: "json",
      help: 'Lista de {"passo": "título exato do passo", "arquivo": "v9", "descricao": "o que a imagem mostra"}. Só prints oficiais já existentes e só em passo sem imagem. [] = nenhum.',
    },
  ],
};

/** Valores de um item novo (o resto a equipe preenche). */
export const NEW_ITEM: Record<ContentKind, Record<string, unknown>> = {
  modulo: { courseId: "mvf", railId: "", title: "", tagline: "", cover: "", order: 1, origin: "oficial", availability: "em_breve", recommendedFor: [] },
  aula: { moduleId: "", title: "", order: 1, durationMinutes: null, level: null, tags: [], prerequisites: [], summary: "", practice: "", media: { kind: "none" }, materialIds: [], origin: "oficial", availability: "em_breve" },
  midia: { key: "" },
  produto: {
    brand: "NUMI", name: "", category: null, origin: "oficial", approval: "rascunho", availability: "a_confirmar", isNew: false, images: [], shortDescription: "", description: "", howToUse: "",
    characteristics: [], approvedBenefits: [], restrictions: [], price: null, commission: null, affiliation: { status: "a_confirmar", conditions: "", affiliateUrl: null }, productUrl: null,
    materialIds: [], lessonIds: [], contentTags: [], formats: [], review: [],
  },
  viral: { title: "", status: "rascunho", order: 99, addedAt: "", video: null, thumbnail: null, gmv: null, caption: null, category: null, product: null, script: null, format: null, rights: { authorized: false, credit: null, note: "" } },
  preset: { title: "", category: "outro", structure: "", instructions: "", example: "", firstPerson: false, warning: null, order: 100 },
  live: { title: "", kind: "live", host: "Equipe MVF", description: "", date: "", time: "20:00", durationMin: 60, streamUrl: null, replayUrl: null, replayAuthorized: false, cancelled: false, ended: false },
  dani: { title: "", target: "", current: "", proposed: "", reason: "" },
  card: { aulas: [], prints: [] },
};

/** Título exibido na lista. */
export const itemTitle = (data: Record<string, unknown> | null, id: string) =>
  /^(?:b\d{2}|v[1-3]|pres)$/.test(id) && data && Array.isArray(data.aulas) && !("title" in data) ? `Card ${id.toUpperCase()}` : String(data?.title ?? data?.name ?? data?.key ?? id);
