/** Campos reaproveitados na prática: disciplina (agrupada por semestre) e sugestões de assunto. */
import { useMemo, type SelectHTMLAttributes } from "react";
import { Select } from "@/components/ui/field";
import { disciplinas, periodos, programas } from "@/lib/academic/store";
import { questoes } from "@/lib/pratica/store";
import { sortPt } from "@/lib/text";

export function DisciplinaSelect({ vazio = "Sem disciplina", ...props }: SelectHTMLAttributes<HTMLSelectElement> & { vazio?: string }) {
  const progs = programas.useAll();
  const pers = periodos.useAll();
  const discs = disciplinas.useAll();
  const grupos = pers
    .map((p) => ({ p, prog: progs.find((g) => g.id === p.programaId), ds: discs.filter((d) => d.periodoId === p.id) }))
    .filter((g) => g.ds.length);
  const soltas = discs.filter((d) => !pers.some((p) => p.id === d.periodoId));
  return (
    <Select {...props}>
      <option value="">{vazio}</option>
      {grupos.map(({ p, prog, ds }) => (
        <optgroup key={p.id} label={[prog?.nome, p.nome].filter(Boolean).join(" · ")}>
          {ds.map((d) => (
            <option key={d.id} value={d.id}>
              {d.nome}
              {d.arquivada ? " (arquivada)" : ""}
            </option>
          ))}
        </optgroup>
      ))}
      {soltas.map((d) => (
        <option key={d.id} value={d.id}>
          {d.nome}
        </option>
      ))}
    </Select>
  );
}

/** Assuntos já usados nas questões (de uma disciplina, ou de todas). */
export function useAssuntos(disciplinaId = ""): string[] {
  const lista = questoes.useAll();
  return useMemo(() => {
    const s = new Set<string>();
    for (const q of lista) if (q.assunto && (!disciplinaId || q.disciplinaId === disciplinaId)) s.add(q.assunto);
    return [...s].sort(sortPt);
  }, [lista, disciplinaId]);
}

export function AssuntosDatalist({ id, assuntos }: { id: string; assuntos: string[] }) {
  return (
    <datalist id={id}>
      {assuntos.map((a) => (
        <option key={a} value={a} />
      ))}
    </datalist>
  );
}
