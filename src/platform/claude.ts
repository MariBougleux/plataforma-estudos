/**
 * Acesso às capacidades do artifact no claude.ai (banco de dados, usuário,
 * downloads, arquivos e IA).
 *
 * A página é servida dentro do claude.ai, que injeta `window.claude.use(nome)`.
 * Fora dele (ex.: abrindo o arquivo direto), as capacidades resolvem `null` e
 * a plataforma continua funcionando, mas sem salvar.
 */

// ---- Tipos mínimos das capacidades usadas (ver docs do runtime 0.2.x) ----

export type DbErrorCode =
  | "invalid_argument"
  | "resource_exhausted"
  | "quota_exceeded"
  | "unavailable"
  | "revoked"
  | "not_granted"
  | "capability_disabled"
  | "capability_removed"
  | "transform_error";

export type DbError = { code: DbErrorCode; message: string };

export type DocSnapshot = {
  id: string;
  exists: boolean;
  data(): Record<string, unknown> | undefined;
  metadata: { fromCache: boolean; hasPendingWrites: boolean };
};

export type QuerySnapshot = {
  docs: DocSnapshot[];
  size: number;
  empty: boolean;
  metadata: { fromCache: boolean; hasPendingWrites: boolean };
};

export type Unsubscribe = () => void;

export type DocRef = {
  id: string;
  path: string;
  get(): Promise<DocSnapshot>;
  set(data: Record<string, unknown>): Promise<void>;
  update(data: Record<string, unknown>): Promise<void>;
  delete(): Promise<void>;
  onSnapshot(next: (s: DocSnapshot) => void, error?: (e: DbError) => void): Unsubscribe;
  collection(path: string): CollectionRef;
};

export type Query = {
  where(field: string, op: string, value: unknown): Query;
  orderBy(field: string, dir?: "asc" | "desc"): Query;
  limit(n: number): Query;
  get(): Promise<QuerySnapshot>;
  onSnapshot(next: (s: QuerySnapshot) => void, error?: (e: DbError) => void): Unsubscribe;
};

export type CollectionRef = Query & {
  path: string;
  doc(id?: string): DocRef;
  add(data: Record<string, unknown>): Promise<DocRef>;
};

export type Db = {
  doc(path: string): DocRef;
  collection(path: string): CollectionRef;
};

export type UserCap = {
  id(): Promise<string | null>;
  isOwner(): Promise<boolean>;
};

export type DownloadsCap = {
  save(req: { filename: string; data: string | Blob | ArrayBuffer }): Promise<{ status: "saved" | "delivered" }>;
};

type CapabilityMap = {
  db: Db;
  user: UserCap;
  downloads: DownloadsCap;
  assets: unknown;
  sample: unknown;
};

type ClaudeRuntime = { use(name: string): Promise<unknown> };

declare global {
  interface Window {
    claude?: ClaudeRuntime;
  }
}

// ---- Acesso ----

const WAIT_MS = 10_000;

/** Espera o runtime do claude.ai aparecer (até 10 s). */
function waitForRuntime(): Promise<ClaudeRuntime | null> {
  return new Promise((resolve) => {
    if (window.claude?.use) return resolve(window.claude);
    const started = Date.now();
    const timer = setInterval(() => {
      if (window.claude?.use) {
        clearInterval(timer);
        resolve(window.claude);
      } else if (Date.now() - started > WAIT_MS) {
        clearInterval(timer);
        resolve(null);
      }
    }, 50);
  });
}

const cache = new Map<string, Promise<unknown>>();

/** Resolve uma capacidade, ou `null` se esta visualização não a oferece. */
export function capability<K extends keyof CapabilityMap>(name: K): Promise<CapabilityMap[K] | null> {
  if (!cache.has(name)) {
    cache.set(
      name,
      waitForRuntime().then(async (rt) => {
        if (!rt) return null;
        try {
          return (await rt.use(name)) ?? null;
        } catch {
          return null;
        }
      }),
    );
  }
  return cache.get(name) as Promise<CapabilityMap[K] | null>;
}

export type UserSpace = { db: Db; uid: string };

let spacePromise: Promise<UserSpace | null> | null = null;

/**
 * Espaço privado da pessoa no banco: `data/users/<id>/...`.
 * Só ela lê e escreve ali (nem o dono do artifact vê o espaço de outra pessoa).
 */
export function userSpace(): Promise<UserSpace | null> {
  if (!spacePromise) {
    spacePromise = (async () => {
      const [db, user] = await Promise.all([capability("db"), capability("user")]);
      if (!db || !user) return null;
      const uid = await user.id().catch(() => null);
      return uid ? { db, uid } : null;
    })();
  }
  return spacePromise;
}

export function userDocPath(uid: string, name: string) {
  return `data/users/${uid}/${name}`;
}

/** Mensagem em português para um erro do banco. */
export function dbErrorMessage(e: unknown): string {
  const code = (e as DbError | undefined)?.code;
  switch (code) {
    case "quota_exceeded":
      return "O espaço do banco de dados está cheio. Exclua itens antigos ou exporte e limpe dados.";
    case "resource_exhausted":
      return "Muitas alterações seguidas. Aguarde alguns segundos e tente de novo.";
    case "revoked":
      return "O acesso a esta página mudou. Recarregue para continuar.";
    case "invalid_argument":
      return "Não foi possível salvar (dados inválidos ou sem permissão de escrita).";
    default:
      return "Não foi possível falar com o banco de dados agora. Tente de novo em instantes.";
  }
}
