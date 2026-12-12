/**
 * Tela “Montando seu plano personalizado…” (spec §4; `renderGen` do protótipo). Puro.
 *
 * No protótipo são 6 s fixos. No app real a tela ESPERA a geração no servidor: se ela ainda não
 * terminou, a barra para em 95% (e o 4º check só aparece quando o plano está pronto); se falhou,
 * “Tentar de novo” sem perder as respostas. Nunca chega a 100% sem confirmação do servidor.
 */

export const GEN = {
  totalMs: 6000,
  tickMs: 100,
  stepMs: 1500,
  holdPct: 95,
  ringRadius: 76,
  steps: [
    "Entendendo o seu momento",
    "Tirando o que você já tem pronto",
    "Escolhendo os melhores produtos virais pro seu perfil",
    "Deixando tudo pronto dentro do seu plano pra você aplicar",
  ],
  title: "Montando seu plano personalizado…",
  sub: "Feito com as suas respostas. Só poucos segundos.",
  doneTitle: (nome: string) => "Seu plano personalizado está pronto" + (nome ? ", " + nome : ""),
  doneSub: "Tudo o que você precisa está aqui dentro. É só seguir e aplicar.",
  button: "Ver meu plano",
  retry: "Tentar de novo",
} as const;

export type GenStatus = "pendente" | "pronto" | "erro";

export interface GenFrame {
  pct: number;
  /** Quantas das 4 linhas já têm check. */
  checks: number;
  /** Estado final (orbe `.end`, título do nome, botão “Ver meu plano”). */
  end: boolean;
}

export function genFrame(ms: number, status: GenStatus): GenFrame {
  const raw = Math.min(100, Math.round((ms / GEN.totalMs) * 100));
  const ready = status === "pronto";
  const pct = ready ? raw : Math.min(raw, GEN.holdPct);
  let checks = 0;
  for (let i = 0; i < GEN.steps.length; i++) if (ms >= (i + 1) * GEN.stepMs) checks = i + 1;
  if (!ready) checks = Math.min(checks, GEN.steps.length - 1);
  return { pct, checks, end: ready && ms >= GEN.totalMs };
}
