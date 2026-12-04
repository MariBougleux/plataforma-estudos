/** Leitura defensiva dos documentos do banco (nunca confiar no formato). */
export type Raw = Record<string, unknown>;

export const str = (v: unknown, max = 500): string => (typeof v === "string" ? v.slice(0, max) : "");
export const optStr = (v: unknown, max = 500): string | undefined => (typeof v === "string" && v ? v.slice(0, max) : undefined);
export const num = (v: unknown, fallback = 0): number => (typeof v === "number" && Number.isFinite(v) ? v : fallback);
export const optNum = (v: unknown): number | undefined => (typeof v === "number" && Number.isFinite(v) ? v : undefined);
export const bool = (v: unknown): boolean => v === true;
export const strList = (v: unknown, maxItems = 200, maxLen = 120): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && !!x).slice(0, maxItems).map((s) => s.slice(0, maxLen)) : [];
export function oneOf<T extends string>(v: unknown, options: readonly T[], fallback: T): T {
  return options.includes(v as T) ? (v as T) : fallback;
}
/** AAAA-MM-DD ou vazio. */
export const dateStr = (v: unknown): string => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "");
/** HH:MM ou vazio. */
export const timeStr = (v: unknown): string => (typeof v === "string" && /^\d{2}:\d{2}$/.test(v) ? v : "");
/** Só ids no formato da plataforma. */
export const idStr = (v: unknown): string => (typeof v === "string" && /^[a-z0-9]{6,40}$/.test(v) ? v : "");

/** Remove campos undefined antes de gravar (o banco aceita só JSON). */
export function toJson<T extends object>(value: T): Raw {
  return JSON.parse(JSON.stringify(value)) as Raw;
}
