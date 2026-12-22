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

## Comunidade (Perfil → Tribo, `/comunidade`)

| Aba | Quem vê | Quem escreve |
|---|---|---|
| Chat geral | todas com acesso ativo + equipe | todas |
| Avisos MVF | turma MVF + equipe | admin, especialista |
| Avisos SCALE | turma MVF SCALE + equipe | admin, especialista |

- Tag **SCALE** ao lado do nome de quem é da turma SCALE; **Equipe MVF** para a equipe (papel no banco).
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

Sem a migration, a Comunidade aparece como “Em breve” e o card de avisos não aparece.

## Conta manual (Gestão → Alunas, só admin)

Nome, e-mail, turma e “Enviar o convite agora”. O convite é o mesmo e-mail de link mágico do login. Se o envio falhar
(ex.: limite de e-mails do Supabase), o acesso fica liberado e a tela avisa: a aluna pode entrar pela tela de login com
o mesmo e-mail. Repetir o mesmo e-mail atualiza nome e turma, reativa acesso revogado e reenvia o convite.
