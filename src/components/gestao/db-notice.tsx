import { DatabaseZap } from "lucide-react";

/** Aviso honesto quando o banco ainda não tem as funções da Gestão de conteúdo (migration pendente). */
export function DbPendingNotice({
  what,
  migration = "20261218120000_gestao_conteudo.sql",
  until = "Até lá nada é gravado aqui e as alunas continuam vendo o conteúdo do repositório.",
}: {
  what: string;
  migration?: string;
  until?: string;
}) {
  return (
    <p role="status" className="flex items-start gap-2 rounded-xl border border-warning/40 bg-warning-soft p-4 text-sm text-fg">
      <DatabaseZap aria-hidden className="mt-0.5 size-4 shrink-0 text-warning" />
      <span>
        <strong className="font-semibold">{what} ainda não está disponível no banco.</strong> Falta aplicar a migration{" "}
        <code>{migration}</code> no projeto Supabase de produção. {until}
      </span>
    </p>
  );
}
