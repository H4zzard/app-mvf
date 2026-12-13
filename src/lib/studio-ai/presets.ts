/**
 * Presets do Roteiro com IA como CONTEÚDO gerenciável (D192). PURO (imports relativos `.ts`).
 *
 * Base = os 13 ângulos originais (`ANGLES`, mesmos IDs, nomes e estrutura de `PRESET_STRUCTURE`): nunca são
 * alterados no código. A Gestão publica versões editadas (mesmo ID) ou presets NOVOS (IDs novos); o servidor
 * entrega à IA só os PUBLICADOS. Texto da aluna nunca vira instrução de preset (vai como DADOS no prompt).
 */
import { ANGLES } from "../studio/recording-scripts.ts";

export const PRESET_CATEGORIES = ["demonstracao", "educativo", "historia", "comparacao", "outro"] as const;
export type PresetCategory = (typeof PRESET_CATEGORIES)[number];
export const PRESET_CATEGORY_LABEL: Record<PresetCategory, string> = {
  demonstracao: "Demonstração de uso",
  educativo: "Educativo",
  historia: "História / experiência",
  comparacao: "Comparação / diferencial",
  outro: "Outro",
};

export interface AiPreset {
  id: string;
  title: string;
  category: PresetCategory;
  /** Estrutura obrigatória que a IA segue (desenvolvimento do roteiro). */
  structure: string;
  /** Instruções extras da equipe (opcional). */
  instructions: string;
  /** Exemplo de estilo (opcional; a IA não copia frases). */
  example: string;
  firstPerson: boolean;
  warning: string | null;
  order: number;
}

/** Molde de cada preset original, escrito a partir do próprio `ANGLES[i].body` (D191). */
export const PRESET_STRUCTURE: Readonly<Record<string, string>> = {
  rotina: "Mostra onde o produto entra na rotina: preparar o espaço do lugar de gravação e, em seguida, o momento de uso do produto (modo de uso informado).",
  "passo-a-passo": "Desenvolvimento em passos numerados, no formato “Passo 1: …”, “Passo 2: …”, usando só o modo de uso informado (até 4 passos). Se houver cuidado/limitação informado, pode fechar com “Um cuidado: …”.",
  "primeiro-uso": "Primeiro contato com o produto: o que é (descrição informada), como vai usar (modo de uso) e um trecho ENTRE COLCHETES para a aluna contar a primeira impressão real dela.",
  "erro-comum": "Um erro fácil de evitar: o detalhe é seguir o modo de uso informado; se houver cuidado/limitação informado, inclua como “E atenção: …”. Nunca invente o erro: ele é não seguir o modo de uso.",
  "dica-pratica": "Uma dica prática e curta: o modo de uso informado + deixar o produto à vista no lugar de gravação para lembrar de usar. Benefício só se tiver sido informado.",
  unboxing: "Abertura do pacote: o que vem/como é (descrição informada) e como se usa (modo de uso). Sem preço, sem exagero.",
  "duvida-frequente": "Pergunta e resposta: o gancho é a dúvida “como se usa?”, o desenvolvimento responde com o modo de uso informado e, se houver, um cuidado importante; sem cuidado informado, remete às orientações da embalagem.",
  "comparacao-factual": "Comparação factual: o que muda na prática segundo as informações do produto (diferencial ou benefício informado) + como usar. Sem citar marcas concorrentes, sem superlativos, sugerindo que a pessoa compare com o que já usa.",
  "historia-cotidiana": "História do dia a dia: um trecho ENTRE COLCHETES para a aluna contar um momento real em que usa o produto + como usa (modo de uso informado).",
  diferencial: "Diferencial verificável mostrado de perto: só o diferencial informado (literal no sentido, sem ampliar), um convite para olhar de perto e o modo de uso.",
  cuidados: "Cuidados antes de usar: primeiro as limitações/cuidados informados, depois o modo de uso “seguindo isso”. Tom responsável.",
  "para-quem": "Para quem é: a descrição informada (para quem serve, o que é) + o uso simples. Sem prometer resultado.",
  detalhes: "Detalhes que valem mostrar: até 3 itens no formato “Primeiro: …”, “Segundo: …”, “Terceiro: …”, tirados da descrição, dos benefícios informados e do modo de uso.",
};

const BASE_CATEGORY: Record<string, PresetCategory> = {
  rotina: "demonstracao",
  "passo-a-passo": "educativo",
  "primeiro-uso": "historia",
  "erro-comum": "educativo",
  "dica-pratica": "educativo",
  unboxing: "demonstracao",
  "duvida-frequente": "educativo",
  "comparacao-factual": "comparacao",
  "historia-cotidiana": "historia",
  diferencial: "comparacao",
  cuidados: "educativo",
  "para-quem": "educativo",
  detalhes: "demonstracao",
};

/** Os 13 presets originais (base). Nunca alterados aqui: a Gestão publica versões por cima. */
export const BASE_PRESETS: readonly AiPreset[] = ANGLES.map((a, i) => ({
  id: a.id,
  title: a.title,
  category: BASE_CATEGORY[a.id] ?? "outro",
  structure: PRESET_STRUCTURE[a.id],
  instructions: "",
  example: "",
  firstPerson: a.firstPerson,
  warning: a.warning ?? null,
  order: i + 1,
}));

/** Tem modelo local (ângulo original)? Presets novos só existem com IA. */
export const isBuiltInPreset = (id: string) => ANGLES.some((a) => a.id === id);

export const PRESET_ID_RE = /^[a-z0-9][a-z0-9-]{1,39}$/;
export const PRESET_LIMITS = { title: 60, structure: 1200, instructions: 1500, example: 1500, warning: 200 } as const;

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** Valida um preset (Gestão e leitura do banco). Erros em português. */
export function parsePreset(raw: unknown, id?: string): { preset: AiPreset | null; errors: string[] } {
  const e: string[] = [];
  if (!isObj(raw)) return { preset: null, errors: ["Preset precisa ser um objeto."] };
  const pid = typeof raw.id === "string" ? raw.id : id ?? "";
  if (!PRESET_ID_RE.test(pid)) e.push("ID: minúsculas, números e hífen (2 a 40).");
  if (id && pid !== id) e.push("ID não pode mudar.");
  const s = (k: string, max: number, required: boolean) => {
    const v = raw[k];
    if (v === undefined || v === null) return required ? (e.push(`${k}: obrigatório.`), "") : "";
    if (typeof v !== "string") return e.push(`${k}: precisa ser texto.`), "";
    const t = v.trim();
    if (required && t.length < 3) e.push(`${k}: obrigatório.`);
    if (t.length > max) e.push(`${k}: até ${max} caracteres.`);
    return t;
  };
  const title = s("title", PRESET_LIMITS.title, true);
  const structure = s("structure", PRESET_LIMITS.structure, true);
  if (structure && structure.length < 20) e.push("structure: descreva a estrutura (pelo menos 20 caracteres).");
  const instructions = s("instructions", PRESET_LIMITS.instructions, false);
  const example = s("example", PRESET_LIMITS.example, false);
  const warningText = s("warning", PRESET_LIMITS.warning, false);
  const category = (PRESET_CATEGORIES as readonly string[]).includes(raw.category as string) ? (raw.category as PresetCategory) : (e.push("category: escolha uma categoria."), "outro");
  if (typeof raw.firstPerson !== "boolean") e.push("firstPerson: sim ou não.");
  const order = Number.isInteger(raw.order) && (raw.order as number) >= 1 && (raw.order as number) <= 999 ? (raw.order as number) : (e.push("order: inteiro de 1 a 999."), 999);
  if (e.length) return { preset: null, errors: e };
  return { preset: { id: pid, title, category, structure, instructions, example, firstPerson: raw.firstPerson as boolean, warning: warningText || null, order }, errors: [] };
}

export const sortPresets = (list: readonly AiPreset[]) => [...list].sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
