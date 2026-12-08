/**
 * Regras nomeadas do plano (condições do PDF, p. 5–18). Puro e determinístico.
 * Usam só IDs canônicos da triagem — nunca textos de interface — e NUNCA os dados da equipe
 * (WhatsApp, renda, ocupação, objetivo), que nem chegam ao `planInput`.
 */
import type { TriagemPlanInput } from "../triagem/contract.ts";
import type { RuleId } from "./types.ts";

export interface RuleContext {
  input: TriagemPlanInput;
  shopUnlocked: boolean;
}

const cats = (i: TriagemPlanInput) => i.categorias ?? [];
const has = (i: TriagemPlanInput, ...c: string[]) => cats(i).some((x) => c.includes(x));
const appear = (i: TriagemPlanInput, f: "rosto" | "terceira_pessoa" | "broll_pov") => i.perfil.modo === "minha_imagem" && i.perfil.aparicao.includes(f);

/** B02: pergunta 12 = Sem conta, ou 8 = Sem perfil (p. 7). */
export const needsNewAccount = (i: TriagemPlanInput) => i.contaCreator === "sem_conta" || i.seguidores === "sem_perfil";

export const RULES: Readonly<Record<RuleId, (c: RuleContext) => boolean>> = {
  sempre: () => true,
  fora_do_brasil: ({ input }) => input.moraNoBrasil === "nao",
  criar_conta: ({ input }) => needsNewAccount(input),
  // B03: 12 = Não/Não sei, ou 12 = Sim (até “Já fiz”, tratado por hideWhenComplete). Exclusivo com o B02.
  conferir_conta: ({ input }) => !needsNewAccount(input) && ["nao", "nao_sei", "sim"].includes(input.contaCreator),
  shop_nao_liberado: ({ shopUnlocked }) => !shopUnlocked,
  afiliada_nao_criei: ({ input }) => input.contaAfiliada === "nao_criei",
  afiliada_nao_aprovada: ({ input }) => input.contaAfiliada === "nao_aprovada",
  // B11: 13 = Ainda não ou Não sei. Pergunta pulada (sem conta) = informação pendente, nunca “Sim”.
  vitrine_falta: ({ input }) => input.vitrine === "ainda_nao" || input.vitrine === "nao_sei_como" || input.vitrine === null,
  imagem: ({ input }) => input.perfil.modo === "minha_imagem",
  ia: ({ input }) => input.perfil.modo === "ia_100",
  imagem_com_compra: ({ input }) => input.perfil.modo === "minha_imagem" && input.comprarOuAmostra !== null,
  tem_categorias: ({ input }) => input.perfil.modo === "minha_imagem" && cats(input).length > 0,
  categorias_numi: ({ input }) => input.perfil.modo === "minha_imagem" && has(input, "beleza", "saude", "cosmetico", "skincare"),
  nunca_postei: ({ input }) => input.publica === "nunca_postei",
  ja_posta: ({ input }) => input.publica === "postei_sem_resultado" || input.publica === "posto_com_frequencia",
  produtos_em_casa_sim: ({ input }) => input.produtosEmCasa?.tem === "sim",
  produtos_em_casa_nao: ({ input }) => input.produtosEmCasa?.tem === "nao",
  aparece_rosto: ({ input }) => appear(input, "rosto"),
  aparece_terceira_pessoa: ({ input }) => appear(input, "terceira_pessoa"),
  aparece_broll_pov: ({ input }) => appear(input, "broll_pov"),
  cat_beleza_maquiagem_skincare: ({ input }) => has(input, "beleza", "maquiagem", "skincare"),
  cat_casa: ({ input }) => has(input, "casa"),
  cat_moda: ({ input }) => has(input, "moda"),
  cat_saude: ({ input }) => has(input, "saude"),
  cat_bebe: ({ input }) => has(input, "bebe"),
  cat_pet: ({ input }) => has(input, "pet"),
  cat_sem_linha_na_tabela: ({ input }) => has(input, "cosmetico", "outras"),
};

/** “Shop liberado” (p. 5): 8 = “+ de 1 mil”/“+ de 2 mil”, OU 7 = “Aprovada sem vendas”/“Já vendi”, OU marco. */
export function shopUnlockedVia(input: TriagemPlanInput, milestoneAt: string | null): "seguidores" | "afiliada" | "marco" | null {
  if (input.seguidores === "mais_de_1_mil" || input.seguidores === "mais_de_2_mil") return "seguidores";
  if (input.contaAfiliada === "aprovada_sem_vendas" || input.contaAfiliada === "ja_vendi") return "afiliada";
  if (milestoneAt) return "marco";
  return null;
}

/** B29 em destaque: pergunta 10 = “Sem resultado” ou pergunta 20 = “Postei e não vendi” (p. 17). */
export const b29Highlighted = (i: TriagemPlanInput) => i.publica === "postei_sem_resultado" || i.trava === "postei_e_nao_vendi";

/** B13 recolhido quando a pergunta 14 = “Sim, e uso” (p. 11). Recolhido não é concluído. */
export const b13Collapsed = (i: TriagemPlanInput) => i.criterios === "sim_e_uso";

/** Sem vendas declaradas: passos que dependem de um resultado prévio ficam aguardando (B30). */
export const hasPriorSales = (i: TriagemPlanInput) => i.contaAfiliada === "ja_vendi" || i.comissao !== "nada";
