/**
 * Os 10 perfis da spec §9.1 como RESPOSTAS do quiz (para testes e a prévia local do mapa).
 * Não é dado de aluna: são as combinações que definem cada perfil, mais respostas neutras de rotina
 * iguais às do caso-base do protótipo (`BASE`: nome “Ana”, categorias, horas, dia, trava).
 * Q3–Q6/Q22 (time comercial) ficam de fora: não mudam o plano.
 */
import type { DaniAnswers } from "./quiz.ts";

export type Q11 = "Sim, quero aparecer" | "Não quero aparecer";
export const Q11_OPTIONS: readonly Q11[] = ["Sim, quero aparecer", "Não quero aparecer"];

export interface DaniProfile {
  n: number;
  /** Nome do perfil (spec §9.1). */
  nome: string;
  /** Respostas que definem o perfil (spec §9.1). */
  define: Record<string, string>;
}

const META1 = "Tenho 1.000 seguidores e quero fazer minha primeira venda";

export const PERFIS: readonly DaniProfile[] = [
  { n: 1, nome: "Do zero, Brasil, sem conta", define: { 2: "Sim", 7: "Não" } },
  { n: 2, nome: "Do zero, Brasil, já tem conta (<1.000)", define: { 2: "Sim", 7: "Sim", 8: "0 a 999" } },
  { n: 3, nome: "Do zero, fora do Brasil", define: { 2: "Não", 7: "Não" } },
  { n: 4, nome: "1.000 seguidores, Shop ainda não ativo", define: { 2: "Sim", 7: "Sim", 8: "1.000 ou mais", 9: "Ainda não", 21: META1 } },
  { n: 5, nome: "1.000 seguidores, Shop não aprovado", define: { 2: "Sim", 7: "Sim", 8: "1.000 ou mais", 9: "Pedi e não fui aprovada", 21: META1 } },
  { n: 6, nome: "Shop ativo, sem vitrine", define: { 2: "Sim", 7: "Sim", 8: "1.000 ou mais", 9: "Sim", 13: "Ainda não", 21: META1 } },
  {
    n: 7,
    nome: "Shop ativo, vitrine, não postou",
    define: { 2: "Sim", 7: "Sim", 8: "1.000 ou mais", 9: "Sim", 13: "Sim", 10: "Ainda não postei vídeo de produto", 21: META1 },
  },
  { n: 8, nome: "Shop ativo, postou e não vendeu", define: { 2: "Sim", 7: "Sim", 8: "1.000 ou mais", 9: "Sim", 13: "Sim", 10: "Postei e não vendi", 21: META1 } },
  {
    n: 9,
    nome: "Shop ativo, vendeu pouco",
    define: { 2: "Sim", 7: "Sim", 8: "1.000 ou mais", 9: "Sim", 13: "Sim", 10: "Já vendi", 21: "Vendi pouco e quero achar meu produto campeão" },
  },
  {
    n: 10,
    nome: "Shop ativo, vende e quer escalar",
    define: { 2: "Sim", 7: "Sim", 8: "1.000 ou mais", 9: "Sim", 13: "Sim", 10: "Já vendi", 21: "Quero escalar mais ainda minhas vendas" },
  },
];

/** Respostas completas (para o plano) do perfil `n` com a Q11 escolhida. `extra` sobrepõe (ex.: Q15). */
export function profileAnswers(n: number, q11: Q11, extra: Record<string, string | string[]> = {}): DaniAnswers {
  const p = PERFIS.find((x) => x.n === n);
  if (!p) throw new Error(`perfil desconhecido: ${n}`);
  return { 1: "Ana", 11: q11, 15: "Não", 17: ["Beleza", "Casa"], 18: "3 horas", 19: "Sábado", 20: ["Vergonha", "Falta de tempo"], ...p.define, ...extra };
}
