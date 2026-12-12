# Privacidade — jornada da Dani (inventário técnico e proposta de aviso para revisão) · etapa 06, D189

**Nada aqui está aprovado.** O aviso de uso de dados da jornada (`DANI_PRIVACY_NOTICE` em `src/config/jornada-dani.ts`)
está `aguardando_aprovacao`; o aviso v5 da triagem SCALE (`PRIVACY_NOTICE`) também. Enquanto o aviso da jornada não for
aprovado, o servidor **não grava nada** da jornada no modo `lancamento` (`daniPersistBlock`, com teste); no modo
`homologacao` grava só para as contas do grupo controlado, como o SCALE. A especificação da Dani pede “Aceite de uso de
dados (LGPD) antes de entrar” (§2, notas do protótipo), mas a Dani não desenhou essa tela: onde e como o aceite aparece
é pendência dela + jurídico (`docs/REDESIGN_DANI_PENDENCIAS_FINAIS.md`).

A lista pública `DATA_INVENTORY` (`src/config/legal.ts`, página `/privacidade`) descreve o que o app trata **hoje** com
alunas reais; ela só deve receber os itens abaixo quando a coleta real for liberada (aprovação do aviso + migrations).

## 1. O que a jornada guarda (conferido com o código e as migrations 20261213–20261216)

| Dado | Onde (banco) | Finalidade | Origem |
|---|---|---|---|
| Respostas do quiz que montam o plano: nome (Q1), mora no Brasil (Q2), conta no TikTok (Q7), seguidores (Q8), Shop ativo (Q9), vitrine (Q13), tentando vender (Q10), quer aparecer (Q11), produtos em casa (Q15 + texto livre), categorias (Q17), horas por semana (Q18), dia de produzir (Q19), maior trava (Q20), meta de 30 dias (Q21) | `dani_journeys.answers` + data de cada resposta (`answered_at`) | Montar o plano e mostrar o próximo passo | Aluna |
| WhatsApp (Q3), ocupação (Q4), renda (Q5), objetivo (Q6, texto livre), comissão mensal (Q22) | `dani_team_answers` (tabela separada) | Time comercial/equipe (§13: “não mudam o plano”) | Aluna |
| Objetivo (Q6) reaproveitado no texto-modelo da apresentação dela (§5 “Entrei porque quero {objetivo da Q6}”) | só exibido para ela | Pré-preencher a apresentação | Aluna |
| Ponto de retomada do quiz | `dani_journeys.cursor` | Continuar de onde parou | Uso do app |
| Plano gerado: caminho, versão do motor, lista de cards, data, nº de recálculos | `generation`, `plan_input` | Manter o plano igual em qualquer aparelho | Servidor |
| Vídeos das boas-vindas: início e término reais | `videos` | Liberar a próxima etapa só com o vídeo assistido | Uso do app + hora do servidor |
| Apresentação na Tribo: rascunho (até 1.000 caracteres); texto e data só se publicada | `presentation` | Publicar no canal (ainda indefinido: nada é publicado) | Aluna |
| Progresso: “Já fiz”, “Fazer depois”, conclusões automáticas do B03, data do “Cheguei a 1.000”, histórico com data/hora (inclui cards que entraram/saíram em “Mudei de fase” e a meta escolhida) | `progress` | Mostrar o que fez e o próximo passo; nunca apagar o feito | Uso do app + servidor |
| Ferramentas dos cards: checklists e passos marcados; respostas da conferência do B03; sobrenome e @ escolhidos (B05); bio escolhida/editada (B06); números da calculadora (CTR, conversões — B13/B15/B32/B33); vídeos por dia (B41); meta e semanas (B26); diário de 30 dias e nº de seguidores (B37); “Já sei” (B35) | `tools` | Guardar as escolhas e anotações da aluna | Aluna |
| Consultas da equipe à jornada | `admin_audit_log` (`dani.detail`, `dani.detail.team`) | Prestação de contas | Servidor |

Nada da jornada fica no aparelho (sem `localStorage`; `DEVICE_STORAGE` inalterado, com teste). Respostas antigas
(onboarding, triagem SCALE) nunca são lidas nem convertidas pela jornada nova.

## 2. Quem da equipe vê (D189, conferido com `dani_admin_detail` e `permissions.ts`)

| Papel | Vê | Como |
|---|---|---|
| admin, support, expert (`students:read`) | Respostas do plano, situação do plano/progresso, vídeos, apresentação (status), histórico. A função devolve a linha da jornada (inclui ferramentas e rascunho), a tela mostra só o resumo | Gestão → Alunas → detalhe, sessão própria, auditado |
| admin (`students:sensitive`) | + Q3–Q6 e Q22 | Pedido explícito (“Mostrar dados para a equipe”), auditado à parte |
| Aluna / anônimo | Nada pela API (RLS sem política; funções `dani_load/dani_save` só `service_role`) | — |
| Nina | **Nada** da jornada nova (não há fase “jornada da Dani” na Nina; guias novos em rascunho) | — |

## 3. Proposta de aviso para revisão (NÃO usada pelo app)

> Texto-base para o jurídico/operador, no mesmo formato do aviso v5. Descreve só o que o app faz. Base legal,
> retenção e necessidade das perguntas comerciais seguem pendentes (`docs/PRIVACIDADE_MATRIZ.md` §3).

- **Como usamos as suas respostas.** O seu plano é montado com as respostas sobre o seu momento no TikTok, se você
  quer aparecer nos vídeos, produtos, categorias, rotina, maior trava e meta. WhatsApp, ocupação, renda, objetivo e
  comissão mensal ficam com a equipe MVF e não mudam o seu plano.
- **Onde fica guardado.** Respostas, plano, progresso, o que você marca e escreve nas ferramentas dos cards (como @,
  bio, números da calculadora, diário e metas) e o rascunho da sua apresentação ficam na sua conta, não no aparelho.
- **Quem pode ver.** Só pessoas autorizadas da equipe MVF; WhatsApp, ocupação, renda, objetivo e comissão só a
  administração. Cada consulta fica registrada. A Nina não recebe as suas respostas.
- **Seus direitos.** Pedir acesso, correção, cópia ou exclusão pelo canal oficial (`COMPANY.supportChannel`).
- **O que o aceite significa.** Confirma que você leu e entendeu; não autoriza outro uso.

Para aprovar: decisão registrada em `docs/DECISOES.md` + `DANI_PRIVACY_NOTICE.status = "aprovado"` + tela de aceite
definida pela Dani + itens da §1 em `DATA_INVENTORY` (há teste comparando o inventário com o código).
