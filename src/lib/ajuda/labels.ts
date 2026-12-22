/** Tipos, rótulos e busca da ajuda (D200) — sem conteúdo, para o navegador não carregar os guias inteiros. PURO. */
export type HelpTopic = "conta" | "navegacao" | "aulas" | "estudio" | "produtos" | "virais" | "comunidade" | "ajuda";

export const HELP_TOPIC_LABEL: Record<HelpTopic, string> = {
  conta: "Conta e acesso",
  navegacao: "Navegação",
  aulas: "Aulas",
  estudio: "Estúdio IA",
  produtos: "Produtos",
  virais: "Vídeos Virais",
  comunidade: "Comunidade",
  ajuda: "Ajuda e suporte",
};

export interface HelpFaq {
  id: string;
  topic: HelpTopic;
  question: string;
  answer: string;
  /** Atalho opcional (página do app ou link oficial). */
  link?: { href: string; label: string; external?: boolean };
}

export interface PlatformRule {
  id: string;
  title: string;
  body: string;
}

/** Busca sem acento e sem diferença de maiúsculas. */
export function matchesHelp(query: string, ...texts: string[]): boolean {
  const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const q = norm(query.trim());
  if (!q) return true;
  return q.split(/\s+/).every((w) => texts.some((t) => norm(t).includes(w)));
}
