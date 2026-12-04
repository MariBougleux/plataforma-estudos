/**
 * SOMENTE PARA TESTES LOCAIS (npm run dev / build:teste).
 * Simula `window.claude.use` com um banco em memória salvo no localStorage,
 * para testar a plataforma fora do claude.ai. Não entra no build publicado.
 */
import { criarDevSample } from "./dev-sample";

type Listener = { path: string; kind: "doc" | "col"; cb: (v: unknown) => void; order?: [string, string] };

const KEY = "plataforma-estudos:dev-db";
const UID = "usuario-local";
let store: Record<string, Record<string, unknown>> = {};
const listeners = new Set<Listener>();
const persist = () => localStorage.setItem(KEY, JSON.stringify(store));
const meta = { fromCache: false, hasPendingWrites: false };

function snap(path: string) {
  const data = store[path];
  return { id: path.split("/").pop()!, exists: !!data, data: () => (data ? structuredClone(data) : undefined), metadata: meta };
}
function query(colPath: string, order?: [string, string]) {
  let docs = Object.keys(store)
    .filter((p) => p.startsWith(colPath + "/") && p.slice(colPath.length + 1).split("/").length === 1)
    .map(snap);
  if (order) {
    const [f, dir] = order;
    docs = docs.sort((a, b) => {
      const x = a.data()![f] as number, y = b.data()![f] as number;
      return (x > y ? 1 : x < y ? -1 : 0) * (dir === "desc" ? -1 : 1);
    });
  }
  return { docs, size: docs.length, empty: docs.length === 0, metadata: meta };
}
function notify() {
  for (const l of listeners) setTimeout(() => l.cb(l.kind === "doc" ? snap(l.path) : query(l.path, l.order)), 0);
}

function colRef(path: string, order?: [string, string]): unknown {
  return {
    path,
    doc: (id = crypto.randomUUID()) => docRef(`${path}/${id}`),
    add: async (data: Record<string, unknown>) => {
      const r = docRef(`${path}/${crypto.randomUUID()}`) as { set: (d: unknown) => Promise<void> };
      await r.set(data);
      return r;
    },
    orderBy: (f: string, dir = "asc") => colRef(path, [f, dir]),
    where: () => colRef(path, order),
    limit: () => colRef(path, order),
    get: async () => query(path, order),
    onSnapshot: (cb: (v: unknown) => void) => {
      const l: Listener = { path, kind: "col", cb, order };
      listeners.add(l);
      setTimeout(() => cb(query(path, order)), 30);
      return () => listeners.delete(l);
    },
  };
}
function docRef(path: string): unknown {
  return {
    id: path.split("/").pop(),
    path,
    get: async () => snap(path),
    set: async (d: Record<string, unknown>) => {
      await new Promise((r) => setTimeout(r, 40));
      store[path] = structuredClone(d);
      persist();
      notify();
    },
    update: async (d: Record<string, unknown>) => {
      store[path] = { ...(store[path] || {}), ...structuredClone(d) };
      persist();
      notify();
    },
    delete: async () => {
      delete store[path];
      persist();
      notify();
    },
    onSnapshot: (cb: (v: unknown) => void) => {
      const l: Listener = { path, kind: "doc", cb };
      listeners.add(l);
      setTimeout(() => cb(snap(path)), 30);
      return () => listeners.delete(l);
    },
    collection: (sub: string) => colRef(`${path}/${sub}`),
  };
}

// Arquivos simulados: guardados no localStorage (em base64) para sobreviver a recarregar.
const ASSET_KEY = "plataforma-estudos:dev-assets";
const ACCEPTED = new Set([
  "image/png", "image/jpeg", "image/gif", "image/webp", "image/svg+xml", "video/mp4", "video/webm", "application/pdf",
  "text/csv", "text/markdown", "application/json", "text/plain",
]);
let assetStore: Record<string, { type: string; b64: string; createdAt: string }> = {};
const assetUrls = new Map<string, string>();

function urlFor(id: string) {
  if (!assetStore[id]) return undefined;
  if (!assetUrls.has(id)) {
    const a = assetStore[id];
    const bin = atob(a.b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    assetUrls.set(id, URL.createObjectURL(new Blob([bytes], { type: a.type })));
  }
  return assetUrls.get(id);
}

async function blobToB64(blob: Blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

const makeCaps = (): Record<string, unknown> => ({
  assets: {
    upload: async (blob: Blob, opts?: { type?: string }) => {
      const type = opts?.type || blob.type;
      if (!ACCEPTED.has(type)) throw { code: "unsupported_type", message: type };
      if (blob.size > 20 * 1024 * 1024) throw { code: "too_large", message: "" };
      await new Promise((r) => setTimeout(r, 150));
      const id = crypto.randomUUID().replace(/-/g, "");
      assetStore[id] = { type, b64: await blobToB64(blob), createdAt: new Date().toISOString() };
      try {
        localStorage.setItem(ASSET_KEY, JSON.stringify(assetStore));
      } catch {
        /* localStorage cheio: fica só na memória */
      }
      return { id, url: urlFor(id), sizeBytes: blob.size, contentType: type };
    },
    list: async () => {
      const assets = Object.entries(assetStore).map(([id, a]) => ({ id, sizeBytes: Math.round((a.b64.length * 3) / 4), contentType: a.type, createdAt: a.createdAt, url: urlFor(id) }));
      return { assets, usage: { files: assets.length, bytes: assets.reduce((s, a) => s + a.sizeBytes, 0), maxFiles: 5000, maxBytes: 1024 ** 3 } };
    },
    delete: async (ref: string) => {
      const existed = !!assetStore[ref];
      delete assetStore[ref];
      try {
        localStorage.setItem(ASSET_KEY, JSON.stringify(assetStore));
      } catch {
        /* ignora */
      }
      return { deleted: existed };
    },
  },
  db: { doc: docRef, collection: colRef },
  user: { id: async () => UID, isOwner: async () => true },
  sample: criarDevSample(),
  downloads: {
    save: async ({ filename, data }: { filename: string; data: BlobPart }) => {
      const url = URL.createObjectURL(new Blob([data]));
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      return { status: "saved" };
    },
  },
});

export function installDevShim() {
  try {
    store = JSON.parse(localStorage.getItem(KEY) || "{}");
  } catch {
    store = {};
  }
  try {
    assetStore = JSON.parse(localStorage.getItem(ASSET_KEY) || "{}");
  } catch {
    assetStore = {};
  }
  window.__devAssetUrl = urlFor;
  const caps = makeCaps();
  window.claude = { use: async (name: string) => caps[name] ?? null };
  console.info("[teste local] runtime do claude.ai simulado");
}
