# MVF — Redesign Dani | execução em seis etapas

Coloque a pasta inteira `MVF_REDESIGN_DANI` na raiz do repositório do App MVF. Não substitua arquivos do código por HTML do protótipo; esta pasta é referência de implementação. Mantenha os originais intactos.

A cada etapa, abra o arquivo de prompt correspondente e envie ao Claude Code a instrução:
`Leia e execute integralmente MVF_REDESIGN_DANI/PROMPT_...md. Siga os cinco arquivos de referência da mesma pasta. Execute somente esta etapa.`

Comece pela etapa 01. Ela inclui a leitura inicial e a confirmação exigida pelo documento da Dani. Só envie a seguinte após concluir a anterior. Não cole todos os seis prompts de uma vez.

1. `PROMPT_01_FUNDACAO_DESIGN_ESCURO.md` — Fundação, auditoria inicial, design escuro global e navegação.
2. `PROMPT_02_QUIZ_GERACAO_BOAS_VINDAS.md` — Novo quiz, geração do plano, três vídeos obrigatórios e apresentação.
3. `PROMPT_03_MOTOR_MAPA_10_PERFIS.md` — Motor de regras, quatro caminhos e mapa personalizado.
4. `PROMPT_04_CATALOGO_39_CARDS.md` — Molde único e catálogo integral dos 39 cards.
5. `PROMPT_05_INTERACOES_RECALCULO_METAS.md` — Ferramentas interativas, persistência, metas e Mudei de fase.
6. `PROMPT_06_VALIDACAO_FIEL_INTEGRACAO.md` — Validação integral e preparação da publicação.

## Preservação da fonte

Os cinco arquivos enviados foram copiados byte por byte. Os 6 prompts contêm todos os trechos do `PROMPT-PARA-O-CLAUDE-DO-DEV.md`, sem reescrita, incluindo os 39 cards e o Anexo A. A ordem das seções entre os prompts foi agrupada conforme as dependências da implementação; o arquivo completo continua disponível.

A pasta `assets/` contém os 86 JPEG da coleção `IMG` e os 2 JPEG da coleção `PRINTS` (proton e wind), extraídos diretamente do HTML por decodificação Base64, sem recompressão, corte ou alteração.

O tema único escuro é obrigatório. Os arquivos descrevem em detalhe a jornada do plano personalizado; outras áreas são citadas como existentes ou pontos de entrada, não como protótipos completos. O escuro é aplicado globalmente, sem inventar novos desenhos para as áreas não especificadas.

A seção 13 e o Anexo A foram preservados. As pendências não são autorização para o dev decidir pela Dani.
