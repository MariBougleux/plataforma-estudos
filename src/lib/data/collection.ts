/**
 * Uma coleção do espaço privado da pessoa (data/users/<id>/<grupo>/<nome>),
 * carregada inteira em memória e mantida em tempo real.
 *
 * - Alterações aparecem na hora (otimistas) e são gravadas uma por vez por documento.
 * - Sem banco (fora do claude.ai), tudo funciona só em memória e o aviso aparece.
 */
import { useSyncExternalStore } from "react";
import { dbErrorMessage, userDocPath, userSpace, type CollectionRef, type DocRef } from "@/platform/claude";
import { NO_DB_REASON, type SyncState } from "./sync-status";
import { clearSync, reportSync } from "./sync-hub";
import { newId } from "./ids";
import { toJson, type Raw } from "./sanitize";

const LOAD_TIMEOUT_MS = 10_000;

export type Entity = { id: string };

export type Collection<T extends Entity> = {
  all(): T[];
  get(id: string): T | undefined;
  loaded(): boolean;
  /** Cria e retorna o id (o documento já aparece na lista). */
  add(data: Omit<T, "id">, id?: string): string;
  update(id: string, patch: Partial<Omit<T, "id">>): void;
  remove(id: string): void;
  /** Espera todas as gravações pendentes (para exportar, por exemplo). */
  flush(): Promise<void>;
  /** Espera a primeira carga do banco (no máximo alguns segundos). */
  whenLoaded(): Promise<void>;
  useAll(): T[];
  useItem(id: string | undefined): T | undefined;
  useLoaded(): boolean;
  /** Para de acompanhar o banco (subcoleções abertas só enquanto uma tela usa). */
  stop(): Promise<void>;
};

export function createCollection<T extends Entity>(opts: {
  /** Documento-pai dentro do espaço da pessoa, ex.: "acad". */
  group: string;
  /** Nome da coleção, ex.: "disciplinas". */
  name: string;
  /** Subcoleção: caminho a partir do documento do grupo, ex.: ["apostilas", id, "secoes"] (substitui `name`). */
  path?: string[];
  sanitize: (id: string, raw: Raw) => T | null;
  compare?: (a: T, b: T) => number;
}): Collection<T> {
  const segments = opts.path ?? [opts.name];
  const key = `${opts.group}/${segments.join("/")}`;
  let server = new Map<string, T>();
  /** Alterações locais ainda não confirmadas (null = excluído). */
  const overrides = new Map<string, T | null>();
  const pending = new Map<string, Promise<void>>();
  let list: T[] = [];
  let byId = new Map<string, T>();
  let isLoaded = false;
  let col: CollectionRef | null = null;
  let mode: "carregando" | "banco" | "local" = "carregando";
  let started = false;
  let unsubscribe: (() => void) | null = null;
  let inFlight = 0;
  let lastError: string | null = null;
  const listeners = new Set<() => void>();

  function rebuild() {
    const merged = new Map(server);
    for (const [id, v] of overrides) {
      if (v === null) merged.delete(id);
      else merged.set(id, v);
    }
    byId = merged;
    list = [...merged.values()];
    if (opts.compare) list.sort(opts.compare);
    listeners.forEach((l) => l());
  }

  function report() {
    let s: SyncState;
    if (lastError) s = { kind: "erro", message: lastError };
    else if (mode === "local") s = { kind: "local", reason: NO_DB_REASON };
    else if (mode === "carregando" || !isLoaded) s = { kind: "carregando" };
    else if (inFlight > 0) s = { kind: "salvando" };
    else s = { kind: "salvo" };
    reportSync(key, s);
  }

  function start() {
    if (started) return;
    started = true;
    report();
    userSpace().then((space) => {
      if (!space) {
        mode = "local";
        isLoaded = true;
        report();
        rebuild();
        return;
      }
      if (!started) return; // parada antes de o banco responder
      mode = "banco";
      let parent: DocRef = space.db.doc(userDocPath(space.uid, opts.group));
      let ref = parent.collection(segments[0]);
      for (let i = 1; i + 1 < segments.length; i += 2) {
        parent = ref.doc(segments[i]);
        ref = parent.collection(segments[i + 1]);
      }
      col = ref;
      // Alterações feitas enquanto o banco ainda não tinha respondido: grava agora.
      for (const [id, v] of [...overrides]) write(id, v);
      const timer = setTimeout(() => {
        if (!isLoaded) {
          lastError = "O banco de dados ainda não respondeu. Seus dados podem não estar atualizados.";
          report();
        }
      }, LOAD_TIMEOUT_MS);
      unsubscribe = col.onSnapshot(
        (snap) => {
          const next = new Map<string, T>();
          for (const d of snap.docs) {
            const item = opts.sanitize(d.id, (d.data() ?? {}) as Raw);
            if (item) next.set(d.id, item);
          }
          server = next;
          if (!snap.metadata.fromCache) {
            clearTimeout(timer);
            if (!isLoaded && lastError?.startsWith("O banco de dados ainda")) lastError = null;
            isLoaded = true;
          }
          report();
          rebuild();
        },
        (e) => {
          clearTimeout(timer);
          lastError = dbErrorMessage(e);
          isLoaded = true;
          report();
          rebuild();
        },
      );
    });
  }

  /** Enfileira a gravação de um documento (uma por vez por documento). */
  function write(id: string, value: T | null) {
    overrides.set(id, value);
    rebuild();
    if (mode !== "banco" || !col) return; // modo local: fica só em memória
    const ref = col.doc(id);
    inFlight++;
    report();
    const prev = pending.get(id) ?? Promise.resolve();
    const next = prev
      .then(async () => {
        const latest = overrides.get(id);
        if (latest === undefined) return; // já gravado por uma escrita anterior da fila
        try {
          if (latest === null) await ref.delete();
          else {
            const { id: _omit, ...body } = latest;
            void _omit;
            await ref.set(toJson(body));
          }
          lastError = null;
          if (overrides.get(id) === latest) {
            overrides.delete(id);
            if (latest === null) server.delete(id);
            else server.set(id, latest);
          }
        } catch (e) {
          // A versão local continua visível, para não perder o que foi digitado.
          lastError = dbErrorMessage(e);
        }
      })
      .finally(() => {
        inFlight--;
        if (pending.get(id) === next) pending.delete(id);
        report();
        rebuild();
      });
    pending.set(id, next);
  }

  function subscribe(l: () => void) {
    start();
    listeners.add(l);
    return () => listeners.delete(l);
  }

  const c: Collection<T> = {
    all: () => (start(), list),
    get: (id) => (start(), byId.get(id)),
    loaded: () => isLoaded,
    add(data, id = newId()) {
      start();
      const item = opts.sanitize(id, toJson(data as object));
      if (!item) throw new Error("Dados inválidos.");
      write(id, item);
      return id;
    },
    update(id, patch) {
      const current = byId.get(id);
      if (!current) return;
      const item = opts.sanitize(id, toJson({ ...current, ...patch }));
      if (item) write(id, item);
    },
    remove(id) {
      if (byId.has(id)) write(id, null);
    },
    async flush() {
      await Promise.all([...pending.values()]);
    },
    whenLoaded() {
      start();
      if (isLoaded) return Promise.resolve();
      return new Promise<void>((resolve) => {
        const done = () => {
          listeners.delete(check);
          clearTimeout(timer);
          resolve();
        };
        const check = () => isLoaded && done();
        const timer = setTimeout(done, LOAD_TIMEOUT_MS + 1000);
        listeners.add(check);
      });
    },
    useAll: () => useSyncExternalStore(subscribe, () => list),
    useItem: (id) => useSyncExternalStore(subscribe, () => (id ? byId.get(id) : undefined)),
    useLoaded: () => useSyncExternalStore(subscribe, () => isLoaded),
    async stop() {
      await Promise.all([...pending.values()]);
      unsubscribe?.();
      unsubscribe = null;
      col = null;
      started = false;
      isLoaded = false;
      mode = "carregando";
      server = new Map();
      overrides.clear();
      lastError = null;
      clearSync(key);
      rebuild();
    },
  };
  return c;
}
