# Comunidade real, turmas e conta manual (D201)

## Turmas

| Turma | Produto na Kiwify | ID do produto |
|---|---|---|
| MVF | MVF | `73e13b60-f6cb-11f0-ad0a-a7eee4c88b39` |
| MVF SCALE | Acompanhamento MVF SCALE | `3b23cf60-e512-11f0-85d7-73a1fe40d39f` |

- Fonte única no código: `src/config/turmas.ts`. No banco: `turma_products` (gravada pela migration; há teste comparando).
- Turma = produto de uma compra ATIVA (`purchase_entitlements.product_id`). Quem tem os dois é SCALE.
- Conta manual criada pela Gestão grava o ID do produto da turma escolhida. Conta manual antiga (`product_id = manual`)
  não tem turma: abra Gestão → Alunas → “Adicionar aluna manualmente” com o mesmo e-mail e escolha a turma.
- Para compras do SCALE darem acesso sozinhas, `KIWIFY_ALLOWED_PRODUCT_IDS` (Vercel) precisa ter também o ID do SCALE.

## Tribo (aba do menu desde a D202, `/comunidade`)

| Aba | Quem vê | Quem escreve / entra |
|---|---|---|
| Lives (D202) | todas com acesso ativo + equipe | entram: turma MVF SCALE + equipe |
| Avisos MVF | turmas MVF e MVF SCALE + equipe | equipe (admin, especialista, suporte, moderação) |
| Avisos SCALE | turma MVF SCALE + equipe | equipe (admin, especialista, suporte, moderação) |

- D203: a turma MVF não vê nada do SCALE (avisos e aulas); a turma SCALE vê tudo do SCALE e do MVF. Módulos do SCALE:
  `SCALE_ONLY_MODULE_IDS` em `src/lib/turmas/acesso.ts`. Perfil mostra o e-mail da conta conectada.

- O **chat geral saiu** (D202). O canal `geral` continua no banco (histórico), mas o app não lê nem escreve nele.
- Tag **Equipe MVF** ao lado do nome de quem é da equipe (papel no banco).

## Lives (D202)

- Cadastro em **Gestão → Lives** (admin e especialista): Nova live → título, descrição, data/hora (Brasília), thumb
  16:9 (ideal 1280 × 720, até 3 MB), link da live, link da gravação, situação (Agendada / Ao vivo agora / Encerrada)
  e “Mostrar para as alunas”. Vale na hora (até 30 s), sem rascunho. Tudo auditado com o id da conta.
- “Ao vivo agora” = selo **AO VIVO** piscando no canto superior direito da thumb + aviso no Início. Exige o link da live.
- Todas veem as lives. O link só sai do servidor para a turma SCALE e a equipe (`livesForViewer`). As demais, ao tocar,
  veem o convite do SCALE com desconto de aluna: link de compra e texto da condição cadastrados por um admin na mesma
  tela. Sem link, o convite leva ao WhatsApp oficial (`COMPANY.supportChannel`). Nada de preço inventado.
- Votação de presença (D203/D205): enquanto “Agendada”, a turma SCALE toca no único botão “Vou participar” (tocar de
  novo desmarca, gravado como `going = false`). Todas veem quem confirmou, com a tag SCALE; quem desmarcou só a equipe vê; resultados completos em Gestão → Lives. Banco:
  `live_rsvps` + `live_rsvp_list`/`live_rsvp_set` (migration `20261223120000_turmas_e_votacao_lives.sql`).
- Armazenamento sem tabela nova (como os banners): `app-config/lives.json` (privado) + thumbs em `app-banners/lives/`.
- `/lives` redireciona para `/comunidade?canal=lives`. As lives antigas do tipo de conteúdo `live` (D192) não são mais
  mostradas às alunas (havia só uma, despublicada).
- Código: puro `src/lib/lives/rules.ts`; servidor `src/lib/lives/server.ts`; Actions `src/app/(gestao)/gestao/lives/actions.ts`;
  telas `src/components/lives/`.
- Nome: a aluna escolhe na primeira mensagem (“Mudar nome” depois). Sem foto por enquanto (iniciais).
- Apagar: a autora apaga a sua. Ocultar de outra pessoa: admin e moderação (fica em `admin_audit_log`). Nada é apagado
  do banco (`hidden_at`).
- Bloqueios: até 1.000 caracteres, 8 mensagens por minuto, senha/código/CPF/cartão recusados.
- Início e Central de ajuda mostram “Avisos da turma …” com o último aviso, levando à aba certa.
- Código: puro `src/lib/comunidade/rules.ts`; servidor `src/lib/comunidade/server.ts` (sessão da própria pessoa, nunca
  service role); Actions `src/app/(app)/comunidade/actions.ts`; tela `src/components/comunidade-real/`.
- Demo local continua com a tela de exemplo antiga (`src/components/comunidade/`).

## Ativação (operador)

1. Supabase → SQL Editor → colar `supabase/migrations/20261222120000_comunidade_e_turmas.sql` → Run.
2. Conferir (somente leitura): `supabase/checks/comunidade_estado_somente_leitura.sql`.
3. Abrir Gestão → Comunidade: deve dizer “Comunidade ativa para as alunas”.

Sem a migration, a Tribo aparece como “Em breve” e o card de avisos não aparece.

## Conta manual (Gestão → Alunas, só admin)

Nome, e-mail, turma e “Enviar o convite agora”. O convite é o mesmo e-mail de link mágico do login. Se o envio falhar
(ex.: limite de e-mails do Supabase), o acesso fica liberado e a tela avisa: a aluna pode entrar pela tela de login com
o mesmo e-mail. Repetir o mesmo e-mail atualiza nome e turma, reativa acesso revogado e reenvia o convite.
