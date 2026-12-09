/**
 * PostIQ (B22, PDF p. 13): ferramenta indicada pelo método para criar os vídeos do perfil 100% IA.
 * Módulo puro (sem imports) — lido pelos testes e pela interface.
 *
 * O link oficial e o passo a passo AINDA NÃO foram entregues pela equipe. Enquanto `url` for
 * `null`, o app mostra só a referência (sem botão para destino inexistente). Não há integração:
 * o app nunca envia dados para a PostIQ nem publica nada automaticamente.
 *
 * Para ativar: preencher `url` (https) com o endereço oficial aprovado e `approvedBy`/`approvedAt`.
 */
export interface PostIqConfig {
  url: string | null;
  approvedBy: string | null;
  /** AAAA-MM-DD */
  approvedAt: string | null;
}

export const POSTIQ: PostIqConfig = { url: null, approvedBy: null, approvedAt: null };
