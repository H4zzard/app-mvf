# MVF SCALE — Autenticação, permissões e segurança (Etapa 06, Marco 06.3)

Estado: auditoria e correções **locais**, testadas. Nada remoto foi consultado ou alterado.

## 1. Fluxo de autenticação (sem autenticação paralela)

1. A aluna compra na Kiwify → webhook assinado (HMAC-SHA1 em tempo constante, rotação de token) → evento
   deduplicado (`webhook_events`) → APROVAÇÃO confirmada na API da Kiwify → `purchase_entitlements` ativo, só para
   IDs de produto permitidos (`KIWIFY_ALLOWED_PRODUCT_IDS`). Reembolso/chargeback assinados revogam na hora.
2. Ela entra com o **e-mail da compra** (Supabase Auth). A conta é ligada à compra só pela busca de e-mail feita
   pelo servidor (`admin_find_user_id_by_email`, service_role; e-mail normalizado em minúsculas).
3. Cada requisição: Proxy renova a sessão e pré-filtra rotas privadas → layout/Actions chamam `getViewer()`
   (`getClaims` + `my_access` no banco) → falha fecha.
4. MVF SCALE: além disso, o portão `decideScaleGate` (ver `docs/SCALE_PERSISTENCIA.md`).

**MVF × MVF SCALE × papéis.** Hoje todo produto permitido dá o MESMO acesso (`has_active_access`); o MVF SCALE é a
jornada nova dentro do app, ligada por ambiente + grupo controlado, não um produto separado. Se o SCALE virar
produto próprio, será preciso mapear `product_id → direito` (decisão pendente; não implementado). O **nível
“Escala” do B27 é etapa da jornada**, não produto, não papel e não permissão (há teste).

## 2. Matriz de permissões (proposta para aprovação)

| Permissão | admin | expert | support | moderator | aluna |
|---|:-:|:-:|:-:|:-:|:-:|
| `admin:access` (entrar em /admin) | ✔ | ✔ | ✔ | ✔ | — |
| `integration:read` (saúde Kiwify) | ✔ | — | ✔ | — | — |
| `community:moderate` | ✔ | — | — | ✔ | — |
| `support:assign` / `support:history` (Nina, TXT auditado) | ✔ | — | ✔ | — | — |
| `content:edit` / `content:review` | ✔ | ✔ | — | — | — |
| `content:publish` | ✔ | — | — | — | — |
| **`students:read`** (jornada SCALE: respostas do plano, progresso, histórico) — NOVO | ✔ | ✔ | ✔ | — | — |
| **`students:sensitive`** (perguntas 3–6: WhatsApp, ocupação, renda, objetivo) — NOVO | ✔ | — | — | — | — |

- Fonte única no app: `src/lib/auth/permissions.ts`. O banco confere os MESMOS papéis em `scale_admin_list` /
  `scale_admin_detail` (teste `SCALE: a matriz do app é a mesma que o banco confere`).
- Papéis só por CLI (`npm run admin:role`), auditado. A aluna não altera `user_roles`, `purchase_entitlements`,
  `scale_rollout` nem `admin_audit_log` (teste `seguranca.test.ts`).
- Comissão: a interface da aluna não mostra comissão (D156); a resposta da pergunta 9 (faixa de comissão) é dado do
  plano visível em `students:read`. Se a equipe quiser tratá-la como sensível, mover para `students:sensitive`.

## 3. Rotas, Actions e APIs (auditoria)

| Superfície | Verificação no servidor | Resultado |
|---|---|---|
| Proxy | `isPrivatePath` | **Corrigido:** `/primeiro-acesso` não estava na lista. Teste novo: toda pasta de `src/app/(app)` precisa ser privada. `/meu-plano/scale` coberto por `/meu-plano`. |
| `/primeiro-acesso`, `/meu-plano/scale` | `firstAccessGate` → `getScaleContext` (portão) | 404 fora do portão; layout exige sessão + matrícula |
| `/inicio`, menu | modo entregue pelo layout (`scaleShellState`) | sem decisão no cliente |
| `/gestao` | Proxy (`denyAdminDemoRequest`) + layout (demo local + `adminDemoAllowed`) | só demo local |
| `/admin` | `getViewer` + `can(admin:access)` | ok |
| `/api/admin/health` | `adminRequestStatus(integration:read)` | ok |
| `/api/admin/suporte/<id>/transcricao` | `exportTranscriptForStaff` (app + banco `support:history`, auditado, `no-store`) | ok; aluna recebe 403 |
| `/api/webhooks/kiwify` | assinatura HMAC; 503 sem armazenamento | ok |
| Actions do plano antigo, Nina, Virais | `authorizeMemberAction` / `getViewer` | ok |
| Actions SCALE (`meu-plano/scale/actions.ts`) | `authorizeScaleAction` (sessão + matrícula + portão), formato validado, hora do servidor | ok (teste estático) |
| Mídia (Vídeos Virais) | `requestViralPlayback` por ID, reautorizado, URL assinada de bucket privado | ok |

## 4. Banco (todas as migrations, `supabase/tests/seguranca.test.ts`)

- Nenhuma função executável por `anon`.
- Toda `SECURITY DEFINER` com `search_path` vazio.
- `SECURITY DEFINER` chamável por `authenticated`: lista revisada e fechada no teste; as de `public` derivam a
  identidade de `auth.uid()` e nunca recebem a usuária por parâmetro. As de `private` são auxiliares de RLS:
  **o schema `private` não pode ser exposto na API do Supabase** (checklist de homologação).
- RLS ligada em todas as tabelas de `public`; nenhuma política para `anon`/`public`; nenhuma política `using (true)`.

## 5. Migrations pendentes (revisão)

| Migration | Situação | Revisão |
|---|---|---|
| `20261127120000_nina_2_complemento.sql` | precisa estar aplicada antes do chat real (CLAUDE.md) | idempotente; só remove ASSINATURAS antigas de função (nenhum dado); testada no PGlite |
| `20261127150000_nina_historico_privado.sql` | PROPOSTA local | fecha leitura por coluna da aluna, TXT só equipe auditado; depende da anterior |
| `20261129120000_plano_so_por_funcao.sql` | PROPOSTA local | tira INSERT/UPDATE diretos do plano antigo; funções viram definer com checagem explícita |
| `20261208120000_scale_persistencia.sql` | PROPOSTA local (esta etapa) | ver `docs/SCALE_PERSISTENCIA.md` §8 |

Ordem sugerida de aplicação (só com autorização, uma por vez): `docs/SCALE_HOMOLOGACAO.md`.

## 6. Aviso de uso de dados (A6 pendente)

- Versionado em `src/config/primeiro-acesso.ts` (`PRIVACY_NOTICE.version`, `status`). A ciência grava a VERSÃO e a
  HORA DO SERVIDOR (`scale_triage.privacy_version`, `privacy_ack_at`); nunca é apagada por um rascunho posterior.
- Versão nova do texto → a ciência anterior não vale (a tela pede de novo) e a geração do plano exige ciência.
- Enquanto `status = "aguardando_aprovacao"`, o modo `lancamento` não liga.
- WhatsApp, ocupação, renda e objetivo: tabela própria, nunca no motor, nunca no navegador de outra pessoa, só
  `students:sensitive` (admin), leitura auditada.
