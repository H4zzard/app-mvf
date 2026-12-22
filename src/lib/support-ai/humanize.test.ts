/** Nina sem “não está na minha base” (pedido da equipe, 22/12/2026): resposta acolhedora + botão da equipe. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { humanizeUnknown } from "./engine.ts";
import { replyPointsToTeam } from "./escalation.ts";
import { UNKNOWN_REPLY, UNKNOWN_REPLY_NO_CHANNEL } from "./persona.ts";
import { SYSTEM_PROMPT } from "./system-prompt.ts";

test("frase robótica vira o texto aprovado e aponta “Falar com a equipe” (o botão aparece)", () => {
  for (const robotic of [
    "Essa informação também não está na minha base, viu?",
    "Hmm, isso não consta na base oficial.",
    "Não encontrei isso na base de conhecimento.",
    "Não tenho esse dado nos meus documentos.",
  ]) {
    const out = humanizeUnknown(`Oi! ${robotic} Posso te ajudar com outra coisa?`, true);
    assert.ok(out.includes(UNKNOWN_REPLY), robotic);
    assert.doesNotMatch(out, /base|documentos/i, robotic);
    assert.ok(out.startsWith("Oi!") && out.endsWith("Posso te ajudar com outra coisa?"), "o resto fica intacto");
    assert.ok(replyPointsToTeam(out), "mostra o botão da equipe");
  }
});

test("sem canal oficial não promete contato; frases normais não mudam (inclusive “base” de maquiagem)", () => {
  const out = humanizeUnknown("Isso não está na minha base.", false);
  assert.equal(out, UNKNOWN_REPLY_NO_CHANNEL);
  assert.ok(!replyPointsToTeam(out));
  for (const normal of [
    "Aplique o primer antes da base para fixar melhor.",
    "A minha base de maquiagem preferida é a líquida.",
    "Vá em Perfil e toque em Editar.",
  ])
    assert.equal(humanizeUnknown(normal, true), normal);
});

test("troca só uma vez e não repete a dica do botão", () => {
  const out = humanizeUnknown('Não está na minha base. Também não consta na base oficial. Toque em "Falar com a equipe" aqui no chat.', true);
  assert.equal(out.split(UNKNOWN_REPLY).length, 2);
  assert.equal(out.split("Falar com a equipe").length, 2);
});

test("prompt orienta o texto acolhedor e proíbe falar em “base”", () => {
  assert.match(SYSTEM_PROMPT, /Essa informação eu não tenho por aqui no momento\. Mas não se preocupe!/);
  assert.match(SYSTEM_PROMPT, /Nunca fale em "base", "minha base"/);
  assert.doesNotMatch(SYSTEM_PROMPT, /ainda precisa ser confirmada pela equipe/);
});
