"use server";
/**
 * Estúdio IA → Roteiro com IA (D191). Toda chamada reautoriza NO SERVIDOR:
 * - demo local (só existe em desenvolvimento) ou conta real com acesso ativo e o Estúdio liberado
 *   (mesma regra do portão da página: `studioAccess`, D193);
 * - consumo reservado no BANCO antes de chamar a IA (por aluna, global, duplicado; D193);
 * - o briefing é validado de novo; o vídeo viral é recarregado pelo ID do catálogo (nada do navegador);
 * - a chave e o provedor nunca saem do servidor; a resposta devolve só os roteiros (sem dado técnico).
 */
import { studioAccess } from "@/lib/studio-ai/access";
import { validateRecordingBrief } from "@/lib/studio/recording-scripts";
import type { RecordingScript } from "@/lib/studio/contracts";
import { parseScriptInput, type ViralAiReference } from "@/lib/studio-ai/prompt";
import { generateStudioScripts } from "@/lib/studio-ai/server";
import { viralCardsFor } from "@/lib/virais/server";
import { effectivePresetsForViewer } from "@/lib/gestao-conteudo/published";

export type ScriptAiResponse = { ok: true; scripts: RecordingScript[]; warnings: string[] } | { ok: false; message: string };

const MESSAGES: Record<string, string> = {
  sem_acesso: "O Estúdio IA não está liberado para a sua conta.",
  entrada: "Confira os campos do produto e tente de novo.",
  desligado: "A geração por IA não está disponível agora. Tente mais tarde.",
  ocupado: "Já estamos gerando um roteiro para você. Espere terminar.",
  limite_minuto: "Muitos pedidos seguidos. Espere um minuto e tente de novo.",
  limite_dia: "Você chegou ao limite de gerações de hoje. Amanhã libera de novo.",
  sobrecarga: "O Estúdio está com muitos pedidos agora. Tente de novo em instantes.",
  duplicado: "Esse pedido já foi enviado. Espere o resultado ou peça de novo.",
  limite_global: "A geração por IA atingiu o limite de hoje para todas as alunas. Amanhã libera de novo; enquanto isso, a geração sem IA continua disponível.",
  pausa_provedor: "A IA está temporariamente indisponível. Tente de novo em alguns minutos.",
  timeout: "A IA demorou demais para responder. Seus roteiros anteriores continuam aqui: tente de novo.",
  indisponivel: "A IA não respondeu agora. Seus roteiros anteriores continuam aqui: tente de novo.",
  incompleta: "A IA devolveu um texto fora das regras (ou incompleto) e ele foi descartado. Tente de novo.",
};
const fail = (code: string): ScriptAiResponse => ({ ok: false, message: MESSAGES[code] ?? MESSAGES.indisponivel });

export async function generateScriptsWithAi(raw: unknown): Promise<ScriptAiResponse> {
  const access = await studioAccess();
  if (!access) return fail("sem_acesso");

  // Presets PUBLICADOS (base + Gestão, D192): só eles alimentam a IA. Texto da aluna nunca vira instrução.
  const presets = await effectivePresetsForViewer();
  const input = parseScriptInput(raw, presets.map((p) => p.id));
  if (!input || Object.keys(validateRecordingBrief(input.brief)).length > 0) return fail("entrada");

  let viral: ViralAiReference | null = null;
  if (input.viralId) {
    const card = (await viralCardsFor(access.kind)).find((c) => c.id === input.viralId);
    if (card) viral = { title: card.title, caption: card.caption, script: card.script, productName: card.product?.name ?? null };
  }

  const result = await generateStudioScripts(
    access,
    input.mode === "dez" ? { mode: "dez", brief: input.brief, viral, presets } : { mode: "variacao", brief: input.brief, viral, angle: input.angle, avoid: input.avoid, presets },
    input.requestId,
  );
  return result.ok ? { ok: true, scripts: result.scripts, warnings: result.warnings } : fail(result.code);
}
