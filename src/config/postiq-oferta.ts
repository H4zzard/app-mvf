/**
 * Oferta da PostIQ (D198): pop-up de assinatura aberto em “Modelar vídeo” (Vídeos Virais), “Ver mais vídeos” e
 * “Ver mais produtos”. FONTE ÚNICA dos planos e textos: para mudar preço ou benefício, edite só aqui (há teste).
 * Módulo puro (sem imports), lido pela interface e pelos testes.
 *
 * Regras:
 * - Planos, preços e o que é “saldo” = exatamente o que está em postiq.com.br (conferido em `verifiedAt`). O botão
 *   leva para o cadastro do próprio site, então o pop-up nunca pode anunciar plano ou preço que lá não existe.
 * - Só mensal: o site não tem trimestral nem anual (decisão do operador, 17/12/2026). Sem desconto inventado.
 * - Rodapé = o que o site garante (cancelar sem multa). Sem “garantia de 7 dias” (o site não oferece).
 * - “Mais vídeos virais” e “mais produtos”: benefícios confirmados pelo operador em 17/12/2026 (não estão no site).
 * - Nenhum dado da aluna vai para a PostIQ: são só links (abrem em nova aba).
 */

export interface PostIqPlan {
  id: "essencial" | "avancado" | "escala";
  name: string;
  /** Centavos por mês. */
  monthlyCents: number;
  /** Frase do site para o plano. */
  description: string;
  /** Marcado como “Recomendado” no site. */
  recommended: boolean;
}

export const POSTIQ_OFFER = {
  site: "https://postiq.com.br/",
  /** Destino dos três botões “Assinar …” no site (mesmo para todos). */
  signupUrl: "https://postiq.com.br/cadastro",
  loginUrl: "https://postiq.com.br/login",
  /** Dia em que planos e preços foram conferidos no site. AAAA-MM-DD. */
  verifiedAt: "2026-12-17",
  approvedBy: "operador (pedido de 17/12/2026)",
  /** O que é a PostIQ, nas palavras do site. */
  pitch:
    "Escolha um avatar de IA, envie a foto do produto e escreva o roteiro. A PostIQ gera um vídeo vertical estilo UGC com o avatar apresentando o seu produto, pronto para o TikTok Shop.",
  plans: [
    { id: "essencial", name: "Essencial", monthlyCents: 6999, description: "Para começar a gerar seus primeiros vídeos.", recommended: false },
    { id: "avancado", name: "Avançado", monthlyCents: 12990, description: "Para quem cria vídeos com frequência.", recommended: true },
    { id: "escala", name: "Escala", monthlyCents: 24990, description: "Para operações com mais volume.", recommended: false },
  ] satisfies PostIqPlan[],
  /** Em todos os planos. Os três primeiros estão no site; os dois últimos foram confirmados pelo operador. */
  benefits: [
    { title: "Avatar de IA apresentando o seu produto", detail: "Basta uma foto do produto." },
    { title: "Você escreve o roteiro e o avatar fala", detail: "Sem gravar a sua voz." },
    { title: "Vídeo vertical estilo UGC", detail: "Pronto para postar no TikTok Shop." },
    { title: "Mais vídeos virais para modelar", detail: "Além dos que estão aqui no app." },
    { title: "Mais produtos para divulgar", detail: "Além dos selecionados aqui no app." },
  ],
  /** Como o saldo é usado (site). */
  usageNote: "O valor do plano vira saldo para gerar vídeos a cada mês, consumido por segundo de vídeo (a partir de R$ 0,98 por segundo).",
  cancelNote: "Cancele quando quiser pelo painel da PostIQ, sem multa.",
} as const;

/** Por onde a aluna chegou ao pop-up (muda só o título). */
export type PostIqTrigger = "modelar" | "mais-videos" | "mais-produtos";

export const POSTIQ_TITLE: Record<PostIqTrigger, string> = {
  modelar: "Modele este vídeo com a PostIQ",
  "mais-videos": "Mais vídeos virais na PostIQ",
  "mais-produtos": "Mais produtos na PostIQ",
};

/** “R$ 129,90” a partir de centavos. */
export function formatPlanPrice(cents: number): string {
  const reais = Math.floor(cents / 100);
  return `R$ ${String(reais).replace(/\B(?=(\d{3})+(?!\d))/g, ".")},${String(cents % 100).padStart(2, "0")}`;
}
