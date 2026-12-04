/** Identificador curto (12 caracteres a-z0-9), usado em caminhos do banco e em endereços (#disciplina-<id>). */
export function newId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return Array.from(bytes, (b) => "abcdefghijklmnopqrstuvwxyz0123456789"[b % 36]).join("");
}

export const ID_PATTERN = /^[a-z0-9]{6,40}$/;

/** Data e hora atual em ISO (UTC), para registros. */
export const nowIso = () => new Date().toISOString();

/** Data local de hoje no formato AAAA-MM-DD. */
export function todayLocal(d = new Date()) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Código curto e estável a partir de um texto (dois hashes FNV-1a de 32 bits). */
export function codigoDe(texto: string): string {
  let a = 0x811c9dc5;
  let b = 0x01000193 ^ 0x5bd1e995;
  for (let i = 0; i < texto.length; i++) {
    const c = texto.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193) >>> 0;
    b = Math.imul(b ^ c, 0x5bd1e995) >>> 0;
  }
  return a.toString(36).padStart(7, "0") + b.toString(36).padStart(7, "0");
}
