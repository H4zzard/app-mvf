/**
 * Contrato de saída da triagem → futuro motor determinístico (Etapa 02).
 *
 * Separa, sem fontes contraditórias:
 * - `informed`: respostas aplicáveis e válidas;
 * - `notApplicable`: perguntas puladas por condição (com o motivo) — NUNCA viram “Não”;
 * - `pending`: aplicáveis ainda sem resposta válida;
 * - `retainedDraft`: respostas guardadas que hoje não se aplicam (não entram no plano);
 * - `teamData`: perguntas 3 a 6, só para a equipe (não mudam o plano, p. 5);
 * - `planInput`: SÓ o que o motor pode usar (aplicável, válido, uso “plano”).
 *
 * Não monta plano, não chama IA e não calcula variáveis do motor (ex.: “Shop liberado”).
 */
import { partConfirmed, setupFieldsForPlan, stepStatus, type AccountSetupState, type SetupStepStatus } from "./account-setup.ts";
import { ALL_FIELDS, QUESTIONS, TRIAGEM_VERSION, type FieldId, type QuestionId, type TriagemAnswers } from "./questions.ts";
import { applicability, cleanText, normalizeWhatsapp, validateField } from "./rules.ts";

type Value<T> = T | null;

/** Entrada do motor da Etapa 02. `null` = não se aplica (nunca resposta inventada). */
export interface TriagemPlanInput {
  version: typeof TRIAGEM_VERSION;
  nome: string;
  moraNoBrasil: "sim" | "nao";
  contaAfiliada: "nao_criei" | "nao_aprovada" | "aprovada_sem_vendas" | "ja_vendi";
  seguidores: "sem_perfil" | "de_0_a_999" | "mais_de_1_mil" | "mais_de_2_mil";
  comissao: "nada" | "ate_500" | "de_500_a_3_mil" | "de_3_a_10_mil" | "acima_10_mil";
  publica: "nunca_postei" | "postei_sem_resultado" | "posto_com_frequencia";
  perfil: { modo: "minha_imagem"; aparicao: ("rosto" | "terceira_pessoa" | "broll_pov")[] } | { modo: "ia_100"; aparicao: null };
  contaCreator: "sim" | "nao" | "nao_sei" | "sem_conta";
  vitrine: Value<"sim" | "ainda_nao" | "nao_sei_como">;
  criterios: "sim_e_uso" | "tenho_duvidas" | "nao";
  produtosEmCasa: Value<{ tem: "sim"; quais: string } | { tem: "nao"; quais: null }>;
  comprarOuAmostra: Value<"comprar" | "pedir_amostra" | "os_dois" | "ainda_nao_sei">;
  categorias: Value<string[]>;
  horasSemana: "de_1_a_2h" | "3h" | "de_4_a_6h" | "mais_de_6h";
  diaProducao: "segunda" | "terca" | "quarta" | "quinta" | "sexta" | "sabado" | "domingo";
  trava: "vergonha" | "nao_sei_o_que_falar" | "nao_sei_escolher_produto" | "falta_de_tempo" | "nao_sei_editar" | "postei_e_nao_vendi";
  meta30Dias: "primeira_venda" | "chegar_2_mil_seguidores" | "vender_com_constancia" | "aumentar_comissao";
  /** Declarações da estruturação da conta (o motor decide o que vira tarefa concluída). */
  estruturaConta: {
    foto: SetupStepStatus;
    nomeArroba: SetupStepStatus;
    /** Nome e @ confirmados separadamente (p. 8). */
    nomeConfirmado: boolean;
    arrobaConfirmado: boolean;
    bio: SetupStepStatus;
    campos: ReturnType<typeof setupFieldsForPlan>;
  };
}

/** Perguntas 3 a 6: salvas para a equipe, fora do plano. Dados pessoais — tratar com cuidado. */
export interface TriagemTeamData {
  whatsappE164: string;
  ocupacao: string[];
  renda: string;
  objetivo: string;
}

export interface TriagemConsolidation {
  version: typeof TRIAGEM_VERSION;
  informed: Partial<Record<FieldId, string | string[]>>;
  notApplicable: { field: FieldId; reason: string }[];
  pending: { field: FieldId; message: string }[];
  retainedDraft: FieldId[];
}

export function consolidate(answers: TriagemAnswers): TriagemConsolidation {
  const informed: TriagemConsolidation["informed"] = {};
  const notApplicable: TriagemConsolidation["notApplicable"] = [];
  const pending: TriagemConsolidation["pending"] = [];
  const retainedDraft: FieldId[] = [];
  for (const f of ALL_FIELDS) {
    const app = applicability(f.id, answers);
    if (!app.applies) {
      notApplicable.push({ field: f.id, reason: app.reason });
      if (answers[f.id] !== undefined) retainedDraft.push(f.id);
      continue;
    }
    const error = validateField(f.id, answers);
    if (error) pending.push({ field: f.id, message: error });
    else informed[f.id] = answers[f.id];
  }
  return { version: TRIAGEM_VERSION, informed, notApplicable, pending, retainedDraft };
}

export interface TriagemSubmission {
  version: typeof TRIAGEM_VERSION;
  planInput: TriagemPlanInput;
  teamData: TriagemTeamData;
  consolidation: TriagemConsolidation;
}

export type SubmissionResult = { ok: true; submission: TriagemSubmission } | { ok: false; pending: TriagemConsolidation["pending"] };

/**
 * Valida TODAS as respostas aplicáveis e monta a entrega para a Etapa 02.
 * Só a partir de `informed` (respostas inaplicáveis guardadas nunca chegam ao motor).
 */
export function buildSubmission(answers: TriagemAnswers, setup: AccountSetupState): SubmissionResult {
  const c = consolidate(answers);
  if (c.pending.length > 0) return { ok: false, pending: c.pending };
  const i = c.informed;
  const s = (id: FieldId) => i[id] as string;
  const opt = <T extends string>(id: FieldId) => (i[id] === undefined ? null : (i[id] as T));

  const perfil: TriagemPlanInput["perfil"] =
    s("perfil_modo") === "ia_100"
      ? { modo: "ia_100", aparicao: null }
      : { modo: "minha_imagem", aparicao: [...(i.aparicao as ("rosto" | "terceira_pessoa" | "broll_pov")[])] };

  const temEmCasa = opt<"sim" | "nao">("produtos_em_casa");
  const produtosEmCasa: TriagemPlanInput["produtosEmCasa"] =
    temEmCasa === null ? null : temEmCasa === "sim" ? { tem: "sim", quais: cleanText(s("produtos_em_casa_quais")) } : { tem: "nao", quais: null };

  const planInput: TriagemPlanInput = {
    version: TRIAGEM_VERSION,
    nome: cleanText(s("nome")),
    moraNoBrasil: s("mora_brasil") as TriagemPlanInput["moraNoBrasil"],
    contaAfiliada: s("conta_afiliada") as TriagemPlanInput["contaAfiliada"],
    seguidores: s("seguidores") as TriagemPlanInput["seguidores"],
    comissao: s("comissao") as TriagemPlanInput["comissao"],
    publica: s("publica") as TriagemPlanInput["publica"],
    perfil,
    contaCreator: s("conta_creator") as TriagemPlanInput["contaCreator"],
    vitrine: opt("vitrine"),
    criterios: s("criterios") as TriagemPlanInput["criterios"],
    produtosEmCasa,
    comprarOuAmostra: opt("comprar_amostra"),
    categorias: i.categorias === undefined ? null : [...(i.categorias as string[])],
    horasSemana: s("horas_semana") as TriagemPlanInput["horasSemana"],
    diaProducao: s("dia_producao") as TriagemPlanInput["diaProducao"],
    trava: s("trava") as TriagemPlanInput["trava"],
    meta30Dias: s("meta_30_dias") as TriagemPlanInput["meta30Dias"],
    estruturaConta: {
      foto: stepStatus(setup, "foto"),
      nomeArroba: stepStatus(setup, "nome_arroba"),
      nomeConfirmado: partConfirmed(setup, "nome"),
      arrobaConfirmado: partConfirmed(setup, "arroba"),
      bio: stepStatus(setup, "bio"),
      campos: setupFieldsForPlan(setup),
    },
  };

  const phone = normalizeWhatsapp(s("whatsapp"));
  const teamData: TriagemTeamData = {
    whatsappE164: phone.ok ? phone.e164 : "",
    ocupacao: [...(i.ocupacao as string[])],
    renda: s("renda"),
    objetivo: cleanText(s("objetivo")),
  };

  return { ok: true, submission: { version: TRIAGEM_VERSION, planInput, teamData, consolidation: c } };
}

/** Perguntas cujo uso é só da equipe (3 a 6). */
export const TEAM_ONLY_QUESTIONS: readonly QuestionId[] = QUESTIONS.filter((q) => q.usage === "equipe").map((q) => q.id);
