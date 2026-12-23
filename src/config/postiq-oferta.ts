/**
 * Oferta da PostIQ (D198, atualizada na D209): pop-up aberto em “Modelar vídeo” (Vídeos Virais), “Ver mais vídeos” e
 * “Ver mais produtos”. FONTE ÚNICA das opções e textos: para mudar preço ou entregável, edite só aqui (há teste).
 * Módulo puro (sem imports), lido pela interface e pelos testes.
 *
 * Regras:
 * - Opções, preços e entregáveis = o que está em postiq.com.br (conferido em `verifiedAt`). Desde 23/12/2026 o site não
 *   tem mais planos mensais: “Vídeo avulso” (por segundo, sem mensalidade) e “Ateliê por 1 ano” (pagamento único, não
 *   renova sozinho). Sem badge, sem desconto e sem garantia que o site não tem.
 * - “Mais vídeos virais” e “mais produtos”: benefícios confirmados pelo operador em 17/12/2026 (não estão no site).
 * - Nenhum dado da aluna vai para a PostIQ: são só links (abrem em nova aba).
 */

export interface PostIqOption {
  id: "avulso" | "atelie";
  name: string;
  /** Preço exato do site. */
  price: string;
  /** Unidade do preço (“por segundo de vídeo”, “pagamento único”). */
  unit: string;
  description: string;
  /** Entregáveis do site (texto do app, valores exatos). */
  points: readonly string[];
  /** Texto e destino do botão do site para esta opção. */
  cta: string;
  url: string;
}

export const POSTIQ_OFFER = {
  site: "https://postiq.com.br/",
  loginUrl: "https://postiq.com.br/login",
  /** Dia em que opções e preços foram conferidos no site. AAAA-MM-DD. */
  verifiedAt: "2026-12-23",
  approvedBy: "operador (pedido de 23/12/2026)",
  /** O que é a PostIQ, segundo o site. */
  pitch:
    "Um avatar de IA apresenta o que você vende: você envia a foto do produto, escreve a fala e o vídeo vertical sai pronto para o TikTok Shop.",
  options: [
    {
      id: "avulso",
      name: "Vídeo avulso",
      price: "R$ 0,96",
      unit: "por segundo de vídeo",
      description: "Pague só pelo que usar, sem mensalidade.",
      points: [
        "Vídeo de 15 s no modelo Realismo: R$ 14,40",
        "Ultra Realismo: R$ 1,20 por segundo (R$ 18,00 em 15 s)",
        "O preço aparece antes de você confirmar",
        "O saldo que sobrar fica na sua conta",
      ],
      cta: "Começar com R$ 20,00 no Pix",
      url: "https://postiq.com.br/comecar",
    },
    {
      id: "atelie",
      name: "Ateliê por 1 ano",
      price: "R$ 197,00",
      unit: "pagamento único",
      description: "Vale por 12 meses e não renova sozinho.",
      points: [
        "25 fotos com IA por mês (as que sobrarem acumulam)",
        "Fornada diária ilimitada: mistura seus vídeos sem gastar crédito",
        "Ranking completo, ganchos, Raio-X e aulas",
        "Vídeos com avatar são cobrados à parte, por segundo",
      ],
      cta: "Quero o Ateliê",
      url: "https://postiq.com.br/atelier/painel/plano",
    },
  ] satisfies PostIqOption[],
  /** Em todas as opções. Os três primeiros estão no site; os dois últimos foram confirmados pelo operador. */
  benefits: [
    { title: "Avatar de IA apresentando o seu produto", detail: "Basta uma foto do produto." },
    { title: "Você escreve a fala e o avatar apresenta", detail: "Sem gravar a sua voz." },
    { title: "Vídeo vertical estilo UGC", detail: "Pronto para postar no TikTok Shop." },
    { title: "Mais vídeos virais para modelar", detail: "Além dos que estão aqui no app." },
    { title: "Mais produtos para divulgar", detail: "Além dos selecionados aqui no app." },
  ],
  /** Bônus de recarga via Pix (site). */
  usageNote: "Recarga via Pix ganha bônus de saldo: de 1% (a partir de R$ 10) até 5% (a partir de R$ 100).",
  cancelNote: "Sem mensalidade e sem renovação automática.",
} as const;

/** Por onde a aluna chegou ao pop-up (muda só o título). */
export type PostIqTrigger = "modelar" | "mais-videos" | "mais-produtos";

export const POSTIQ_TITLE: Record<PostIqTrigger, string> = {
  modelar: "Modele este vídeo com a PostIQ",
  "mais-videos": "Mais vídeos virais na PostIQ",
  "mais-produtos": "Mais produtos na PostIQ",
};
