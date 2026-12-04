/** Estado de sincronização com o banco, mostrado ao usuário. */
export type SyncState =
  | { kind: "carregando" }
  | { kind: "salvo" }
  | { kind: "salvando" }
  | { kind: "local"; reason: string } // sem banco nesta visualização: nada é salvo
  | { kind: "erro"; message: string };

export const SYNC_LABEL: Record<SyncState["kind"], string> = {
  carregando: "Carregando seus dados…",
  salvo: "Tudo salvo",
  salvando: "Salvando…",
  local: "Não está salvando",
  erro: "Erro ao salvar",
};

export const NO_DB_REASON =
  "Abra a plataforma pelo claude.ai, conectada à sua conta, para que as alterações fiquem salvas.";
