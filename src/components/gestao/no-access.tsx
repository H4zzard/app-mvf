import { ShieldAlert } from "lucide-react";
import { GestaoHeader } from "./gestao-header";

/** Área que o papel real não permite (a mesma regra é conferida no banco). */
export function NoAccess({ title }: { title: string }) {
  return (
    <div>
      <GestaoHeader title={title} description="Esta área não está liberada para o seu papel." />
      <p className="flex items-start gap-2 rounded-xl border border-line bg-surface p-4 text-sm text-muted">
        <ShieldAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-accent" />
        Peça a um administrador se você precisa deste acesso. Papéis são atribuídos só pela linha de comando auditada (npm run admin:role).
      </p>
    </div>
  );
}
