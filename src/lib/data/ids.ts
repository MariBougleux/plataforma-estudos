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
