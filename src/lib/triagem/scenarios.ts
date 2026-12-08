/**
 * Cenários de teste da triagem (dados FICTÍCIOS). Reaproveitados pelo motor na Etapa 02.
 * A–D vêm da tabela “Exemplos para o dev testar” (PDF p. 18); E e F foram pedidos no roteiro.
 * Respostas fora da tabela são escolhas neutras só para completar o formulário.
 */
import type { TriagemAnswers } from "./questions.ts";

const BASE_TEAM: TriagemAnswers = { whatsapp: "(11) 91234-5678", ocupacao: ["autonoma"], renda: "ate_1500", objetivo: "Ter uma renda extra com conteúdo" };
const BASE_ROUTINE: TriagemAnswers = { horas_semana: "3h", dia_producao: "sabado", trava: "falta_de_tempo", meta_30_dias: "primeira_venda" };

export const SCENARIOS = {
  /** A. Do zero, fora do Brasil, sem perfil (p. 18: B01, B02, Etapa 2, Etapa 3 bloqueada). */
  A_zero_fora_do_brasil: {
    nome: "Ana Teste",
    mora_brasil: "nao",
    ...BASE_TEAM,
    whatsapp: "+351 912 345 678",
    conta_afiliada: "nao_criei",
    seguidores: "sem_perfil",
    comissao: "nada",
    publica: "nunca_postei",
    perfil_modo: "minha_imagem",
    aparicao: ["rosto"],
    conta_creator: "sem_conta",
    criterios: "nao",
    produtos_em_casa: "nao",
    comprar_amostra: "ainda_nao_sei",
    categorias: ["beleza", "casa"],
    ...BASE_ROUTINE,
  },
  /** B. Tem conta, menos de 1.000 seguidores, 100% IA (p. 18: B03, Etapa 2, B15, B22; sem B14, B16, B21). */
  B_conta_poucos_seguidores_ia: {
    nome: "Bia Exemplo",
    mora_brasil: "sim",
    ...BASE_TEAM,
    conta_afiliada: "nao_criei",
    seguidores: "de_0_a_999",
    comissao: "nada",
    publica: "postei_sem_resultado",
    perfil_modo: "ia_100",
    conta_creator: "sim",
    vitrine: "ainda_nao",
    criterios: "tenho_duvidas",
    ...BASE_ROUTINE,
  },
  /** C. Afiliada aprovada, + de 1 mil, sem vendas (p. 18: sem Etapa 2; Etapa 3 sem B09; B29 na Etapa 5). */
  C_aprovada_sem_vendas: {
    nome: "Carla Modelo",
    mora_brasil: "sim",
    ...BASE_TEAM,
    conta_afiliada: "aprovada_sem_vendas",
    seguidores: "mais_de_1_mil",
    comissao: "nada",
    publica: "postei_sem_resultado",
    perfil_modo: "minha_imagem",
    aparicao: ["terceira_pessoa", "broll_pov"],
    conta_creator: "sim",
    vitrine: "sim",
    criterios: "tenho_duvidas",
    produtos_em_casa: "sim",
    produtos_em_casa_quais: "Escova secadora e organizador de gaveta",
    comprar_amostra: "pedir_amostra",
    categorias: ["casa", "beleza", "skincare"],
    ...BASE_ROUTINE,
    trava: "postei_e_nao_vendi",
  },
  /** D. Já vende, R$ 3 a 10 mil de comissão, conhece critérios (p. 18: sem Etapa 2; B13 recolhido; nível Avançada). */
  D_ja_vende: {
    nome: "Duda Fictícia",
    mora_brasil: "sim",
    ...BASE_TEAM,
    ocupacao: ["exclusiva_internet"],
    renda: "acima_5000",
    conta_afiliada: "ja_vendi",
    seguidores: "mais_de_2_mil",
    comissao: "de_3_a_10_mil",
    publica: "posto_com_frequencia",
    perfil_modo: "minha_imagem",
    aparicao: ["rosto", "terceira_pessoa", "broll_pov"],
    conta_creator: "sim",
    vitrine: "sim",
    criterios: "sim_e_uso",
    produtos_em_casa: "nao",
    comprar_amostra: "os_dois",
    categorias: ["moda"],
    ...BASE_ROUTINE,
    horas_semana: "mais_de_6h",
    meta_30_dias: "aumentar_comissao",
  },
} satisfies Record<string, TriagemAnswers>;
