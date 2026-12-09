"use client";

import { useEffect } from "react";
import { TriangleAlert } from "lucide-react";
import { recoverFromFileError } from "@/lib/app-update/client";
import { EmptyState } from "@/components/ui/empty-state";
import { Button, ButtonLink } from "@/components/ui/button";

/** Estado de erro das telas internas. */
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  // Arquivo de outra versão do app (ChunkLoadError): recarrega no máximo uma vez a cada 5 min (D179).
  useEffect(() => {
    recoverFromFileError(error);
  }, [error]);
  return (
    <div role="alert" className="mx-auto max-w-xl py-10">
      <EmptyState
        icon={TriangleAlert}
        title="Algo não saiu como esperado"
        description="Não foi possível carregar esta tela. Tente novamente; se continuar, volte ao Início."
        action={
          <div className="flex flex-wrap justify-center gap-3">
            <Button onClick={() => retry()}>Tentar novamente</Button>
            <ButtonLink href="/inicio" variant="secondary">
              Ir para o Início
            </ButtonLink>
          </div>
        }
      />
    </div>
  );
}
