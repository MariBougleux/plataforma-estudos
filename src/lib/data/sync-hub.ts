/**
 * Junta o estado de salvamento de todas as partes da plataforma num só
 * indicador (barra superior e aviso de "nada está sendo salvo").
 */
import { useSyncExternalStore } from "react";
import { NO_DB_REASON, type SyncState } from "./sync-status";

const states = new Map<string, SyncState>();
const listeners = new Set<() => void>();
let combined: SyncState = { kind: "carregando" };

const PRIORITY: SyncState["kind"][] = ["erro", "local", "salvando", "carregando", "salvo"];

function recompute() {
  let best: SyncState = { kind: "salvo" };
  for (const s of states.values()) if (PRIORITY.indexOf(s.kind) < PRIORITY.indexOf(best.kind)) best = s;
  if (states.size === 0) best = { kind: "carregando" };
  if (best.kind === "local") best = { kind: "local", reason: NO_DB_REASON };
  combined = best;
  listeners.forEach((l) => l());
}

export function reportSync(key: string, state: SyncState) {
  const prev = states.get(key);
  if (prev && JSON.stringify(prev) === JSON.stringify(state)) return;
  states.set(key, state);
  recompute();
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useSyncStatus(): SyncState {
  return useSyncExternalStore(subscribe, () => combined);
}
