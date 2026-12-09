/**
 * Primeiro acesso (Etapa 01 do roadmap MVF SCALE): vídeos e aviso de uso de dados.
 * Módulo puro (sem imports) — lido pelos testes e pela interface.
 *
 * VÍDEOS: a equipe ainda vai fornecer a mídia. Sem vídeo cadastrado, a tela diz isso; a
 * simulação de “vídeo assistido” existe SÓ no desenvolvimento (o servidor decide).
 * Para cadastrar: `docs/MVF_SCALE_IMPLEMENTACAO.md` › “Como cadastrar os vídeos”.
 */

export type FirstAccessVideoId = "boas_vindas" | "tribo";

/**
 * Regra para liberar o “Continuar”. O PDF NÃO define percentual mínimo, então não há regra
 * de 80/90/100%. Opções para a equipe validar:
 * - "livre": pode continuar a qualquer momento (padrão provisório);
 * - "ate_o_fim": só depois que o vídeo termina.
 */
export type VideoCompletionRule = "livre" | "ate_o_fim";

/**
 * Origem do vídeo do primeiro acesso.
 * - `local`: arquivo estático em `public/primeiro-acesso/` (só para vídeos PÚBLICOS, ex.: boas-vindas aberta);
 * - `privado` (Etapa 06): objeto num bucket PRIVADO do Supabase Storage; o servidor gera uma URL assinada
 *   de curta duração só para quem passou pelo portão. Nada de URL externa nem arquivo pago em `public/`.
 */
export type FirstAccessVideoSource =
  | {
      provider: "local";
      src: string;
      /** Imagem de capa (recomendado; evita baixar o vídeo antes do play). */
      poster?: string;
      /** Legendas WebVTT em `public/primeiro-acesso/` (recomendado para acessibilidade). */
      captions?: string;
    }
  | {
      provider: "privado";
      bucket: string;
      /** Caminho do objeto no bucket (sem barra inicial, sem `..`). */
      key: string;
      poster?: string;
      captions?: string;
    };

/** O que a TELA recebe (já resolvido no servidor). */
export interface ResolvedVideoSource {
  src: string;
  poster?: string;
  captions?: string;
}

/** Validade da URL assinada do vídeo do primeiro acesso (segundos). */
export const FIRST_ACCESS_SIGNED_TTL_SEC = 60 * 60;

export const isSafeStorageKey = (key: string) => /^[a-z0-9][a-z0-9/_.-]{0,200}$/i.test(key) && !key.includes("..") && !key.startsWith("/");
export const isSafeLocalSrc = (src: string) => /^\/primeiro-acesso\/[a-z0-9_.-]+\.(mp4|webm)$/i.test(src);

export interface FirstAccessVideo {
  id: FirstAccessVideoId;
  /** Título curto da tela. */
  title: string;
  /** Texto de apoio curto (sem inventar fala da expert). */
  subtitle: string;
  source: FirstAccessVideoSource | null;
  completion: VideoCompletionRule;
}

export const FIRST_ACCESS_VIDEOS: readonly FirstAccessVideo[] = [
  {
    id: "boas_vindas",
    title: "Boas-vindas",
    subtitle: "Assista antes de começar.",
    source: null,
    completion: "livre",
  },
  {
    id: "tribo",
    title: "A Tribo",
    subtitle: "Conheça a Tribo antes de montar o seu plano.",
    source: null,
    completion: "livre",
  },
];

/** A regra de conclusão dos vídeos ainda precisa ser validada pela equipe. */
export const VIDEO_COMPLETION_RULE_STATUS = "a_validar" as const;

/** Texto da tela de transição (PDF p. 1). */
export const PLAN_INTRO = {
  title: "Agora vamos montar o seu plano",
  text: "São perguntas rápidas, em cinco partes. Com as suas respostas, o app monta um plano de ação para o momento em que você está hoje.",
} as const;

/** Texto da transição de estruturação da conta (PDF p. 2, literal). */
export const ACCOUNT_SETUP_INTRO = {
  title: "Agora vamos estruturar sua conta do jeito certo.",
  text: "Se você ainda não tem conta, anote para já colocar em prática. Se já tem, confira se está tudo certo. Essas informações também ficam salvas no seu plano.",
} as const;

/**
 * Aviso de uso de dados (PDF p. 4: “Aceite uso de dados antes de entrar no app (LGPD)”).
 * PROPOSTA aguardando aprovação do operador (A6). Não é documento jurídico; a política completa
 * fica em /privacidade. Com `status` diferente de "aprovado", o modo `lancamento` não liga.
 */
export const PRIVACY_NOTICE = {
  // PROPOSTA v3 (09/12/2026, D175: canal de atendimento confirmado) para aprovação do operador. v2 = D172. Só descreve o que o app faz hoje,
  // com a matriz de acesso ATUAL (`TEAM_ACCESS` em src/config/legal.ts, conferida por teste).
  // Nada de prazo, base legal, exclusão ou encarregado ainda não definidos. O canal é o da política
  // (`COMPANY.privacyChannel`, igual ao atendimento; teste em legal.test.ts). Mudar o texto = nova `version` (a ciência anterior deixa de valer).
  version: "proposta-2026-12-09-v3",
  status: "aguardando_aprovacao" as "aguardando_aprovacao" | "aprovado",
  title: "Como usamos as suas respostas",
  paragraphs: [
    "Vamos fazer algumas perguntas sobre você e o seu momento no TikTok: nome, se mora no Brasil, como está a sua conta, seguidores, faixa de comissão, rotina, produtos e metas. Também perguntamos WhatsApp, ocupação, faixa de renda pessoal e objetivo. O nome, o @ e a bio que você escolher para o perfil também ficam guardados.",
    "As respostas servem para montar o seu plano de ação e mostrar o seu próximo passo. WhatsApp, ocupação, renda pessoal e objetivo não mudam o plano: servem só para a equipe MVF acompanhar você.",
    "As respostas, o seu plano, o seu progresso e as anotações que você fizer no plano ficam guardados na sua conta, e não só neste aparelho. Assim você continua de onde parou em qualquer aparelho.",
    "Só pessoas autorizadas da equipe MVF consultam esses dados, e cada consulta pelo painel da equipe fica registrada. Administração, suporte e especialistas veem as respostas do plano, inclusive a faixa de comissão. WhatsApp, ocupação, renda pessoal e objetivo ficam restritos à administração.",
    "A Nina, assistente de suporte, não recebe as suas respostas: ela só sabe em que fase do plano você está.",
    "Você pode corrigir as suas respostas a qualquer momento em “Editar respostas”, no seu plano. Para pedir informações sobre os seus dados ou outra correção, fale com o atendimento MVF pelo WhatsApp +55 (48) 99813-8056, o mesmo contato informado na política de privacidade.",
  ],
  checkboxLabel: "Li e concordo com o uso das minhas respostas",
  policyHref: "/privacidade",
} as const;

export function firstAccessVideo(id: FirstAccessVideoId): FirstAccessVideo {
  const v = FIRST_ACCESS_VIDEOS.find((x) => x.id === id);
  if (!v) throw new Error(`Vídeo desconhecido: ${id}`);
  return v;
}

/** Validação do cadastro dos vídeos (roda no `npm test`). */
export function checkFirstAccessVideos(videos: readonly FirstAccessVideo[] = FIRST_ACCESS_VIDEOS): string[] {
  const errors: string[] = [];
  const local = (p: string | undefined, ext: RegExp) => p === undefined || (/^\/primeiro-acesso\/[a-z0-9-]+\.[a-z0-9]+$/.test(p) && ext.test(p));
  for (const v of videos) {
    if (!v.title.trim() || v.title.length > 40) errors.push(`${v.id}: título vazio ou longo`);
    if (!v.source) continue;
    if (v.source.provider === "local" && !local(v.source.src, /\.(mp4|webm)$/)) errors.push(`${v.id}: vídeo deve ser .mp4/.webm em /primeiro-acesso/`);
    if (v.source.provider === "privado") {
      if (!/^[a-z0-9][a-z0-9-]{2,62}$/.test(v.source.bucket)) errors.push(`${v.id}: bucket inválido`);
      if (!isSafeStorageKey(v.source.key) || !/\.(mp4|webm)$/i.test(v.source.key)) errors.push(`${v.id}: caminho do vídeo no bucket inválido`);
    }
    if (!local(v.source.poster, /\.(webp|jpg|jpeg|png)$/)) errors.push(`${v.id}: capa inválida`);
    if (!local(v.source.captions, /\.vtt$/)) errors.push(`${v.id}: legenda deve ser .vtt`);
  }
  if (new Set(videos.map((v) => v.id)).size !== videos.length) errors.push("vídeo repetido");
  return errors;
}
