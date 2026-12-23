/**
 * Boas-vindas obrigatórias (3 vídeos) e apresentação na tribo (spec §5; `renderWelcome`,
 * `player`, `composer`, `introText` do protótipo). Textos literais. Puro.
 *
 * Diferenças do protótipo, exigidas pela própria spec: o “vídeo assistido” vem do término REAL do
 * vídeo (no protótipo era um timer de 3 s) e a apresentação só é publicada num canal definido
 * (§5 “Para o dev”, §13). Sem canal, nada é publicado nem anunciado como publicado.
 */

export type VideoSlot = "V1" | "V2" | "V3";
export const SLOTS: readonly VideoSlot[] = ["V1", "V2", "V3"];

/** [título do vídeo, legenda] — `VIDS` do protótipo. */
export const VIDS: readonly (readonly [string, string])[] = [
  ["Como funciona o seu app", "Vídeo de boas-vindas"],
  ["Tribo das senhoras", "Conheça a sua comunidade"],
  ["Como se tornar uma senhora", "Sua decisão"],
];

export const WELCOME = {
  videoEyebrow: (i: number) => `Vídeo ${i + 1} de 3`,
  tap: "Toque para assistir",
  seen: "Assistido ✓",
  wait: "Assista para continuar",
  next: "Próximo vídeo",
  toPresentation: "Me apresentar na tribo",
  presEyebrow: "Último passo",
  presTitle: "Se apresente para as senhoras 💗",
  presLead: "É assim que começam as amizades aqui dentro.",
  exampleLabel: "Exemplo",
  example:
    "Oi, senhoras! 🩷 Sou a Carla, de Recife, mãe de duas e trabalho como CLT. Entrei porque quero uma renda a mais e mais tempo com as minhas filhas. Alguma mãe por aqui pra gente se ajudar?",
  composerLabel: "Agora é a sua vez. Troque o que está entre [colchetes]",
  publish: "Publicar no canal da comunidade",
  publishedToast: "Apresentação publicada 🎉",
  publishedNote: "Publicado no canal de apresentações 🎉 Volte depois para responder as senhoras.",
  publishedNow: "agora",
  finalButton: "Ver meu plano",
} as const;

/** Título de cada tela de vídeo (com o nome na primeira). */
export function videoTitle(i: number, nome: string): string {
  if (i === 0) return (nome ? nome + ", antes" : "Antes") + " de começar, assista";
  return i === 1 ? "Você não está sozinha" : "Agora é decisão";
}

/** Texto-modelo da apresentação (`introText`). */
export function introText(nome: string, objetivo: string): string {
  const sonho = objetivo.trim();
  return `Oi, senhoras! 🩷\nMeu nome é ${nome || "[seu nome]"} e sou de [sua cidade].\nHoje eu [o que você faz da vida].\nEntrei porque quero ${sonho || "[seu sonho]"}.\nQuem aqui também [algo seu para puxar conversa]?`;
}

/** “Publicar” só sem nenhum [colchete] e com mais de 20 caracteres. */
export const presentationReady = (txt: string) => !txt.includes("[") && txt.trim().length > 20;
export const PRESENTATION_MAX = 1000;

export interface VideoState {
  /** Hora do SERVIDOR em que o vídeo foi entregue para tocar (prova mínima de reprodução). */
  startedAt?: string;
  /** Hora do servidor em que o término foi aceito. */
  watchedAt?: string;
  /**
   * D196: vídeo PULADO no modo de teste (conta autorizada pela equipe). Nunca vira “assistido”: fica à parte
   * e só vale enquanto o modo de teste da conta estiver ligado.
   */
  testSkippedAt?: string;
}
export type VideosState = Partial<Record<VideoSlot, VideoState>>;

/**
 * O vídeo da tela já foi vencido? Assistido de verdade; ou, SÓ com o modo de teste ligado (D196), pulado no teste.
 * Desligado o modo de teste, o pulo deixa de valer e o vídeo volta a ser obrigatório.
 */
export const slotPassed = (v: VideoState | undefined, test = false) => !!v?.watchedAt || (test && !!v?.testSkippedAt);

/** Tela inicial das boas-vindas ao retomar: primeiro vídeo ainda não vencido (3 = apresentação). */
export function firstWelcomeStep(videos: VideosState, test = false): number {
  const i = SLOTS.findIndex((s) => !slotPassed(videos[s], test));
  return i === -1 ? 3 : i;
}

/** Pode avançar a partir da tela `i`? Com o vídeo assistido de verdade (ou pulado no modo de teste). */
export const canAdvanceFrom = (i: number, videos: VideosState, test = false) => i < 3 && slotPassed(videos[SLOTS[i]], test);

/** Atalhos liberados para todas (D208, `DANI_SKIP_FOR_ALL`): mesmo registro do pulo, sem falar em teste. */
export const SKIP_LABELS = {
  skipVideo: "Pular vídeo",
  skipPresentation: "Pular apresentação",
  skippedVideo: "Vídeo pulado. Você pode assistir quando quiser.",
  skippedPresentation: "Apresentação pulada: nada foi publicado.",
} as const;

/** Textos dos atalhos do modo de teste (D196). Nunca aparecem sem a autorização da conta. */
export const TEST_MODE = {
  skipVideo: "Pular vídeo — modo de teste",
  skipPresentation: "Continuar — modo de teste",
  skippedVideo: "Pulado no modo de teste (não conta como assistido)",
  skippedPresentation: "Apresentação não publicada: etapa ignorada no modo de teste.",
  banner: "Modo de teste ativo nesta conta. Use só respostas fictícias: nada aqui é publicado na comunidade.",
} as const;

/**
 * Término aceito pelo servidor? Exige que o servidor tenha entregue o vídeo e que tenha passado ao
 * menos metade da duração (cobre velocidade 2×). Sem duração conhecida, recusa (falha fechado).
 */
export function endAccepted(startedAt: string | undefined, nowIso: string, durationSec: number | null): boolean {
  if (!startedAt || !durationSec || durationSec <= 0) return false;
  const elapsed = (Date.parse(nowIso) - Date.parse(startedAt)) / 1000;
  return Number.isFinite(elapsed) && elapsed >= durationSec * 0.5;
}
