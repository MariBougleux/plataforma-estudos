/**
 * Um documento do espaço privado da pessoa no banco (data/users/<id>/<nome>),
 * mantido em memória e sincronizado:
 *  - leitura em tempo real (onSnapshot);
 *  - escrita com atraso de ~0,6 s, uma por vez, só quando algo mudou.
 */
import { useSyncExternalStore } from "react";
import { dbErrorMessage, userDocPath, userSpace, type DocRef } from "@/platform/claude";
import { NO_DB_REASON, type SyncState } from "./sync-status";
import { reportSync } from "./sync-hub";

const WRITE_DELAY_MS = 600;
const LOAD_TIMEOUT_MS = 10_000;

export type UserDocStore<T> = {
  get(): T;
  status(): SyncState;
  update(patch: Partial<T>): void;
  replace(value: T): void;
  useValue(): T;
  useStatus(): SyncState;
};

export function createUserDocStore<T extends object>(
  name: string,
  defaults: T,
  sanitize: (raw: unknown) => T,
  onChange?: (value: T) => void,
): UserDocStore<T> {
  let value: T = defaults;
  let state: SyncState = { kind: "carregando" };
  let ref: DocRef | null = null;
  let started = false;
  let dirty = false;
  let writing = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const listeners = new Set<() => void>();

  const emit = () => listeners.forEach((l) => l());
  const setState = (s: SyncState) => {
    state = s;
    reportSync(name, s);
    emit();
  };

  async function flush() {
    if (!ref || writing || !dirty) return;
    writing = true;
    dirty = false;
    setState({ kind: "salvando" });
    try {
      await ref.set(JSON.parse(JSON.stringify(value)));
      writing = false;
      if (dirty) return void flush();
      setState({ kind: "salvo" });
    } catch (e) {
      writing = false;
      setState({ kind: "erro", message: dbErrorMessage(e) });
    }
  }

  function scheduleWrite() {
    if (!ref) return;
    dirty = true;
    if (timer) clearTimeout(timer);
    timer = setTimeout(flush, WRITE_DELAY_MS);
  }

  function start() {
    if (started) return;
    started = true;
    reportSync(name, state);
    userSpace().then((space) => {
      if (!space) return setState({ kind: "local", reason: NO_DB_REASON });
      ref = space.db.doc(userDocPath(space.uid, name));
      const loadTimer = setTimeout(() => {
        if (state.kind === "carregando")
          setState({ kind: "erro", message: "O banco de dados ainda não respondeu. Seus dados podem não estar atualizados." });
      }, LOAD_TIMEOUT_MS);
      ref.onSnapshot(
        (snap) => {
          if (!snap.metadata.fromCache) clearTimeout(loadTimer);
          // Alterações locais ainda não gravadas têm prioridade sobre o que chega.
          if (dirty || writing) return;
          value = sanitize(snap.exists ? snap.data() : {});
          onChange?.(value);
          if (!snap.metadata.fromCache) setState({ kind: "salvo" });
          else emit();
        },
        (e) => {
          clearTimeout(loadTimer);
          setState({ kind: "erro", message: dbErrorMessage(e) });
        },
      );
    });
  }

  function subscribe(l: () => void) {
    start();
    listeners.add(l);
    return () => listeners.delete(l);
  }

  const store: UserDocStore<T> = {
    get: () => value,
    status: () => state,
    update(patch) {
      store.replace(sanitize({ ...value, ...patch }));
    },
    replace(next) {
      value = next;
      onChange?.(value);
      emit();
      scheduleWrite();
    },
    useValue: () => useSyncExternalStore(subscribe, () => value),
    useStatus: () => useSyncExternalStore(subscribe, () => state),
  };
  return store;
}
