# Notificações push (D206)

Notificações no celular de quem ativou, **mesmo com o app fechado**, enviadas pela Gestão (só admin).

## Onde funciona

| Aparelho | Condição |
|---|---|
| Android (Chrome, Edge, Samsung) | Permitir as notificações. |
| iPhone / iPad (iOS 16.4+) | **Só com o app instalado** na Tela de Início e aberto pelo ícone. |
| Computador (Chrome, Edge, Firefox, Safari) | Permitir; chega com o navegador aberto em segundo plano. |

A entrega depende do sistema do aparelho (modo foco, economia de bateria e notificações desligadas bloqueiam).

## Para a aluna

- **Convite (uma vez por conta):** ao entrar no app aparece o pop-up com o botão único “Aceitar notificações”. Recusar =
  o X pequeno no canto superior esquerdo (ou Esc). A resposta fica no banco (`push_prompts`) e o convite não volta.
  Não aparece no primeiro acesso (`/jornada`, `/onboarding`, `/primeiro-acesso`), junto com a oferta do SCALE, em
  aparelho que não recebe (iPhone sem instalar) nem quando a permissão do aparelho já foi decidida.
- **Perfil → Conta → Notificações:** liga e desliga **neste aparelho**. Mostra quando está bloqueado no aparelho e,
  no iPhone sem instalar, o passo a passo de “Adicionar à Tela de Início”.

## Para a equipe (Gestão → Notificações, só admin)

- Título (até 65) e mensagem (até 240).
- Ao tocar: só abrir o app (Início), uma aba da lista (`PUSH_APP_TARGETS`), um caminho do app (`/aulas/...`) ou um
  link externo `https://`. O service worker confere o destino de novo; inválido → Início.
- Público: Todas · Turma MVF (inclui contas sem turma, sem SCALE) · Turma MVF SCALE · Só a equipe. A equipe recebe
  todos os públicos. “Enviar teste para mim” vai só para os aparelhos de quem envia.
- Envio real pede confirmação com o número de aparelhos. Histórico dos últimos 30 envios; cada disparo vai para
  `admin_audit_log` (`push.send`). Aparelhos que não existem mais (404/410) são apagados no fim do envio.

## Como funciona

- Inscrição do aparelho: `PushManager.subscribe` com a chave pública VAPID → Server Action → `push_subscribe`
  (sessão da pessoa; até 10 aparelhos por conta). Desligar: `push_unsubscribe`.
- Disparo: Action do admin → `push_admin_campaign_start` (banco confere o papel, grava, audita e devolve os aparelhos
  ao SERVIDOR) → `web-push` envia (20 em paralelo, validade de 24 h) → `push_admin_campaign_finish`.
- Service worker (`src/lib/app-update/sw-script.ts`): eventos `push` (ícone `/pwa/mvf-icon-192.png`, selo
  `/pwa/mvf-badge-96.png`) e `notificationclick` (reaproveita a janela do app ou abre uma nova).
- Nada é guardado no aparelho pelo app (a inscrição é do próprio navegador).

## Ativar em produção (operador)

1. Aplicar `supabase/migrations/20261224120000_notificacoes_push.sql` no SQL Editor.
2. Gerar o par de chaves VAPID uma vez (`npx web-push generate-vapid-keys`) e colar na Vercel (Production):
   `MVF_PUSH_PUBLIC_KEY` e `MVF_PUSH_PRIVATE_KEY` (a privada é segredo; nunca `NEXT_PUBLIC_`). Opcional:
   `MVF_PUSH_SUBJECT` (https ou mailto de contato; padrão = `APP_BASE_URL`). Trocar as chaves depois invalida todas
   as inscrições (cada pessoa precisa ativar de novo).
3. Redeploy. Testar: celular com o app instalado → Perfil → ligar Notificações → Gestão → “Enviar teste para mim”.

Sem as chaves ou sem a migration: nenhum convite, Perfil mostra “Em breve” e a Gestão avisa o que falta.
