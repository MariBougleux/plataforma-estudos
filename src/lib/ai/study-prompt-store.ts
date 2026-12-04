/**
 * Versões do prompt de estudo, salvas no espaço privado da pessoa:
 *   data/users/<id>/prompt            → { activeVersion }
 *   data/users/<id>/prompt/versoes/vN → { version, content, createdAt, note }
 *
 * As versões 1 e 2 vêm com a plataforma (ficam no código, não no banco).
 * Cada "Salvar" cria uma nova versão; nenhuma versão é apagada.
 */
import { useSyncExternalStore } from "react";
import { dbErrorMessage, userDocPath, userSpace, type DocRef, type CollectionRef } from "@/platform/claude";
import { NO_DB_REASON, type SyncState } from "@/lib/data/sync-status";
import { reportSync } from "@/lib/data/sync-hub";
import { DEFAULT_STUDY_PROMPT, ORIGINAL_STUDY_PROMPT } from "./default-study-prompt";

export type StudyPromptVersion = {
  version: number;
  content: string;
  createdAt: string; // ISO
  note?: string;
};

const BUILT_IN: StudyPromptVersion[] = [
  { version: 1, content: ORIGINAL_STUDY_PROMPT, createdAt: "2026-12-03T15:00:00.000Z", note: "Versão original" },
  { version: 2, content: DEFAULT_STUDY_PROMPT, createdAt: "2026-12-03T15:00:00.000Z", note: "Numeração corrigida de 1 a 14" },
];
/** Quantas versões já vêm com a plataforma (as seguintes são da pessoa). */
export const BUILT_IN_PROMPT_VERSIONS = BUILT_IN.length;
const DEFAULT_ACTIVE = 2;
/** Limite por versão (o banco aceita até 256 KiB por documento). */
export const MAX_PROMPT_CHARS = 60_000;

type State = { versions: StudyPromptVersion[]; activeVersion: number; sync: SyncState };

let state: State = { versions: BUILT_IN, activeVersion: DEFAULT_ACTIVE, sync: { kind: "carregando" } };
let userVersions: StudyPromptVersion[] = [];
let activeRef: DocRef | null = null;
let versionsRef: CollectionRef | null = null;
let started = false;
const listeners = new Set<() => void>();

function set(patch: Partial<State>) {
  state = { ...state, ...patch };
  if (patch.sync) reportSync("prompt", patch.sync);
  listeners.forEach((l) => l());
}

function sanitizeVersion(raw: Record<string, unknown> | undefined): StudyPromptVersion | null {
  if (!raw) return null;
  const version = Number(raw.version);
  if (!Number.isInteger(version) || version <= BUILT_IN_PROMPT_VERSIONS) return null;
  if (typeof raw.content !== "string") return null;
  return {
    version,
    content: raw.content,
    createdAt: typeof raw.createdAt === "string" ? raw.createdAt : new Date(0).toISOString(),
    note: typeof raw.note === "string" ? raw.note : undefined,
  };
}

function start() {
  if (started) return;
  started = true;
  reportSync("prompt", state.sync);
  userSpace().then((space) => {
    if (!space) return set({ sync: { kind: "local", reason: NO_DB_REASON } });
    activeRef = space.db.doc(userDocPath(space.uid, "prompt"));
    versionsRef = activeRef.collection("versoes");
    const onError = (e: unknown) => set({ sync: { kind: "erro", message: dbErrorMessage(e) } });
    let loaded = 0;
    const markLoaded = (fromCache: boolean) => {
      if (!fromCache && ++loaded >= 2 && state.sync.kind === "carregando") set({ sync: { kind: "salvo" } });
    };
    activeRef.onSnapshot((snap) => {
      const v = Number(snap.data()?.activeVersion);
      set({ activeVersion: Number.isInteger(v) && v > 0 ? v : DEFAULT_ACTIVE });
      markLoaded(snap.metadata.fromCache);
    }, onError);
    versionsRef.orderBy("version").onSnapshot((snap) => {
      userVersions = snap.docs.map((d) => sanitizeVersion(d.data())).filter((v): v is StudyPromptVersion => !!v);
      set({ versions: [...BUILT_IN, ...userVersions] });
      markLoaded(snap.metadata.fromCache);
    }, onError);
  });
}

function subscribe(l: () => void) {
  start();
  listeners.add(l);
  return () => listeners.delete(l);
}

/** Salva o texto como nova versão e a torna ativa. Retorna o número da versão. */
export async function saveStudyPrompt(content: string, note?: string): Promise<number> {
  if (content.length > MAX_PROMPT_CHARS) throw new Error(`O prompt passa de ${MAX_PROMPT_CHARS.toLocaleString("pt-BR")} caracteres.`);
  const version = Math.max(...state.versions.map((v) => v.version)) + 1;
  const entry: StudyPromptVersion = { version, content, createdAt: new Date().toISOString(), ...(note ? { note } : {}) };
  if (!activeRef || !versionsRef) {
    // Sem banco: vale só enquanto a página estiver aberta.
    set({ versions: [...state.versions, entry], activeVersion: version });
    return version;
  }
  set({ sync: { kind: "salvando" } });
  try {
    await versionsRef.doc(`v${version}`).set({ ...entry });
    await activeRef.set({ activeVersion: version });
    set({ sync: { kind: "salvo" } });
    return version;
  } catch (e) {
    set({ sync: { kind: "erro", message: dbErrorMessage(e) } });
    throw new Error(dbErrorMessage(e));
  }
}

/** Torna ativa uma versão anterior, sem apagar as demais. */
export async function activateStudyPromptVersion(version: number) {
  if (!state.versions.some((v) => v.version === version)) return;
  if (!activeRef) return set({ activeVersion: version });
  set({ sync: { kind: "salvando" } });
  try {
    await activeRef.set({ activeVersion: version });
    set({ sync: { kind: "salvo" } });
  } catch (e) {
    set({ sync: { kind: "erro", message: dbErrorMessage(e) } });
  }
}

/** Prompt ativo no momento (para o módulo de IA). */
export function getActiveStudyPrompt(): StudyPromptVersion {
  return state.versions.find((v) => v.version === state.activeVersion) ?? BUILT_IN[DEFAULT_ACTIVE - 1];
}

/** Todas as versões conhecidas (da plataforma e da pessoa). */
export const getStudyPromptVersions = (): StudyPromptVersion[] => state.versions;

export function useStudyPrompt() {
  const s = useSyncExternalStore(subscribe, () => state);
  const active = s.versions.find((v) => v.version === s.activeVersion) ?? BUILT_IN[DEFAULT_ACTIVE - 1];
  return { versions: s.versions, active, sync: s.sync };
}

/** Espera o prompt ativo carregar do banco (no máximo alguns segundos) e o devolve. */
export function whenStudyPromptReady(): Promise<StudyPromptVersion> {
  start();
  return new Promise((resolve) => {
    const done = () => {
      listeners.delete(check);
      clearTimeout(timer);
      resolve(getActiveStudyPrompt());
    };
    const check = () => {
      if (state.sync.kind !== "carregando") done();
    };
    const timer = setTimeout(done, 8000);
    listeners.add(check);
    check();
  });
}
