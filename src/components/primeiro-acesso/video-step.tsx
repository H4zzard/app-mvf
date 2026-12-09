"use client";

import { useState } from "react";
import { AlertCircle, Loader2, PlayCircle, RotateCcw } from "lucide-react";
import type { FirstAccessVideo, ResolvedVideoSource } from "@/config/primeiro-acesso";
import type { VideoStatus } from "@/lib/triagem/flow";
import { Button } from "@/components/ui/button";

/**
 * Tela de vídeo do primeiro acesso (boas-vindas / Tribo).
 * - Sem autoplay; `preload="metadata"` (não baixa o vídeo inteiro antes do play).
 * - Carregando, erro com “Tentar de novo”, e conclusão conforme a regra configurada.
 * - Sem vídeo cadastrado: diz isso. Simulação SÓ no desenvolvimento (decisão do servidor).
 */
export function VideoStep({
  video,
  source,
  status,
  allowSimulation,
  onStatus,
}: {
  video: FirstAccessVideo;
  /** Já resolvido NO SERVIDOR (arquivo público ou URL assinada de bucket privado). */
  source: ResolvedVideoSource | null;
  status: VideoStatus;
  allowSimulation: boolean;
  onStatus: (s: VideoStatus) => void;
}) {
  const [phase, setPhase] = useState<"loading" | "ready" | "error">("loading");
  const [attempt, setAttempt] = useState(0);
  const src = source;

  return (
    <div className="space-y-4">
      <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-line bg-wine-deep">
        {src ? (
          <>
            <video
              key={attempt}
              controls
              playsInline
              preload="metadata"
              poster={src.poster}
              aria-label={`Vídeo: ${video.title}`}
              className="size-full object-contain"
              onLoadedMetadata={() => setPhase("ready")}
              onError={() => setPhase("error")}
              onEnded={() => onStatus("assistido")}
            >
              <source src={src.src} type={src.src.endsWith(".webm") ? "video/webm" : "video/mp4"} onError={() => setPhase("error")} />
              {src.captions ? <track kind="captions" src={src.captions} srcLang="pt-BR" label="Português" default /> : null}
            </video>
            {phase === "loading" ? (
              <div role="status" className="pointer-events-none absolute inset-0 grid place-items-center text-on-wine">
                <span className="inline-flex items-center gap-2 text-sm">
                  <Loader2 aria-hidden className="size-5 animate-spin motion-reduce:animate-none" />
                  Carregando vídeo…
                </span>
              </div>
            ) : null}
            {phase === "error" ? (
              <div role="alert" className="absolute inset-0 grid place-items-center bg-wine-deep p-4 text-center text-on-wine">
                <div className="space-y-3">
                  <AlertCircle aria-hidden className="mx-auto size-7" />
                  <p className="text-sm">Não foi possível carregar o vídeo. Confira sua conexão.</p>
                  <Button
                    variant="inverse"
                    size="sm"
                    onClick={() => {
                      setPhase("loading");
                      setAttempt((n) => n + 1);
                    }}
                  >
                    <RotateCcw aria-hidden className="size-4" />
                    Tentar de novo
                  </Button>
                </div>
              </div>
            ) : null}
          </>
        ) : (
          <div className="grid size-full place-items-center p-4 text-center text-on-wine">
            <div className="space-y-2">
              <PlayCircle aria-hidden className="mx-auto size-9" strokeWidth={1.5} />
              <p className="text-sm font-medium">Este vídeo estará disponível em breve</p>
              <p className="text-xs opacity-80">Você pode continuar normalmente.</p>
            </div>
          </div>
        )}
      </div>

      {status === "simulado" ? (
        <p className="text-sm text-muted">Vídeo marcado como assistido por simulação (só no desenvolvimento).</p>
      ) : status === "assistido" ? (
        <p className="text-sm text-muted">Vídeo assistido.</p>
      ) : null}

      {!src && allowSimulation && status !== "simulado" ? (
        <div className="rounded-xl border border-dashed border-line-strong p-3">
          <p className="text-xs text-muted">Ambiente de desenvolvimento: a mídia oficial ainda não foi enviada pela equipe.</p>
          <Button variant="secondary" size="sm" className="mt-2" onClick={() => onStatus("simulado")}>
            Simular vídeo assistido (desenvolvimento)
          </Button>
        </div>
      ) : null}
    </div>
  );
}
