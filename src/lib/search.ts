/**
 * Trechos da busca: localiza as palavras (sem acentos) no texto original e
 * devolve pedaços marcados, para exibir como texto (nunca como HTML).
 */
import { fold } from "@/lib/text";

export type Segment = { text: string; hit: boolean };

/** Texto dobrado + posição de cada caractere dobrado no original. */
export function foldWithMap(s: string): { folded: string; map: number[] } {
  let folded = "";
  const map: number[] = [];
  for (let i = 0; i < s.length; ) {
    const cp = s.codePointAt(i)!;
    const len = cp > 0xffff ? 2 : 1;
    const f = fold(s.slice(i, i + len));
    for (let k = 0; k < f.length; k++) map.push(i);
    folded += f;
    i += len;
  }
  map.push(s.length);
  return { folded, map };
}

/** Intervalos [início, fim) no texto original onde aparece cada palavra. */
function hitRanges(s: string, ts: string[]): [number, number][] {
  const { folded, map } = foldWithMap(s);
  const ranges: [number, number][] = [];
  for (const t of ts) {
    for (let at = folded.indexOf(t); at !== -1; at = folded.indexOf(t, at + t.length)) {
      ranges.push([map[at], map[at + t.length - 1] + 1]);
      if (ranges.length > 200) break;
    }
  }
  ranges.sort((a, b) => a[0] - b[0]);
  const merged: [number, number][] = [];
  for (const r of ranges) {
    const last = merged[merged.length - 1];
    if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
    else merged.push([...r]);
  }
  return merged;
}

/** Marca as palavras num texto curto (título, nome). */
export function highlight(s: string, ts: string[]): Segment[] {
  if (!ts.length) return [{ text: s, hit: false }];
  const out: Segment[] = [];
  let pos = 0;
  for (const [a, b] of hitRanges(s, ts)) {
    if (a > pos) out.push({ text: s.slice(pos, a), hit: false });
    out.push({ text: s.slice(a, b), hit: true });
    pos = b;
  }
  if (pos < s.length) out.push({ text: s.slice(pos), hit: false });
  return out;
}

/** Trecho de um texto longo em volta da primeira ocorrência. */
export function snippet(s: string, ts: string[], before = 70, after = 170): Segment[] {
  const flat = s.replace(/\s+/g, " ").trim();
  const ranges = hitRanges(flat, ts);
  const first = ranges[0]?.[0] ?? 0;
  let start = Math.max(0, first - before);
  let end = Math.min(flat.length, first + after);
  if (start > 0) {
    const sp = flat.indexOf(" ", start);
    if (sp !== -1 && sp < first) start = sp + 1;
  }
  if (end < flat.length) {
    const sp = flat.lastIndexOf(" ", end);
    if (sp > first) end = sp;
  }
  const segs = highlight(flat.slice(start, end), ts);
  if (start > 0) segs.unshift({ text: "… ", hit: false });
  if (end < flat.length) segs.push({ text: " …", hit: false });
  return segs;
}
