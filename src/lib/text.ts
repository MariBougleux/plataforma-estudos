/** Texto em português: comparação sem acentos e sem diferença de maiúsculas. */
export function fold(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/** Palavras da busca, já sem acentos (aspas não são tratadas: busca simples). */
export function terms(query: string): string[] {
  return fold(query)
    .split(/\s+/)
    .map((t) => t.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ""))
    .filter((t) => t.length > 0);
}

/** Todas as palavras aparecem no texto (já dobrado com fold)? */
export function matchesAll(folded: string, ts: string[]): boolean {
  return ts.every((t) => folded.includes(t));
}

export function sortPt(a: string, b: string) {
  return a.localeCompare(b, "pt-BR", { sensitivity: "base" });
}
