# Matriz de tratamento de dados: para revisão jurídica

Situação em 09/12/2026 (D177). **Este documento é uma PROPOSTA.** A coluna “Base legal proposta” traz hipóteses
da equipe para o jurídico confirmar ou trocar. Nenhuma delas está aprovada e nenhuma aparece para as alunas.
`privacyNotice` e `LEGAL_STATUS` continuam pendentes.

Fontes: `DATA_INVENTORY`, `TEAM_ACCESS` e `VENDORS` (`src/config/legal.ts`), aviso `PRIVACY_NOTICE` v5 (D180)
(`src/config/primeiro-acesso.ts`), perguntas (`src/lib/triagem/questions.ts`). Os testes garantem que essas
fontes batem com o código.

Controladora: DG Empreendimentos Digitais LTDA (Inva Educação), CNPJ 57.691.641/0001-57.
Canal: WhatsApp +55 (48) 99813-8056 (`https://wa.me/5548998138056`). Encarregado: **não definido**.

## 1. Matriz

Legenda da base legal proposta (art. 7º da LGPD): **V** = execução de contrato ou procedimentos preliminares;
**IX** = legítimo interesse (exige teste de balanceamento documentado); **II** = cumprimento de obrigação legal;
**I** = consentimento.

| # | Dados | Finalidade | Necessidade (o que acontece sem o dado) | Quem acessa | Sai do app para | Base legal proposta | Pergunta ao jurídico |
|---|---|---|---|---|---|---|---|
| 1 | E-mail da compra | Enviar o link de acesso; conferir compra ativa | Sem ele não há login nem vínculo com a compra | Sistema; administração | Supabase, provedor de e-mail | V | — |
| 2 | Pedido Kiwify (número, produto, situação, datas) | Liberar ou encerrar o acesso | Sem ele não há como saber se o acesso é devido | Sistema; administração | (vem da Kiwify) | V; II para o que for fiscal | Guarda após reembolso/estorno |
| 3 | Triagem que monta o plano (nome, Brasil/exterior, conta, afiliada, seguidores, faixa de comissão, publica, perfil próprio/IA, formatos, produtos em casa, amostra, categorias, horas, dia, trava, meta) | Montar o plano de ação e o próximo passo; comissão define o nível do método | Obrigatórias e necessárias: o motor não monta o plano sem elas | Aluna; administração, suporte e especialistas (consultas registradas) | Supabase | V (é o serviço contratado) | Confirmar V para todas; texto livre “produtos em casa” |
| 4 | **Perguntas 3–6:** WhatsApp, ocupação, faixa de renda pessoal, objetivo principal | Acompanhamento individual; compreender o contexto profissional e financeiro; identificar expectativas | **Obrigatórias por decisão empresarial (D177, opção B)**; NÃO são usadas pelo motor (o plano sai igual sem elas) | Só administração (`students:sensitive`), consultas registradas | Supabase. Nunca para a DeepSeek; nunca publicidade | IX (hipótese) ou I | Ver §2: a obrigatoriedade passa no teste de necessidade? |
| 5 | Nome, @, bio e declaração sobre a foto | Guardar escolhas do perfil para a aluna copiar e conferir | Sem eles a aluna perde as escolhas | Aluna; administração, suporte e especialistas | Supabase | V | — |
| 6 | Versão e data da ciência do aviso | Provar que o aviso foi apresentado | Sem isso não há registro da transparência | Sistema; administração | Supabase | II (prestação de contas) ou IX | O aceite é ciência, não consentimento (confirmar) |
| 7 | Vídeos do primeiro acesso, plano, progresso, histórico | Mostrar próximo passo, progresso e manter o plano em qualquer aparelho | Sem eles o serviço não funciona | Aluna; administração, suporte e especialistas | Supabase | V | Guarda após o fim do acesso de 12 meses |
| 8 | Espaço de trabalho (produto, análises, peça IA, meta de vídeos, diagnóstico, anotações) | Guardar escolhas e anotações da aluna | Opcionais na prática: a aluna decide preencher | Aluna; administração, suporte e especialistas | Supabase | V | — |
| 9 | Registro de consultas da equipe | Segurança e prestação de contas | Sem ele não há como auditar acesso às respostas | Administração | Supabase | IX ou II | Prazo de guarda do registro |
| 10 | Conversas com a Nina | Responder dúvidas, continuidade, encaminhar à equipe | Sem elas o suporte não funciona | Aluna; equipe de suporte (exportação auditada) | Supabase; **DeepSeek** (texto da conversa + fase do plano; sem e-mail, nome, triagem) | V ou IX | Transferência internacional (art. 33) para a DeepSeek; retenção (`MVF_SUPPORT_RETENTION_DAYS`) |
| 11 | Registros técnicos (IP, páginas) | Segurança e funcionamento | Necessários à operação | Hospedagem | Vercel | IX; II (Marco Civil, art. 15, se aplicável) | Enquadramento como provedora de aplicação e prazo |
| 12 | Cookies essenciais (login, retorno) | Manter a sessão | Sem eles não há login | Sistema | Supabase | V / IX (essenciais) | — |

## 2. Perguntas 3–6: decisão empresarial × validação jurídica

- **Decisão empresarial (D177, opção B):** as quatro perguntas continuam obrigatórias, conforme a metodologia,
  restritas à administração e fora do motor do plano. Finalidades declaradas: acompanhamento individual,
  compreensão do contexto profissional e financeiro e identificação das expectativas.
- **Ainda NÃO validado pelo jurídico:**
  1. Se a obrigatoriedade passa no teste de necessidade (art. 6º, III): o plano funciona sem esses dados.
  2. Qual base legal: legítimo interesse exige teste de balanceamento documentado (e o direito de oposição);
     consentimento exigiria tornar as perguntas opcionais e permitir revogação, o que contradiz a obrigatoriedade.
  3. Se a faixa de renda pessoal merece cuidado adicional (não é dado sensível do art. 5º, II, mas é financeiro).
  4. Prazo de guarda dessas respostas.
- **Compromissos já no código:** não vão para a DeepSeek (teste em `support-ai`), não aparecem nas telas do plano,
  não são usadas para publicidade (texto do aviso), consulta só pela administração e registrada.

## 3. Pendências, separadas

**Indispensáveis para aprovar o aviso de dados (`privacyNotice`):**
- Aprovação do texto v5 pelo operador (v5 = v4 com a obrigação de responder separada da necessidade técnica, D180).
- Validação jurídica da obrigatoriedade das perguntas 3–6 e da base legal (linha 4 e §2).
- Confirmação de que o aceite como **ciência** (e não consentimento) é adequado para as linhas 3 a 8.

**Jornada da Dani (D189) — aviso próprio, separado do v5:**
- Inventário técnico, acessos da equipe e proposta de texto em `docs/PRIVACIDADE_JORNADA_DANI.md`.
- `DANI_PRIVACY_NOTICE` (`src/config/jornada-dani.ts`) pendente: sem ele a jornada não grava no modo `lancamento`.
- A tela do aceite (“antes de entrar”, §2 da especificação) não foi desenhada pela Dani.
- Q22 (comissão mensal) e o texto livre da Q6 são dados comerciais novos (tabela `dani_team_answers`).

**Jurídicas ou comerciais de outras funcionalidades:**
- Retenção das conversas da Nina e transferência internacional para a DeepSeek (linha 10).
- Regulamento de prêmios/desafios, uso do conteúdo das aulas, foro.

**Podem continuar “A confirmar” sem prejudicar a jornada SCALE:**
- Retenção dos dados da conta e após reembolso; prazo de resposta a pedidos de titulares.
- Nome e canal próprio do encarregado (os pedidos vão pelo canal oficial).
- Bases legais por finalidade na política pública (até o jurídico concluir esta matriz).
