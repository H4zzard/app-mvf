# Módulos ainda demonstrativos: inventário técnico para torná-los operacionais

Situação em 09/12/2026. Estes módulos existem só na demonstração local (`MVF_DEMO_MODE=true`, estado em memória,
`src/lib/demo/store.ts`). Para alunas reais aparecem como “Em breve” (`DemoModule`, decidido no servidor).

**Regra (D194):** não existe mais prévia para contas reais (`MVF_PREVIEW_MODULES` removida do código). Aulas, Estúdio IA,
Produtos, Vídeos Virais, Perfil e Nina já são reais e não dependem de nenhuma variável de demonstração.
Nenhum dado fictício chega a aluna real.

Legenda das colunas: **Banco** = tabelas/funções/RLS que faltam; **Conteúdo** = o que a equipe precisa fornecer;
**Regra** = decisão de produto pendente; **Código** = trabalho de app.

| Módulo | Estado da demo | Banco (falta) | Conteúdo (falta) | Regra (falta) | Código (falta) |
|---|---|---|---|---|---|
| Aulas + progresso de reprodução | catálogo oficial + exemplos; `lessonsDone` em memória | tabela de aulas concluídas por aluna (RLS própria), função de marcar/desmarcar | vídeos hospedados (YouTube/Vimeo privados) e IDs no `catalogo-oficial.json`; 11 aulas do SCALE sem `catalogLessonId` | se “assistir” conclui algo (hoje nunca conclui tarefa) | trocar `lessonsDone` da demo por Server Action; `MEMBER_LESSONS_LIVE` na Nina |
| Estúdio IA | 3 ferramentas de texto, “modelo local (sem IA)” | rascunhos/personagens salvos (se forem guardados) | revisão dos roteiros oficiais | provedor de linguagem no servidor, limites e custo | integração DeepSeek só no servidor (ver `docs/ESTUDIO_IA.md`); sem `fetch` no cliente |
| Favoritos | `favorites` em memória | tabela de favoritos por aluna | — | o que pode ser favoritado | Server Actions + leitura no servidor |
| Conquistas | marcos de `xp.ts` | eventos de XP ou derivação do progresso real (`user_task_progress` / SCALE) | selos e textos oficiais | pontos e níveis (Em aberto) | `computeXp` lendo progresso real; nunca nível do método (B27) |
| Ranking | XP da demo | visão agregada sem dado pessoal | — | critério (nunca vendas), privacidade/opt-in | página só com dados reais |
| Desafios | `challengesClaimed` | desafios, adesão com linha de base, resgates únicos | regulamento (`POLICIES.prizesRules`) | prêmios e elegibilidade | Server Actions auditadas |
| Recompensas | `rewardsRedeemed` | saldo e resgates | catálogo de recompensas | regras de pontos | idem |
| Comunidade (Tribo) — conta real: chat geral + avisos por turma REAIS (D201); demo local: | posts/curtidas/denúncias simulados | posts, curtidas, denúncias, moderação, RLS | regras de convivência | moderação, salas Elite+/Icon | papéis de moderação em `permissions.ts` |
| Lives | eventos demonstrativos sem data | — (agenda é arquivo) | `agenda-oficial.json` com datas, links e gravações | política de gravação | lembrete real (hoje só registro local) |
| Materiais | lista de exemplo | — ou armazenamento privado | arquivos oficiais (fora de `public/`) | quem acessa | entrega por URL assinada |
| FAQ (Regras/FAQ) | **REAL desde D200**: guias aprovados da Nina + `legal.ts` + regras (`src/lib/ajuda/content.ts`) | — | — | — | — |
| Central de Suporte | **REAL desde D200**: Nina + WhatsApp oficial + atalhos + FAQ (sem tickets) | tickets, anexos bloqueados, RLS (se um dia houver tickets) | — | prazos de atendimento | tickets simulados da demo não foram levados para a conta real |
| Gestão editorial real | `/gestao` demonstrativo (só dev); textos SCALE por CLI | publicação editorial no banco (hoje: arquivo + CLI + deploy, D164) | — | quem aprova/publica (A11) | editor real com papel `content:*` e auditoria |

**Já operacionais com portão real:** Marketplace (só produto oficial aprovado), Vídeos Virais (catálogo oficial,
reprodução autorizada no servidor), chat da Nina (quando ligado), plano de ação MVF SCALE, Gestão real de alunas.
