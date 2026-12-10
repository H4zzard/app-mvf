import type { GestaoError } from "@/lib/admin/gestao-server";

const TEXT: Record<GestaoError, string> = {
  indisponivel: "Esta tela só existe na operação real.",
  sem_permissao: "O seu papel não permite ver esta informação.",
  nao_encontrado: "Não encontramos este registro.",
  falha: "Não conseguimos carregar agora. Tente de novo em instantes.",
  banco_desatualizado: "A lista completa de contas depende de uma atualização do banco (migration 20261211120000) que ainda não foi aplicada.",
};

export function GestaoErrorNote({ error }: { error: GestaoError }) {
  return (
    <p role="alert" className="rounded-xl border border-line-strong bg-surface px-4 py-3 text-sm text-fg">
      {TEXT[error]}
    </p>
  );
}
