/**
 * Porta de entrada das telas do plano (Início, Meu Plano, etapa antiga, onboarding antigo) quando o
 * MVF SCALE está ou não liberado para a conta. PURO: recebe fatos já lidos no servidor e devolve
 * “pode abrir” ou “vá para”. Quem lê os fatos (`onboarding-guard.ts`) nunca troca falha de banco
 * por “sem plano”: erro de leitura sobe para a tela de erro, nunca vira redirecionamento.
 *
 * Regras (D170):
 * - SCALE desligado/memória (ou conta sem sessão de aluna): comportamento antigo — sem questionário
 *   antigo, Início/Meu Plano/etapa vão para `/onboarding`.
 * - SCALE persistido + aluna NOVA (nunca teve questionário/plano antigo):
 *   sem plano SCALE → `/primeiro-acesso` (retoma o rascunho, ou a montagem se já entregou);
 *   com plano SCALE → Início personalizado; Meu Plano/etapa antigos → `/meu-plano/scale`;
 *   `/onboarding` (questionário antigo) nunca abre para ela.
 * - SCALE persistido + aluna ANTIGA (= tem plano anterior VÁLIDO, D176): nada é redirecionado; o plano
 *   anterior segue em `/meu-plano`. Com A7 = manter (D175) o portão nem libera o SCALE para ela, salvo se
 *   ela já tiver dados SCALE (preservados: continua no plano novo ou retoma a triagem pelo Início).
 * - Questionário antigo respondido SEM plano anterior não é aluna antiga: segue a regra da aluna nova (D176).
 *   O questionário fica guardado (nada é apagado).
 * - JORNADA DA DANI como porta de entrada (D190, transição autorizada pelo operador): quando o servidor diz
 *   que ela está liberada E pode ser concluída (`dani` ≠ "fora"), vale para TODAS as alunas (novas e antigas;
 *   nada antigo é convertido nem apagado): jornada não concluída → `/jornada`; concluída → Início abre, Meu
 *   Plano/etapa → `/jornada/plano`, questionário antigo → Início.
 * Sem laços: os destinos `/primeiro-acesso`, `/meu-plano/scale`, `/jornada` e `/jornada/plano` não passam
 * por esta regra, e `/inicio` só é destino quando a própria regra o libera.
 */

export type EntryRoute = "inicio" | "meu-plano" | "meu-plano-etapa" | "onboarding";

export interface EntryFacts {
  /** Só “member” (sessão + matrícula ativa) passa por esta regra; o resto é do layout/proxy. */
  viewer: "member" | "outro";
  /** Modo do portão SCALE para esta conta (`decideScaleGate`). */
  scale: "persistido" | "memoria" | "desligado";
  /** Questionário antigo concluído (`onboarding_submissions`). */
  hasOldProfile: boolean;
  /** Plano antigo ativo (`user_plan_snapshots`). */
  hasOldPlan: boolean;
  /** Triagem SCALE gravada: nenhuma, rascunho ou entregue. */
  scaleTriage: "nenhuma" | "rascunho" | "entregue";
  /** Plano SCALE gravado. */
  scaleRecord: boolean;
  /**
   * Jornada da Dani como porta de entrada (D190): "fora" = não liberada ou ainda não pode ser concluída
   * (regra antiga vale); "pendente" = falta ciência/quiz/boas-vindas; "pronta" = plano e boas-vindas concluídos.
   */
  dani?: "fora" | "pendente" | "pronta";
}

export type EntryDecision = { kind: "abrir" } | { kind: "ir"; to: string };

export const FIRST_ACCESS_HREF = "/primeiro-acesso";
export const SCALE_PLAN_HREF = "/meu-plano/scale";
export const OLD_ONBOARDING_HREF = "/onboarding";
export const HOME_HREF = "/inicio";
export const DANI_JOURNEY_HREF = "/jornada";
export const DANI_PLAN_HREF = "/jornada/plano";

const OPEN: EntryDecision = { kind: "abrir" };
const go = (to: string): EntryDecision => ({ kind: "ir", to });

/**
 * Aluna do fluxo antigo, com o SCALE liberado: tem plano anterior VÁLIDO (snapshot ativo). Só ter respondido
 * o questionário antigo não basta (D176). Mesma régua do portão (`hasLegacyPlan` no servidor).
 */
export const isLegacyStudent = (f: Pick<EntryFacts, "hasOldPlan">) => f.hasOldPlan;

export function decideEntry(route: EntryRoute, f: EntryFacts): EntryDecision {
  if (f.viewer !== "member") return OPEN;

  // Jornada da Dani (D190): porta única quando liberada e concluível.
  if (f.dani === "pendente") return go(DANI_JOURNEY_HREF);
  if (f.dani === "pronta") {
    if (route === "inicio") return OPEN;
    if (route === "onboarding") return go(HOME_HREF);
    return go(DANI_PLAN_HREF);
  }

  if (f.scale !== "persistido") {
    // Comportamento anterior, intacto.
    if (route === "onboarding") return OPEN;
    return f.hasOldProfile ? OPEN : go(OLD_ONBOARDING_HREF);
  }

  // Aluna antiga (plano anterior válido): plano anterior sempre acessível, nada forçado.
  if (isLegacyStudent(f)) {
    if (route === "onboarding") return OPEN; // “Ajustar meu plano” do plano anterior
    return f.hasOldProfile ? OPEN : go(OLD_ONBOARDING_HREF); // questionário de versão antiga: refazer, como antes
  }

  // Aluna nova com o SCALE liberado.
  if (!f.scaleRecord) return go(FIRST_ACCESS_HREF);
  if (route === "inicio") return OPEN;
  if (route === "onboarding") return go(HOME_HREF);
  return go(SCALE_PLAN_HREF);
}

/** Destinos que não passam por `decideEntry` (terminais). */
export const TERMINAL_HREFS: readonly string[] = [FIRST_ACCESS_HREF, SCALE_PLAN_HREF, DANI_JOURNEY_HREF, DANI_PLAN_HREF];

export const ROUTE_OF_HREF: Readonly<Record<string, EntryRoute>> = {
  [HOME_HREF]: "inicio",
  "/meu-plano": "meu-plano",
  [OLD_ONBOARDING_HREF]: "onboarding",
};
