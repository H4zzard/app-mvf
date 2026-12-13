import { contentRoles, listContent } from "@/lib/gestao-conteudo/gestao";
import { isSeedable, seedItems } from "@/lib/gestao-conteudo/seed";
import type { ContentKind } from "@/lib/gestao-conteudo/kinds";
import { ContentManager, type Options } from "./content-manager";
import { DbPendingNotice } from "./db-notice";
import { KIND_LABEL } from "@/lib/gestao-conteudo/kinds";

/** Carrega do banco (sessão da equipe) e entrega ao editor. Banco sem a migration → aviso honesto. */
export async function ContentArea({ kind, options, intro }: { kind: ContentKind; options?: Options; intro?: React.ReactNode }) {
  const [rows, roles] = await Promise.all([listContent(kind), contentRoles()]);
  if (!rows.ok) {
    if (rows.error === "banco_desatualizado")
      return (
        <DbPendingNotice
          what={`O cadastro de ${KIND_LABEL[kind].toLowerCase()}`}
          migration={kind === "card" ? "20261218120000_gestao_conteudo.sql e 20261219130000_gestao_conteudo_cards.sql" : undefined}
        />
      );
    if (rows.error === "sem_permissao") return <p className="text-sm text-muted">O seu papel não permite esta área.</p>;
    return <p className="text-sm text-muted">Não foi possível carregar agora. Tente de novo em instantes.</p>;
  }
  const seedable = isSeedable(kind);
  return (
    <ContentManager
      kind={kind}
      rows={rows.value}
      canEdit={roles.canEdit}
      canPublish={roles.canPublish}
      seedable={seedable}
      baseCount={seedable ? seedItems(kind).length : undefined}
      options={options}
      intro={intro}
    />
  );
}
