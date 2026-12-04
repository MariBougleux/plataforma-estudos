/** Conteúdo teórico relacionado a uma questão: seções de teoria das apostilas com o mesmo assunto. */
import { apostilas } from "@/lib/apostila/store";
import type { Apostila } from "@/lib/apostila/types";
import { fold } from "@/lib/text";
import type { Questao } from "./types";

export type TeoriaRelacionada = { apostilaId: string; secaoId: string; titulo: string; apostila: string };

const parecido = (a: string, b: string) => a.length >= 3 && b.length >= 3 && (a === b || a.includes(b) || b.includes(a));

export function teoriaRelacionada(q: Pick<Questao, "assunto" | "disciplinaId" | "apostilaId">, lista: Apostila[] = apostilas.all()): TeoriaRelacionada[] {
  const alvo = fold(q.assunto).trim();
  if (!alvo) return [];
  const out: TeoriaRelacionada[] = [];
  // A apostila de origem primeiro; depois as da mesma disciplina.
  const ordem = [...lista].sort((a, b) => Number(b.id === q.apostilaId) - Number(a.id === q.apostilaId));
  for (const ap of ordem) {
    if (ap.id !== q.apostilaId && q.disciplinaId && ap.disciplinaId !== q.disciplinaId) continue;
    for (const e of ap.etapas) {
      if (e.tipo !== "teoria" || e.status !== "feita" || !e.assunto) continue;
      if (parecido(fold(e.assunto.titulo).trim(), alvo)) out.push({ apostilaId: ap.id, secaoId: e.id, titulo: e.assunto.titulo, apostila: ap.titulo });
    }
  }
  return out.slice(0, 4);
}
