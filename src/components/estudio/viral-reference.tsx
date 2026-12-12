import type { ViralStudioContext } from "@/lib/virais/studio-seed";

/**
 * Contexto do vídeo viral que abriu a ferramenta (“Modelar vídeo”). Só o que está cadastrado,
 * exibido como REFERÊNCIA: nada vira fala sozinho e nada foi analisado do vídeo.
 */
export function ViralReference({ viral }: { viral: ViralStudioContext }) {
  return (
    <div className="mt-1 space-y-1 text-xs text-muted">
      {viral.productName ? (
        <p>
          Produto do vídeo: <strong className="font-semibold text-fg">{viral.productName}</strong>
          {viral.externalProduct ? " (referência; não está no Marketplace MVF). Descreva só características reais." : "."}
        </p>
      ) : null}
      {viral.caption ? (
        <details>
          <summary className="cursor-pointer font-semibold text-accent">Legenda original (referência)</summary>
          <p className="mt-1 whitespace-pre-line">{viral.caption}</p>
        </details>
      ) : null}
      {viral.script ? (
        <details>
          <summary className="cursor-pointer font-semibold text-accent">
            {viral.script.kind === "transcricao" ? "Transcrição autorizada (referência)" : "Roteiro validado (referência)"}
          </summary>
          <p className="mt-1 whitespace-pre-line">{viral.script.text}</p>
        </details>
      ) : null}
      <p>Use como inspiração e escreva a sua própria fala. O app não analisa o vídeo.</p>
    </div>
  );
}
