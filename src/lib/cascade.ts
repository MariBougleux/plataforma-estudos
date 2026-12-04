/**
 * Exclusões que afetam itens ligados (para não deixar nada solto).
 * Materiais, apostilas, questões, baralhos, compromissos do cronograma, conversas do tutor e o tempo
 * de estudo registrado nunca são apagados junto: só deixam de estar ligados à
 * disciplina ou aula.
 */
import { aulas, avaliacoes, disciplinas, periodos, professores, programas, unidades } from "@/lib/academic/store";
import { materiais } from "@/lib/library/store";
import { apostilas } from "@/lib/apostila/store";
import { erros, historicos, questoes } from "@/lib/pratica/store";
import { baralhos } from "@/lib/flashcards/store";
import { eventos, sessoes } from "@/lib/agenda/store";
import { conversas } from "@/lib/tutor/store";
import { nowIso } from "@/lib/data/ids";
import type { Collection } from "@/lib/data/collection";

export function deleteAula(id: string) {
  for (const m of materiais.all()) if (m.aulaId === id) materiais.update(m.id, { aulaId: "", atualizadoEm: nowIso() });
  aulas.remove(id);
}

/** As aulas da unidade passam para "Sem unidade". */
export function deleteUnidade(id: string) {
  for (const a of aulas.all()) if (a.unidadeId === id) aulas.update(a.id, { unidadeId: "", atualizadoEm: nowIso() });
  unidades.remove(id);
}

export function deleteDisciplina(id: string) {
  for (const a of aulas.all()) if (a.disciplinaId === id) aulas.remove(a.id);
  for (const u of unidades.all()) if (u.disciplinaId === id) unidades.remove(u.id);
  for (const v of avaliacoes.all()) if (v.disciplinaId === id) avaliacoes.remove(v.id);
  for (const m of materiais.all())
    if (m.disciplinaId === id) materiais.update(m.id, { disciplinaId: "", aulaId: "", atualizadoEm: nowIso() });
  // Estas coleções podem ainda não ter carregado: desliga quando carregarem.
  for (const col of [apostilas, questoes, historicos, erros, baralhos, eventos, sessoes, conversas] as Collection<{ id: string; disciplinaId: string }>[])
    void col.whenLoaded().then(() => {
      for (const x of col.all()) if (x.disciplinaId === id) col.update(x.id, { disciplinaId: "" });
    });
  disciplinas.remove(id);
}

export function deletePeriodo(id: string) {
  for (const d of disciplinas.all()) if (d.periodoId === id) deleteDisciplina(d.id);
  periodos.remove(id);
}

export function deletePrograma(id: string) {
  for (const p of periodos.all()) if (p.programaId === id) deletePeriodo(p.id);
  programas.remove(id);
}

export function deleteProfessor(id: string) {
  for (const d of disciplinas.all())
    if (d.professorIds.includes(id)) disciplinas.update(d.id, { professorIds: d.professorIds.filter((p) => p !== id), atualizadoEm: nowIso() });
  professores.remove(id);
}

/** O que será apagado junto, para mostrar na confirmação. */
export function countDependents(kind: "programa" | "periodo" | "disciplina", id: string) {
  const discIds =
    kind === "disciplina"
      ? [id]
      : disciplinas
          .all()
          .filter((d) =>
            kind === "periodo" ? d.periodoId === id : periodos.all().some((p) => p.programaId === id && p.id === d.periodoId),
          )
          .map((d) => d.id);
  const set = new Set(discIds);
  return {
    periodos: kind === "programa" ? periodos.all().filter((p) => p.programaId === id).length : 0,
    disciplinas: kind === "disciplina" ? 0 : discIds.length,
    aulas: aulas.all().filter((a) => set.has(a.disciplinaId)).length,
    avaliacoes: avaliacoes.all().filter((a) => set.has(a.disciplinaId)).length,
  };
}
